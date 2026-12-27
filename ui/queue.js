// The queue: what plays next, to reorder or clear. Sanctum's player has the Undo for that.
import { $, count, h } from '/ext-ui.js';
import { coverBox } from './covers.js';
import { control, dots, fail, player, time } from './music.js';
import { iconButton, note, songRow } from './parts.js';
import { bar, load } from './view.js';

const S = window.sanctum;

/** What's on the page: the version of the queue, and whether it was playing. */
let shown = '';
const version = ({ queueVersion, playing }) => `${queueVersion} ${playing}`;
export const queueChanged = () => version(player.now) !== shown;

/** What's typed in the filter, and how to clear it. */
let words = '';
let clearFilter = () => {};
/** Every word is in one of the texts. */
export const matches = (q, ...texts) => {
	const all = texts.join('\n').toLowerCase();
	return q
		.toLowerCase()
		.split(/\s+/)
		.every((word) => all.includes(word));
};

/** The queue's tab was opened, or its filter changed. */
export async function showQueue(q = '', clear = clearFilter) {
	words = q;
	clearFilter = clear;
	await draw();
	if (!q) $('view').querySelector('.current')?.scrollIntoView({ block: 'center' });
}

/** Where the keyboard goes on after a change: the place of the row that was moved or taken out. */
let next = null;
/** The queue changed: the page stays where it is, and so does the keyboard. */
export async function refreshQueue() {
	const button = document.activeElement;
	const row = $('view').contains(button) ? button.closest('[data-place]') : null;
	const nth = row ? [...row.querySelectorAll('button')].indexOf(button) : -1;
	const place = next ?? Number(row?.dataset.place);
	next = null;
	await draw();
	if (!row) return;
	const rows = [...$('view').querySelectorAll('[data-place]')];
	const buttons = (
		rows.find((r) => Number(r.dataset.place) >= place) ?? rows.at(-1)
	)?.querySelectorAll('button');
	// The row first: its icons are only there while it has the keyboard or the mouse.
	buttons?.[0].focus({ preventScroll: true });
	buttons?.[nth]?.focus({ preventScroll: true });
}

async function draw() {
	await load(
		() => S.music.state(true),
		(state) => {
			player.now = state;
			shown = version(state);
			const { queue } = state;
			const rows = queue
				.map((song, i) => [song, i])
				.filter(([s]) => !words || matches(words, s.title, s.artist, s.album));
			bar({ filter: { what: 'tracks', of: queue.length, found: rows.length } });
			if (!queue.length) return note('The queue is empty. Play an album, a playlist or a track.');
			if (!rows.length)
				return note(
					`Nothing in the queue matches ${words}`,
					h('button', { type: 'button', onclick: () => clearFilter() }, 'Clear filter')
				);
			const total = queue.reduce((sum, song) => sum + (song.duration || 0), 0);
			return [
				h(
					'div',
					{ class: 'tools' },
					h('span', { class: 'dim' }, dots(count(queue.length, 'track'), time(total))),
					h(
						'button',
						{ type: 'button', disabled: state.playing && queue.length === 1, onclick: clear },
						state.playing ? 'Clear the rest' : 'Clear'
					)
				),
				h(
					'ol',
					{ class: 'list' },
					rows.map(([song, i]) => row(song, i, queue))
				),
				h('p', { class: 'hold-hint' }, 'Hold a track to move it or take it out.')
			];
		},
		{ loading: null }
	);
}

/** Asks like Sanctum does before a delete. Shift-click skips that. */
async function clear(e) {
	try {
		const sure =
			e.shiftKey ||
			!S.ui.sureToDelete ||
			(await S.ui.sureToDelete('Clear the queue?', {
				text: player.now.playing ? 'The track that’s playing stays.' : '',
				yes: 'Clear'
			}));
		if (sure) await control('clear');
	} catch (error) {
		fail(error);
	}
}

function row(song, i, { length }) {
	const last = i === length - 1;
	const move = (to) => {
		next = to;
		control('move', { from: i, to });
	};
	const drop = () => {
		next = i;
		control('remove', i);
	};
	const now = player.now.index;
	const after = i < now ? now : now + 1;
	return songRow(song, {
		lead: coverBox(song.cover, 'tiny', 96),
		sub: dots(song.artist, song.album),
		dataset: { place: String(i) },
		onclick: () => control('jump', i),
		acts: [
			// Between the tracks a filter leaves, up and down would say little.
			!words && [
				iconButton('up', 'Move up', `Move ${song.title} up`, () => move(i - 1), { disabled: !i }),
				iconButton('down', 'Move down', `Move ${song.title} down`, () => move(i + 1), {
					disabled: last
				})
			],
			iconButton('x', 'Remove from the queue', `Remove ${song.title} from the queue`, drop)
		],
		menu: [
			{ label: 'Play next', disabled: i === now || i === after, run: () => move(after) },
			{ label: 'Move up', disabled: !i, run: () => move(i - 1) },
			{ label: 'Move down', disabled: last, run: () => move(i + 1) },
			{ label: 'Move to the end', disabled: last, run: () => move(length - 1) }
		],
		last: [{ label: 'Remove from the queue', danger: true, run: drop }]
	});
}
