// The controls in a chat's top bar.
import { $, fill, h } from '/ext-ui.js';
import { running } from './commands.js';
import { control, dots, fail, followPlayer, icon, player } from './music.js';

const S = window.sanctum;

/**
 * Phones: play/pause and the library button (the chat gives plugin buttons a row of their
 * own when the top bar is full). Wider screens: previous, play/pause, next, with the track's
 * name in their tooltip; the chat's own Music button opens the library there.
 */
const isNarrow = () => matchMedia('(hover: none)').matches || screen.width < 700;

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

function render() {
	const song = player.now?.current;
	const playing = !!player.now?.playing;
	const label = playing ? 'Pause' : 'Play';
	const step = (name, text) => button(text, () => control(name), { class: 'icon' }, icon(name, 15));
	const library = button(
		'Open the music library',
		openLibrary,
		{ class: song ? 'icon' : '', 'aria-label': 'Music library' },
		icon('note', 15),
		!song && h('span', null, 'Music')
	);
	const toggle =
		song &&
		button(
			`${label}: ${dots(song.title, song.artist)}`,
			() => control('toggle'),
			{ class: playing ? 'icon on' : 'icon', 'aria-label': label },
			icon(playing ? 'pause' : 'play', 15)
		);
	if (isNarrow()) fill($('bar'), toggle, library);
	else fill($('bar'), song && [step('prev', 'Previous'), toggle, step('next', 'Next')]);
}

export function startBar() {
	$('bar').hidden = false;
	render();
	/** What went wrong last. A track that can't play is told once, not every second. */
	let told;
	followPlayer(() => {
		const { error } = player.now;
		if (error && told !== undefined && error !== told && !running.now) fail(error);
		told = error ?? null;
		render();
	}).catch(() => {}); // not set up: only the library button
}
