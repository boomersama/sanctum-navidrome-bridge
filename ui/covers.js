// Album covers: fetched as bytes through Sanctum and shown as blob: URLs, when they come
// into view.
import { h } from '/ext-ui.js';
import { icon } from './music.js';

const AT_ONCE = 6;

/** Promises of URLs (null: no picture), by id and size. */
const urls = new Map();
const waiting = [];
let running = 0;

export function coverUrl(id, size) {
	const key = `${id}@${size}`;
	if (!urls.has(key)) {
		const turn = new Promise((start) => waiting.push(start));
		urls.set(key, turn.then(() => fetchCover(id, size)).finally(finished));
		startWaiting();
	}
	return urls.get(key);
}
async function fetchCover(id, size) {
	const bytes = await window.sanctum.music.cover(id, size).catch(() => null);
	return bytes && URL.createObjectURL(new Blob([bytes]));
}
function startWaiting() {
	while (running < AT_ONCE && waiting.length) {
		running++;
		waiting.shift()();
	}
}
function finished() {
	running--;
	startWaiting();
}

const observer = new IntersectionObserver(
	(entries) => {
		for (const { isIntersecting, target } of entries) {
			if (!isIntersecting) continue;
			observer.unobserve(target);
			void showCover(target, target.dataset.cover, Number(target.dataset.size));
		}
	},
	{ rootMargin: '200px', scrollMargin: '200px' }
);

/** A square cover that loads when it scrolls into view; a note without an id. */
export function coverBox(id, cls = '', size = 160) {
	const el = h(
		'div',
		{ class: `cover ${cls}`, 'aria-hidden': 'true', dataset: id ? { cover: id, size } : {} },
		!id && icon('note', 20)
	);
	if (id) observer.observe(el);
	return el;
}

/** Sharp enough for the full player. */
const BIG = 1000;
const MOST_BIG = 4;
const big = new Map();
/** The URL of a big one (null: no picture). Only the last few are kept. */
function bigUrl(id) {
	const url = big.get(id) ?? fetchCover(id, BIG);
	big.delete(id);
	big.set(id, url);
	for (const old of [...big.keys()].slice(0, -MOST_BIG)) {
		void big.get(old).then((u) => u && URL.revokeObjectURL(u));
		big.delete(old);
	}
	return url;
}
/** The full player's cover: the small one that's there already, then the big one over it. */
export async function showBigCover(el, id) {
	if (el.dataset.cover === (id ?? '')) return;
	el.dataset.cover = id ?? '';
	// The last one stays until this one is there.
	const put = (url) => {
		if (el.dataset.cover !== (id ?? '')) return;
		el.style.backgroundImage = url ? `url("${url}")` : '';
		el.replaceChildren(...(url ? [] : [icon('note', 22)]));
	};
	put(id && (await coverUrl(id, 300)));
	const url = id && el.dataset.cover === id && (await bigUrl(id));
	if (!url) return;
	const ready = new Image();
	ready.src = url;
	await ready.decode().catch(() => {});
	put(url);
}

/** Put a cover in an element, unless it was given another one since. */
export async function showCover(el, id, size) {
	el.dataset.cover = id ?? '';
	el.style.backgroundImage = '';
	el.replaceChildren(...(id ? [] : [icon('note', 22)]));
	const url = id && (await coverUrl(id, size));
	if (url && el.dataset.cover === id) el.style.backgroundImage = `url("${url}")`;
}
