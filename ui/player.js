// Now playing: the track, the controls and the playback options. They stand in the bar under the
// library and again in the full player, so everything here is done to all of a name's parts.
import { $, debounce, fill, h } from '/ext-ui.js';
import { showCover } from './covers.js';
import { clock, control, dots, fail, icon, notify, player, time } from './music.js';
import { bar, inBar } from './view.js';

const S = window.sanctum;
const PARTS = {};
for (const el of document.querySelectorAll('[data-part]')) (PARTS[el.dataset.part] ??= []).push(el);
const each = (part, run) => PARTS[part].forEach(run);
const say = (part, text) => each(part, (el) => (el.textContent = text));
/** In the full player the icons are bigger. */
const draw = (part, name, size = 18, big = 24) =>
	each(part, (el) => fill(el, icon(name, el.closest('.full') ? big : size)));
const label = (part, text) =>
	each(part, (el) => {
		el.title = text;
		el.setAttribute('aria-label', text);
	});
/** Fills a slider's track up to its value, in Sanctum's own look. */
const paint = (el) => {
	const fill = `${(el.value / (el.max || 1)) * 100}%`;
	el.style.setProperty('--fill', fill);
	return fill;
};
const REPEAT = {
	off: 'Repeat: off',
	all: 'Repeat: the whole queue',
	one: 'Repeat: this track'
};

/** You're moving the position: it doesn't follow the track until you let go. */
let seeking = false;
/** Go to a place in the track. */
export function seek(to) {
	clock.jump(to);
	control('seek', to);
}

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

/** onopen: the cover was pressed. */
export function startPlayer(onopen) {
	// It's at the bottom edge: Sanctum shows its notices above it.
	if (inBar)
		new ResizeObserver(() =>
			bar({
				foot: $('now').offsetHeight && Math.ceil(innerHeight - $('now').getBoundingClientRect().top)
			})
		).observe($('now'));
	fill($('np-hint'), icon('open', 20));
	$('np-open').onclick = onopen;
	fill(
		$('output'),
		parts(OUTPUTS).map(({ id, label }) => h('option', { value: id }, label))
	);
	fill(
		$('bitrate'),
		RATES.map((n) => h('option', { value: String(n) }, rateName(n)))
	);

	for (const name of ['shuffle', 'prev', 'next', 'repeat', 'star']) draw(name, name);
	label('shuffle', 'Shuffle the rest of the queue');
	label('prev', 'Previous');
	label('next', 'Next');
	fill($('more'), icon('sliders'));
	$('more').onclick = () => {
		const open = document.body.classList.toggle('opts-open');
		$('more').setAttribute('aria-expanded', String(open));
	};
	for (const action of ['shuffle', 'prev', 'toggle', 'next', 'mute'])
		each(action, (el) => (el.onclick = () => control(action)));
	each('repeat', (el) => {
		el.onclick = () => {
			const order = Object.keys(REPEAT);
			control('repeat', order[(order.indexOf(player.now?.repeat ?? 'off') + 1) % order.length]);
		};
	});
	each('seek', (el) => {
		el.oninput = () => {
			seeking = true;
			paint(el);
			say('pos', time(el.value));
		};
		el.onchange = () => {
			seeking = false;
			seek(Number(el.value));
		};
	});
	each('volume', (el) => {
		const set = () => control('volume', Number(el.value));
		const setSoon = debounce(set, 250);
		// Navidrome's speakers take a request for each change.
		el.oninput = () => {
			paint(el);
			(player.now?.output === 'server' ? setSoon : set)();
		};
	});
	$('output').onchange = () => control('output', $('output').value);
	$('bitrate').onchange = () => control('bitrate', Number($('bitrate').value));
	$('scrobble').onchange = () => control('scrobble', $('scrobble').checked);
	each('star', (el) => (el.onclick = star));
}
async function star() {
	const song = player.now?.current;
	if (!song) return;
	try {
		song.starred = (await S.music.star(song.id, !song.starred, 'song')).starred;
		renderPlayer();
	} catch (e) {
		fail(e);
	}
}

let shownCover = null;

export function renderPlayer() {
	const s = player.now;
	const song = s.current;
	say('title', song?.title ?? 'Nothing playing');
	say('sub', song ? dots(song.artist, song.album) : 'Pick something to play.');
	// What's too long for its line.
	for (const part of ['title', 'sub'])
		each(part, (el) => el.closest('.full') && (el.title = el.textContent));
	const cover = song ? `${song.id}:${song.cover}` : '';
	if (cover !== shownCover) {
		shownCover = cover;
		void showCover($('np-cover'), song?.cover, 300);
	}
	$('np-open').disabled = !song;
	each('star', (el) => {
		el.hidden = !song;
		el.setAttribute('aria-pressed', String(!!song?.starred));
	});
	label('star', song?.starred ? 'Starred in Navidrome (click to unstar)' : 'Star in Navidrome');

	draw('toggle', s.playing ? 'pause' : 'play', 22, 36);
	label('toggle', s.playing ? 'Pause' : 'Play');
	each('toggle', (el) => el.classList.toggle('busy', !!s.loading));
	for (const part of ['toggle', 'prev', 'next']) each(part, (el) => (el.disabled = !s.length));
	each('repeat', (el) => {
		el.setAttribute('aria-pressed', String(s.repeat !== 'off'));
		el.classList.toggle('one', s.repeat === 'one');
	});
	label('repeat', REPEAT[s.repeat]);

	const duration = s.duration || 0;
	each('seek', (el) => {
		el.max = String(Math.max(1, Math.floor(duration)));
		el.disabled = !song;
		if (!seeking) el.value = String(Math.floor(s.position || 0));
		const at = paint(el);
		el.setAttribute('aria-valuetext', `${time(el.value)} of ${time(duration)}`);
		$('now').style.setProperty('--at', at);
	});
	if (!seeking) say('pos', time(s.position));
	say('dur', time(duration));
	// Together they make the whole track, also while one second turns into the next.
	say('left', `-${time(Math.max(0, Math.floor(duration) - Math.floor(s.position || 0)))}`);

	const server = s.output === 'server';
	document.body.classList.toggle('out-server', server);
	document.body.classList.toggle('idle', !s.length && !s.error);
	if (inBar) tellOptions(s);
	each('volume', (el) => {
		if (document.activeElement !== el) el.value = String(s.volume);
		paint(el);
	});
	draw('mute', s.muted || s.volume === 0 ? 'muted' : 'speaker', 16, 20);
	label('mute', s.muted ? 'Unmute' : 'Mute');
	each('mute', (el) => {
		el.setAttribute('aria-pressed', String(!!s.muted));
		el.hidden = server;
	});
	$('output').value = s.output;
	$('quality-box').hidden = server;
	$('bitrate').value = String(s.bitrate);
	$('scrobble').checked = !!s.scrobble;
	each('error', (el) => (el.hidden = !s.error));
	say('error', s.error || '');
	$('qcount').textContent = s.length ? String(s.length) : '';
}
