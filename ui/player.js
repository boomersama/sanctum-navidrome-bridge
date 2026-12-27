// Now playing, at the top of the page: the track, the controls and the playback options.
import { $, debounce, fill, h } from '/ext-ui.js';
import { showCover } from './covers.js';
import { control, dots, fail, icon, notify, player, time } from './music.js';
import { bar, inBar, mainInBar } from './view.js';

const S = window.sanctum;
/** Fills a slider's track up to its value, in Sanctum's own look. */
const paint = (id) => {
	const { value, max } = $(id);
	const fill = `${(value / (max || 1)) * 100}%`;
	$(id).style.setProperty('--fill', fill);
	return fill;
};
const REPEAT = {
	off: 'Repeat: off',
	all: 'Repeat: the whole queue',
	one: 'Repeat: this track'
};

const setIcon = (id, name, size) => fill($(id), icon(name, size));
function setLabel(id, text) {
	$(id).title = text;
	$(id).setAttribute('aria-label', text);
}

/** You're moving the position: it doesn't follow the track until you let go. */
let seeking = false;

// What's set up once. On its own page that's in Sanctum's ⋯, elsewhere under the controls.
const OUTPUTS = { device: 'This device', server: "Navidrome's speakers" };
const RATES = [0, 320, 256, 192, 160, 128, 96, 64];
const rateName = (n) => (n ? `${n} kbps` : 'Original');
const parts = (names) => Object.entries(names).map(([id, label]) => ({ id, label }));
let told = '';
function tellOptions({ output, bitrate, scrobble }) {
	const now = JSON.stringify([output, bitrate, scrobble]);
	if (now === told) return;
	told = now;
	const quality = RATES.map((n) => ({ id: String(n), label: rateName(n) }));
	bar({
		more: [
			{ id: 'output', label: 'Play on', options: parts(OUTPUTS), value: output },
			...(output === 'server'
				? []
				: [{ id: 'bitrate', label: 'Quality', options: quality, value: String(bitrate) }]),
			{ id: 'scrobble', label: 'Scrobble', on: !!scrobble }
		]
	});
}
/** One of them was used in ⋯. A Sanctum from before they had values there: the next one. */
export function changeOption({ more, value, on }) {
	const now = player.now;
	const after = (all, x) => all[(all.indexOf(x) + 1) % all.length];
	if (more === 'output') control('output', value ?? after(Object.keys(OUTPUTS), now.output));
	else if (more === 'scrobble') control('scrobble', on ?? !now.scrobble);
	else if (more === 'bitrate') {
		const rate = value === undefined ? after(RATES, now.bitrate) : Number(value);
		control('bitrate', rate);
		if (value === undefined) notify(`Quality: ${rateName(rate)}`);
	}
}

/** Phones: the docked player opens to all of it, over the page. */
function openPlayer(open) {
	document.body.classList.toggle('player-open', open);
	$('np-open').setAttribute('aria-expanded', String(open));
	const words = open ? 'Close the player' : 'Open the player';
	$('np-open').setAttribute('aria-label', words);
	$('np-open').title = words;
}

