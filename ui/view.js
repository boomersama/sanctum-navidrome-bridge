// What's over the player: one page of the library at a time, with Back inside a tab.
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
document.body.classList.toggle('paged', inBar);

const root = document.documentElement;
export const narrow = () => root.hasAttribute('data-narrow');
/** On phones what's playing is docked at the bottom, so there Play stays in the page. */
export const mainInBar = () => inBar && !narrow();

/** What the library has in the bar, kept while the full player is over it. */
let wants = {};
let covered = false;
const COVERED = { full: true, main: null, filter: null, sections: [] };
export function bar(change) {
	if (!inBar) return;
	wants = { ...wants, ...change };
	if (!covered) ui.bar(wants);
	// Words are put in the filter once.
	if (!covered && wants.filter) wants.filter = { ...wants.filter, words: undefined };
}
/**
 * The full player takes the whole page, as one under it called `name`. You find it open again when
 * you come back from another page of Sanctum.
 */
export function cover(name) {
	covered = true;
	ui.bar({ ...COVERED, sub: name, again: 'player' });
}
/** It gives the page back. stay: also when a chat or another page opened it. */
export function uncover(stay) {
	covered = false;
	bar({ full: false, again: '', stay });
}
let press = () => {};
/** The page's main button in Sanctum's bar, and what it does; null for none. */
export function setMain(main, run = () => {}) {
	press = run;
	bar({ main: mainInBar() ? main : null });
}
export const pressMain = () => press();

/** Pages opened over the tab's own, the latest last: { page, name }. */
let stack = [];
let showTab = () => {};
let latest = 0;

let onmove = () => {};
/** onmove(name) runs when another page shows, with the name of one opened over a tab's. */
export const followPages = (run) => (onmove = run);
function show() {
	setMain(null);
	onmove(stack.at(-1)?.name ?? '');
	(stack.at(-1)?.page ?? showTab)();
}
/** Phones scroll the page, everything else the part over the player. */
const toTop = () => {
	scrollTo(0, 0);
	$('scroll').scrollTop = 0;
};

/** A page is open over the tab's own. */
export const overTab = () => stack.length > 0;

/** Show a tab's page. */
export function openTab(page) {
	showTab = page;
	stack = [];
	show();
	toTop();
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

// A phone turned on its side, or split view: the other layout has its buttons elsewhere.
if (inBar)
	new MutationObserver(show).observe(root, { attributes: true, attributeFilter: ['data-narrow'] });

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
	if (loading) fill(box, h('p', { class: 'dim wait' }, loading));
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
		return note(text, h('button', { type: 'button', onclick: show }, 'Try again'));
	return note(
		'Your library shows here once your Navidrome server is set up.',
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
