// The queue: what plays next, to reorder or clear.
import { $, count, h } from '/ext-ui.js';
import { coverBox } from './covers.js';
import { control, dots, player, time } from './music.js';
import { iconButton, note, songRow } from './parts.js';
import { load } from './view.js';

const S = window.sanctum;

/** The version of the queue that's on the page. */
let shown = -1;
export const queueChanged = () => player.now.queueVersion !== shown;

export async function showQueue() {
	await load(
		() => S.music.state(true),
		(state) => {
			player.now = state;
			shown = state.queueVersion;
			const { queue } = state;
			if (!queue.length) return note('The queue is empty. Play an album, a playlist or a track.');
			const total = queue.reduce((sum, song) => sum + (song.duration || 0), 0);
			const clear = h(
				'button',
				{ type: 'button', onclick: () => control('clear') },
				state.playing ? 'Clear the rest' : 'Clear'
			);
			return [
				h(
					'div',
					{ class: 'tools' },
					h('span', { class: 'dim' }, dots(count(queue.length, 'track'), time(total))),
					clear
				),
				h('ol', { class: 'list' }, queue.map(row)),
				h('p', { class: 'hold-hint' }, 'Hold a track to move it or take it out.')
			];
		},
		{ loading: null }
	);
	$('view').querySelector('.current')?.scrollIntoView({ block: 'center' });
}

function row(song, i, { length }) {
	const last = i === length - 1;
	const move = (to) => control('move', { from: i, to });
	const drop = () => control('remove', i);
	const now = player.now.index;
	const next = i < now ? now : now + 1;
	return songRow(song, {
		lead: coverBox(song.cover, 'tiny', 96),
		sub: dots(song.artist, song.album),
		dataset: { place: String(i) },
		onclick: () => control('jump', i),
		acts: [
			iconButton('up', 'Move up', `Move ${song.title} up`, () => move(i - 1), { disabled: !i }),
			iconButton('down', 'Move down', `Move ${song.title} down`, () => move(i + 1), {
				disabled: last
			}),
			iconButton('x', 'Remove from the queue', `Remove ${song.title} from the queue`, drop)
		],
		menu: [
			{ label: 'Play next', disabled: i === now || i === next, run: () => move(next) },
			{ label: 'Move up', disabled: !i, run: () => move(i - 1) },
			{ label: 'Move down', disabled: last, run: () => move(i + 1) },
			{ label: 'Move to the end', disabled: last, run: () => move(length - 1) },
			{ label: 'Remove from the queue', run: drop }
		]
	});
}