export function startPlayer() {
	// Docked on phones: Sanctum shows its notices above it then.
	if (inBar)
		new ResizeObserver(() => bar({ foot: mainInBar() ? 0 : $('now').offsetHeight })).observe(
			$('now')
		);
	setIcon('np-open', 'open', 20);
	$('np-open').onclick = () => openPlayer(!document.body.classList.contains('player-open'));
	$('np-scrim').onclick = () => openPlayer(false);
	addEventListener('keydown', (e) => e.key === 'Escape' && openPlayer(false));
	fill(
		$('output'),
		parts(OUTPUTS).map(({ id, label }) => h('option', { value: id }, label))
	);
	fill(
		$('bitrate'),
		RATES.map((n) => h('option', { value: String(n) }, rateName(n)))
	);

	for (const name of ['shuffle', 'prev', 'next', 'repeat']) setIcon(name, name);
	setIcon('np-star', 'star');
	setIcon('more', 'sliders');
	$('more').onclick = () => {
		const open = document.body.classList.toggle('opts-open');
		$('more').setAttribute('aria-expanded', String(open));
	};
	for (const action of ['shuffle', 'prev', 'toggle', 'next', 'mute'])
		$(action).onclick = () => control(action);
	$('repeat').onclick = () => {
		const order = Object.keys(REPEAT);
		control('repeat', order[(order.indexOf(player.now?.repeat ?? 'off') + 1) % order.length]);
	};
	$('seek').oninput = () => {
		seeking = true;
		paint('seek');
		$('pos').textContent = time($('seek').value);
	};
	$('seek').onchange = () => {
		seeking = false;
		control('seek', Number($('seek').value));
	};
	const setVolume = () => control('volume', Number($('volume').value));
	const setVolumeSoon = debounce(setVolume, 250);
	// Navidrome's speakers take a request for each change.
	$('volume').oninput = () => {
		paint('volume');
		(player.now?.output === 'server' ? setVolumeSoon : setVolume)();
	};
	$('output').onchange = () => control('output', $('output').value);
	$('bitrate').onchange = () => control('bitrate', Number($('bitrate').value));
	$('scrobble').onchange = () => control('scrobble', $('scrobble').checked);
	$('np-star').onclick = async () => {
		const song = player.now?.current;
		if (!song) return;
		try {
			song.starred = (await S.music.star(song.id, !song.starred, 'song')).starred;
			renderPlayer();
		} catch (e) {
			fail(e);
		}
	};
}

let shownCover = null;

export function renderPlayer() {
	const s = player.now;
	const song = s.current;
	$('np-title').textContent = song?.title ?? 'Nothing playing';
	$('np-sub').textContent = song ? dots(song.artist, song.album) : 'Pick something below.';
	const cover = song ? `${song.id}:${song.cover}` : '';
	if (cover !== shownCover) {
		shownCover = cover;
		void showCover($('np-cover'), song?.cover, 300);
	}
	$('np-star').hidden = !song;
	$('np-star').setAttribute('aria-pressed', String(!!song?.starred));
	$('np-star').title = song?.starred
		? 'Starred in Navidrome (click to unstar)'
		: 'Star in Navidrome';

	setIcon('toggle', s.playing ? 'pause' : 'play', 22);
	setLabel('toggle', s.playing ? 'Pause' : 'Play');
	$('toggle').classList.toggle('busy', !!s.loading);
	for (const id of ['toggle', 'prev', 'next']) $(id).disabled = !s.length;
	$('repeat').setAttribute('aria-pressed', String(s.repeat !== 'off'));
	$('repeat').classList.toggle('one', s.repeat === 'one');
	setLabel('repeat', REPEAT[s.repeat]);

	const duration = s.duration || 0;
	$('seek').max = String(Math.max(1, Math.floor(duration)));
	$('seek').disabled = !song;
	if (!seeking) {
		$('seek').value = String(Math.floor(s.position || 0));
		$('pos').textContent = time(s.position);
	}
	$('dur').textContent = time(duration);
	$('now').style.setProperty('--at', paint('seek'));

	const server = s.output === 'server';
	document.body.classList.toggle('out-server', server);
	document.body.classList.toggle('idle', !s.length && !s.error);
	if (!s.length) openPlayer(false);
	if (inBar) tellOptions(s);
	if (document.activeElement !== $('volume')) $('volume').value = String(s.volume);
	paint('volume');
	setIcon('mute', s.muted || s.volume === 0 ? 'muted' : 'speaker', 16);
	$('mute').setAttribute('aria-label', s.muted ? 'Unmute' : 'Mute');
	$('mute').setAttribute('aria-pressed', String(!!s.muted));
	$('mute').hidden = server;
	$('output').value = s.output;
	$('quality-box').hidden = server;
	$('bitrate').value = String(s.bitrate);
	$('scrobble').checked = !!s.scrobble;
	$('error').hidden = !s.error;
	$('error').textContent = s.error || '';
	$('qcount').textContent = s.length ? String(s.length) : '';
}
