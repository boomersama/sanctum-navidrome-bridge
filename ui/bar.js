// The controls in the top bar of a chat, and of the Code page.
import { $, fill, h } from '/ext-ui.js';
import { running } from './commands.js';
import { control, dots, fail, followPlayer, icon, player } from './music.js';

const S = window.sanctum;
const inCode = S.slot === 'code.toolbar';
/** The Code page on a phone: Sanctum has the buttons in the page's ⋯. */
let inMenu = false;

/**
 * Phones: play/pause, stop and the library button (the chat gives plugin buttons a row of their
 * own when the top bar is full). Wider screens: previous, play/pause, stop, next, with the
 * track's name in their tooltip. A chat has a Music button of its own for the library there, the
 * Code page doesn't.
 */
const isNarrow = () => !inCode && (matchMedia('(hover: none)').matches || screen.width < 700);

const button = (label, onclick, props, ...kids) =>
	h('button', { type: 'button', title: label, 'aria-label': label, onclick, ...props }, kids);

/** The library opens in the chat's side panel, or without one on the plugin's page. */
async function openLibrary() {
	try {
		if (!(await S.ui.openPanel())) await S.ui.openSettings();
	} catch (e) {
		fail(e);
	}
}

/** What the page's ⋯ has on a phone. [] elsewhere: the buttons are in the bar. */
const menuTools = (song, playing) =>
	inMenu
		? [
				...(song
					? [
							{ id: 'toggle', label: playing ? 'Pause' : 'Play' },
							{ id: 'stop', label: 'Stop' },
							{ id: 'next', label: 'Next track' }
						]
					: []),
				{ id: 'library', label: 'Music library' }
			].map((t) => ({ ...t, menu: t.label }))
		: [];
let shown = '';
function render() {
	const song = player.now?.current;
	const playing = !!player.now?.playing;
	// The player tells its time every second. A button that's replaced meanwhile loses its click.
	const now = JSON.stringify([song?.id, song?.title, song?.artist, playing, inMenu]);
	if (now === shown) return;
	shown = now;
	const label = playing ? 'Pause' : 'Play';
	const step = (name, text) => button(text, () => control(name), { class: 'icon' }, icon(name, 15));
	const library = (props, ...words) =>
		button(
			'Open the music library',
			openLibrary,
			{ 'aria-label': 'Music library', ...props },
			icon('note', inCode ? 17 : 15),
			words
		);
	const toggle =
		song &&
		button(
			`${label}: ${dots(song.title, song.artist)}`,
			() => control('toggle'),
			{ class: playing ? 'icon on' : 'icon', 'aria-label': label },
			icon(playing ? 'pause' : 'play', 15)
		);
	const stop = song && step('stop', 'Stop');
	if (inCode) S.ui.tools(menuTools(song, playing)).catch(() => {});
	if (isNarrow())
		fill(
			$('bar'),
			toggle,
			stop,
			library({ class: song ? 'icon' : '' }, !song && h('span', null, 'Music'))
		);
	else
		fill(
			$('bar'),
			inCode && library({ class: 'icon library' }),
			song && [step('prev', 'Previous'), toggle, stop, step('next', 'Next')]
		);
}

export function startBar() {
	$('bar').hidden = false;
	render();
	if (inCode) {
		S.on('layout', ({ narrow }) => {
			inMenu = narrow === true;
			render();
		});
		S.on('tool', ({ id }) => void (id === 'library' ? openLibrary() : control(id)));
	}
	/** What went wrong last. A track that can't play is told once, not every second. */
	let wrong;
	followPlayer(() => {
		const { error } = player.now;
		if (error && wrong !== undefined && error !== wrong && !running.now) fail(error);
		wrong = error ?? null;
		render();
	}).catch(() => {}); // not set up: only the library button
}
