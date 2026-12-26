// Now playing, at the top of the page: the track, the controls and the playback options.
import { $, debounce, fill } from '/ext-ui.js';
import { showCover } from './covers.js';
import { control, dots, fail, icon, player, time } from './music.js';

const S = window.sanctum;
/** Fills a slider's track up to its value, in Sanctum's own look. */
const paint = (id) => {
	const { value, max } = $(id);
	$(id).style.setProperty('--fill', `${(value / (max || 1)) * 100}%`);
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

export function startPlayer() {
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
	paint('seek');

	const server = s.output === 'server';
	document.body.classList.toggle('out-server', server);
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
