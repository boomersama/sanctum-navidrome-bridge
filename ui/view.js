// What's under the player: one page of the library at a time, with Back inside a tab.
import * as ui from '/ext-ui.js';
import { icon, player } from './music.js';
import { note } from './parts.js';

const { $, errorText, fill, h } = ui;
const S = window.sanctum;
const el = $('view');

/**
 * On the plugin's own page Sanctum draws the tabs, the filter and Back, like for its own pages.
 * In a chat's side panel, and in a Sanctum from before it could, they're drawn here.
 */
export const inBar = S.view === 'page' && !!ui.bar && !!S.ui.page;
export const bar = (change) => inBar && ui.bar(change);
document.body.classList.toggle('paged', inBar);

/** Pages opened over the tab's own, the latest last: { page, name }. */
let stack = [];
let showTab = () => {};
let latest = 0;

let onmove = () => {};
/** onmove(name) runs when another page shows, with the name of one opened over a tab's. */
export const followPages = (run) => (onmove = run);
function show() {
	onmove(stack.at(-1)?.name ?? '');
	(stack.at(-1)?.page ?? showTab)();
}
const toTop = () => (inBar ? scrollTo(0, 0) : (el.scrollTop = 0));

/** Show a tab's page. */
export function openTab(page) {
	showTab = page;
	stack = [];
	show();
}
/** Open a page over this one. */
export function openPage(name, page) {
	stack.push({ page, name });
	show();
	toTop();
}
export function goBack() {
	stack.pop();
	show();
	toTop();
}
export const backButton = () =>
	!inBar &&
	h(
		'div',
		{ class: 'pad' },
		h(
			'button',
			{ type: 'button', class: 'back', 'aria-label': 'Back', onclick: goBack },
			icon('back', 16),
			h('span', null, 'Back')
		)
	);

export function put(...kids) {
	fill(el, kids);
	markPlaying();
}

/**
 * Fetch something and show it in `box`, if nothing else was asked for meanwhile. render(data)
 * returns what to show.
 */
export async function load(fetch, render, { box = el, loading = 'Loading…' } = {}) {
	const mine = ++latest;
	if (loading) fill(box, note(loading));
	let kids;
	try {
		const data = await fetch();
		if (mine !== latest) return;
		kids = render(data);
	} catch (e) {
		if (mine !== latest) return;
		kids = errorNote(e);
	}
	fill(box, kids);
	markPlaying();
}

/** What went wrong; "not set up" gets a way to the setup box. */
function errorNote(e) {
	const text = errorText(e);
	if (!/set up your navidrome/i.test(text))
		return h('div', { class: 'pad' }, h('p', { class: 'error' }, text));
	return h(
		'div',
		{ class: 'pad' },
		h('p', { class: 'dim' }, 'Your library shows here once your Navidrome server is set up.'),
		// On its own page, Sanctum has the button for that at the top.
		S.view !== 'page' &&
			h(
				'button',
				{ type: 'button', class: 'primary', onclick: () => S.ui.openSettings().catch(() => {}) },
				'Set up the server'
			)
	);
}

/** The track that's playing stands out in every list; the queue marks it by its place. */
export function markPlaying() {
	const { current, index } = player.now ?? {};
	for (const li of el.querySelectorAll('.song')) {
		const { id, place } = li.dataset;
		const on = place ? Number(place) === index : !!current && id === current.id;
		li.classList.toggle('current', on);
		if (on) li.setAttribute('aria-current', 'true');
		else li.removeAttribute('aria-current');
	}
}
