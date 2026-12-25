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
					{ class: 'pad tools' },
					h('span', { class: 'dim' }, dots(count(queue.length, 'track'), time(total))),
					clear
				),
				h('ol', { class: 'songs' }, queue.map(row))
			];
		},
		{ loading: null }
	);
	$('view').querySelector('.current')?.scrollIntoView({ block: 'center' });
}

function row(song, i, { length }) {
	const move = (to) => control('move', { from: i, to });
	return songRow(
		song,
		{
			lead: coverBox(song.cover, 'tiny', 80),
			sub: dots(song.artist, song.album),
			dataset: { place: String(i) },
			onclick: () => control('jump', i)
		},
		iconButton('up', 'Move up', `Move ${song.title} up`, () => move(i - 1), { disabled: i === 0 }),
		iconButton('down', 'Move down', `Move ${song.title} down`, () => move(i + 1), {
			disabled: i === length - 1
		}),
		iconButton('x', 'Remove from the queue', `Remove ${song.title} from the queue`, () =>
			control('remove', i)
		)
	);
}
