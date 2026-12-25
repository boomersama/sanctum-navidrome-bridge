// The lists the library is made of: tracks, albums, artists, and what's over them.
import { count, h } from '/ext-ui.js';
import { coverBox } from './covers.js';
import { dots, enqueue, fail, icon, play, playNext, playRandom, time } from './music.js';

const S = window.sanctum;

export const note = (text) => h('p', { class: 'dim pad' }, text);

/** A button with an icon and words. */
export const button = (iconName, text, onclick, props = {}) =>
	h('button', { type: 'button', onclick, ...props }, icon(iconName, 14), h('span', null, text));

export const iconButton = (iconName, title, label, onclick, props = {}) =>
	h(
		'button',
		{ type: 'button', class: 'icon small', title, 'aria-label': label, onclick, ...props },
		icon(iconName, 16)
	);

/** Star something, or take its star away. */
export function starButton(item, kind) {
	const b = iconButton('star', '', '', async () => {
		try {
			item.starred = (await S.music.star(item.id, !item.starred, kind)).starred;
			show();
		} catch (e) {
			fail(e);
		}
	});
	b.classList.add('star');
	const show = () => {
		b.title = item.starred ? 'Unstar' : 'Star';
		b.setAttribute('aria-label', b.title);
		b.setAttribute('aria-pressed', String(!!item.starred));
	};
	show();
	return b;
}

/** One track: a press plays it, with buttons (`actions`) at its end. */
export const songRow = (song, { lead, sub, dataset, onclick }, ...actions) =>
	h(
		'li',
		{ class: 'song', dataset },
		h(
			'button',
			{ type: 'button', class: 'song-main', title: `Play ${song.title}`, onclick },
			lead,
			h(
				'span',
				{ class: 'song-text' },
				h('span', { class: 'song-title' }, song.title),
				h('span', { class: 'song-sub dim' }, sub || null)
			),
			h('span', { class: 'dur dim' }, song.duration ? time(song.duration) : '')
		),
		h('span', { class: 'song-acts' }, actions)
	);

/**
 * Tracks that play from the one you press. Each has its cover (covers), or its number on the
 * album or in the list (inOrder).
 */
export function songList(songs, { covers, inOrder, hideArtist, showAlbum } = {}) {
	if (!songs.length) return note('No tracks.');
	const number = (song, i) =>
		h('span', { class: 'num dim' }, String((!inOrder && song.track) || i + 1));
	return h(
		'ol',
		{ class: 'songs' },
		songs.map((song, i) =>
			songRow(
				song,
				{
					lead: covers ? coverBox(song.cover, 'tiny', 80) : number(song, i),
					sub: dots(!hideArtist && song.artist, showAlbum && song.album),
					dataset: { id: song.id },
					onclick: () => play(songs, i)
				},
				iconButton('playNext', 'Play next', `Play ${song.title} next`, () => playNext([song])),
				iconButton('plus', 'Add to queue', `Add ${song.title} to the queue`, () =>
					enqueue([song], 'Added to the queue')
				),
				starButton(song, 'song')
			)
		)
	);
}

/** What to do with all of a list's tracks. */
export function playBar(songs) {
	const disabled = !songs.length;
	const shuffled = () => play(songs, Math.floor(Math.random() * songs.length), { shuffle: true });
	const add = () => enqueue(songs, `Added ${count(songs.length, 'track')}`);
	return h(
		'div',
		{ class: 'playbar' },
		button('play', 'Play', () => play(songs), { class: 'primary', disabled }),
		button('shuffle', 'Shuffle', shuffled, { disabled }),
		// Only their icons on phones.
		button('playNext', 'Play next', () => playNext(songs), {
			class: 'short',
			title: 'Play next',
			'aria-label': 'Play next',
			disabled
		}),
		button('plus', 'Add to queue', add, {
			class: 'short',
			title: 'Add to queue',
			'aria-label': 'Add to queue',
			disabled
		})
	);
}

export const randomMix = (text, genre, props) =>
	button('shuffle', text, () => playRandom(genre), props);

/** open(album) runs when one is pressed. */
export const albumGrid = (albums, open, empty = 'No albums.') =>
	albums.length
		? h(
				'ul',
				{ class: 'grid' },
				albums.map((a) =>
					h(
						'li',
						null,
						h(
							'button',
							{
								type: 'button',
								class: 'tile',
								title: dots(a.name, a.artist),
								onclick: () => open(a)
							},
							coverBox(a.cover, '', 300),
							h('span', { class: 'tile-title' }, a.name),
							h('span', { class: 'tile-sub dim' }, dots(a.artist, a.year))
						)
					)
				)
			)
		: note(empty);

/** Rows to open: { name, meta, cover }; cover left out: no picture. */
export const rowList = (items, describe, open, empty) =>
	items.length
		? h(
				'ul',
				{ class: 'rows' },
				items.map((item) => {
					const { name, meta, cover } = describe(item);
					return h(
						'li',
						null,
						h(
							'button',
							{ type: 'button', class: 'row', onclick: () => open(item) },
							cover,
							h('span', { class: 'row-title' }, name),
							h('span', { class: 'dim' }, meta)
						)
					);
				})
			)
		: note(empty);

export const artistList = (artists, open, empty = 'No artists.') =>
	rowList(
		artists,
		(a) => ({
			name: a.name,
			meta: a.albums ? count(a.albums, 'album') : '',
			cover: coverBox(a.cover, 'tiny round', 80)
		}),
		open,
		empty
	);

/** The top of an album's, artist's, playlist's or genre's page. */
export const header = ({ title, sub, cover, actions }) =>
	h(
		'div',
		{ class: 'head' },
		cover,
		h(
			'div',
			{ class: 'head-text' },
			h('h2', null, title),
			sub && h('p', { class: 'dim' }, sub),
			actions && h('div', { class: 'head-acts' }, actions)
		)
	);
