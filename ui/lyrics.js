// The lyrics in the full player. Lines with times light up as they're sung, word by word if the
// words have times too, and a press on a line goes there. Others just scroll.
import { $, h } from '/ext-ui.js';
import { clock, player } from './music.js';
import { seek } from './player.js';
import { done, items, onAt } from './timing.js';

const S = window.sanctum;
const el = $('lyrics');

// ------------------------------------------------------------------ getting them

const KEEP = 20;
const known = new Map();
/** A track's lyrics, or null. Asked once; what went wrong is asked again the next time. */
export function lyricsOf(id) {
	let found = known.get(id);
	if (!found) {
		found = S.music.lyrics(id).catch(() => {
			known.delete(id);
			return null;
		});
		known.set(id, found);
		for (const old of [...known.keys()].slice(0, -KEEP)) known.delete(old);
	}
	return found;
}

// ------------------------------------------------------------------ showing them

/** Where the line that's sung stands, from the top. */
const AT = 0.34;
/** After you scroll, they wait this long before they follow the track again. */
const PATIENCE_MS = 4000;

let list = [];
let nodes = [];
/** The items that are on now: [first, last]. */
let on = null;
let heldUntil = 0;
let timer;
let frame;
let running = false;

function node(item) {
	const { kind, at, text, words } = item;
	if (kind === 'gap')
		return h(
			'div',
			{ class: 'ly gap', 'aria-hidden': 'true' },
			[0, 1, 2].map(() => h('i'))
		);
	if (kind === 'space') return h('div', { class: 'ly space', 'aria-hidden': 'true' });
	// Arabic and Hebrew run the other way.
	if (at === null) return h('p', { class: 'ly', dir: 'auto' }, text);
	return h(
		'button',
		{ type: 'button', class: 'ly', dir: 'auto', tabindex: '-1', onclick: () => go(at) },
		words ? words.map((w) => h('span', { class: 'w' }, w.text)) : text
	);
}
function go(at) {
	heldUntil = 0;
	seek(at);
	tick();
}

/** null: there are none. */
export function showLyrics(lyrics) {
	list = lyrics ? items(lyrics) : [];
	nodes = list.map(node);
	on = null;
	heldUntil = 0;
	el.classList.toggle('timed', !!lyrics?.timed);
	el.replaceChildren(...nodes);
	el.scrollTop = 0;
	tick(false);
}

function follow(smooth = true) {
	const top = on ? nodes[on[0]].offsetTop - el.clientHeight * AT : 0;
	const far = Math.abs(top - el.scrollTop) > el.clientHeight * 1.5;
	el.scrollTo({ top, behavior: smooth && !far && !S.lessMotion ? 'smooth' : 'instant' });
}

/** Light up what's sung now. Called again and again while they run. */
function tick(smooth = true) {
	if (!el.classList.contains('timed') || !el.clientHeight) return;
	const t = clock.at();
	const now = onAt(list, t);
	const waited = heldUntil > 0 && performance.now() > heldUntil;
	if (waited) heldUntil = 0;
	if (now?.[0] !== on?.[0] || now?.[1] !== on?.[1]) {
		on = now;
		for (const [i, n] of nodes.entries()) {
			const lit = !!on && i >= on[0] && i <= on[1];
			n.classList.toggle('on', lit);
			if (lit) n.setAttribute('aria-current', 'true');
			else n.removeAttribute('aria-current');
		}
		if (!heldUntil) follow(smooth);
	} else if (waited) follow();
	if (!on) return;
	for (let i = on[0]; i <= on[1]; i++) {
		const { kind, words } = list[i];
		if (kind === 'gap') fillUp(nodes[i], done(list[i], t) * 3);
		else if (words)
			words.forEach((w, k) => part(nodes[i].children[k], done(w, t, words[k + 1]?.at)));
	}
}
const fillUp = (n, all) => [...n.children].forEach((dot, k) => part(dot, all - k));
function part(n, share) {
	const p = `${Math.round(Math.min(1, Math.max(0, S.lessMotion ? Math.ceil(share) : share)) * 100)}%`;
	if (n.style.getPropertyValue('--p') !== p) n.style.setProperty('--p', p);
}

/** Words and pauses move all the time, whole lines only now and then. */
function next() {
	clearTimeout(timer);
	cancelAnimationFrame(frame);
	if (!running) return;
	const again = () => {
		tick();
		next();
	};
	const moving = on && (list[on[0]].kind === 'gap' || list[on[1]].words);
	if (moving) frame = requestAnimationFrame(again);
	else timer = setTimeout(again, 60);
}

/** Follow the track, while they're on the screen. */
export function runLyrics(visible) {
	running = visible && !!player.now?.playing;
	tick();
	next();
}

// A press on a line leaves the keyboard where it was: Space goes on to play and pause.
el.addEventListener('mousedown', (e) => e.target.closest('button') && e.preventDefault());
// You're reading ahead: they stay where you put them for a while.
const hold = () => (heldUntil = performance.now() + PATIENCE_MS);
for (const type of ['wheel', 'touchmove']) el.addEventListener(type, hold, { passive: true });
el.addEventListener('pointerdown', (e) => e.target === el && hold());
el.addEventListener('keydown', (e) => /^(Arrow|Page|Home|End)/.test(e.key) && hold());
// Another size: the line goes back to its place.
new ResizeObserver(() => {
	tick(false);
	if (!heldUntil && el.classList.contains('timed')) follow(false);
}).observe(el);
