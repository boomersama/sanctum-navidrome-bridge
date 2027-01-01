// Now playing: the track, the controls and the playback options. They stand in the bar at the
// bottom and again in the full player, so everything here is done to all of a name's parts.
import { $, fill, h } from '/ext-ui.js';
import { showCover } from './covers.js';
import { clock, control, dots, fail, icon, player, time } from './music.js';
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
const RATES = [0, 320, 256, 192, 160, 128, 96, 64];
const rateName = (n) => (n ? `${n} kbps` : 'Original');
let told = '';
function tellOptions({ bitrate, scrobble }) {
	const now = JSON.stringify([bitrate, scrobble]);
	if (now === told) return;
	told = now;
	const quality = RATES.map((n) => ({ id: String(n), label: rateName(n) }));
	bar({
		more: [
			{ id: 'bitrate', label: 'Quality', options: quality, value: String(bitrate) },
			{ id: 'scrobble', label: 'Scrobble', on: !!scrobble }
		]
	});
}
/** One of them was used in ⋯. */
export function changeOption({ more, value, on }) {
	if (more === 'scrobble') control('scrobble', on);
	else if (more === 'bitrate') control('bitrate', Number(value));
}

/** onopen: the cover was pressed. */
export function startPlayer(onopen) {
	fill($('np-hint'), icon('open', 20));
	$('np-open').onclick = onopen;
	fill(
		$('bitrate'),
		RATES.map((n) => h('option', { value: String(n) }, rateName(n)))
	);

	for (const name of ['shuffle', 'prev', 'stop', 'next', 'repeat', 'star']) draw(name, name);
	label('shuffle', 'Shuffle the rest of the queue');
	label('prev', 'Previous');
	label('stop', 'Stop');
	label('next', 'Next');
	fill($('more'), icon('sliders'));
	$('more').onclick = () => {
		const open = document.body.classList.toggle('opts-open');
		$('more').setAttribute('aria-expanded', String(open));
	};
	for (const action of ['shuffle', 'prev', 'toggle', 'stop', 'next', 'mute'])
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
		el.oninput = () => {
			paint(el);
			control('volume', Number(el.value));
		};
	});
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
		if (!inBar) void showCover($('np-cover'), song?.cover, 300);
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
	each('toggle', (el) => (el.disabled = !s.length));
	for (const part of ['prev', 'stop', 'next']) each(part, (el) => (el.disabled = !song));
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

	document.body.classList.toggle('idle', !song && !s.error);
	document.body.classList.toggle('empty', !s.length);
	if (inBar) tellOptions(s);
	each('volume', (el) => {
		if (document.activeElement !== el) el.value = String(s.volume);
		paint(el);
	});
	draw('mute', s.muted || s.volume === 0 ? 'muted' : 'speaker', 16, 20);
	label('mute', s.muted ? 'Unmute' : 'Mute');
	each('mute', (el) => el.setAttribute('aria-pressed', String(!!s.muted)));
	$('bitrate').value = String(s.bitrate);
	$('scrobble').checked = !!s.scrobble;
	each('error', (el) => (el.hidden = !s.error));
	say('error', s.error || '');
	$('qcount').textContent = s.length ? String(s.length) : '';
}
