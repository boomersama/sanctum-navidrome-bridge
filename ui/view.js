// What's under the player: one page of the library at a time, with Back inside a tab.
import { $, errorText, fill, h } from '/ext-ui.js';
import { icon, player } from './music.js';
import { note } from './parts.js';

const S = window.sanctum;
const el = $('view');

/** Pages opened over the tab's own, the latest last. */
let stack = [];
let showTab = () => {};
let latest = 0;

const show = () => (stack.at(-1) ?? showTab)();

/** Show a tab's page. */
export function openTab(page) {
	showTab = page;
	stack = [];
	show();
}
/** Open a page over this one. */
export function openPage(page) {
	stack.push(page);
	show();
	el.scrollTop = 0;
}
function goBack() {
	stack.pop();
	show();
}
export const backButton = () =>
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
		h('p', null, 'Connect your Navidrome server to start.'),
		S.view === 'page'
			? h(
					'p',
					{ class: 'dim' },
					'Fill in the Navidrome server box above: address, username and password.'
				)
			: h(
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
