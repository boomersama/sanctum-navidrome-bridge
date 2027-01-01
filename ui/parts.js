// What the library is made of: rows, albums, and what's over them.
import * as ui from '/ext-ui.js';
import { coverBox } from './covers.js';
import { dots, enqueue, fail, icon, notify, play, playNext, playRandom, time } from './music.js';
import { inBar, mainInBar, setMain } from './view.js';

const { count, h } = ui;
const S = window.sanctum;

/** Where a menu's "Go to album" and "Go to artist" lead: set by library.js. */
export const go = { album: null, artist: null };

export const note = (text, ...more) => h('div', { class: 'none' }, h('p', null, text), more);

/** A button with an icon and words. */
export const button = (iconName, text, onclick, props = {}) =>
	h('button', { type: 'button', onclick, ...props }, icon(iconName, 16), h('span', null, text));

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

/** A menu for a row or a tile: right-click it, or hold it on touch screens. */
const giveMenu = (el, name, items) => {
	const all = () => [{ heading: name }, ...items()];
	if (ui.holdMenu) ui.holdMenu(el, name, all);
	else if (ui.menu) el.addEventListener('contextmenu', (e) => ui.menu(e, name, all()));
	return el;
};

/**
 * One thing in a list: a press anywhere on it opens or plays it. `lead` is its picture or number,
 * `sub` the line under its name, `acts` the icons under the mouse, `end` what stands at its right
 * end and `menu()` what's in its ⋯.
 */
export function row({ lead, name, sub, acts, star, end, menu, onclick, title, cls = '', dataset }) {
	const li = h(
		'li',
		{ class: `item ${sub ? '' : 'one'} ${cls}`, dataset },
		lead,
		h(
			'button',
			{ type: 'button', class: 'go', title, onclick },
			h('span', { class: 'item-name' }, name),
			sub && h('span', { class: 'item-sub' }, sub)
		),
		acts && h('span', { class: 'acts' }, acts),
		star,
		end && h('span', { class: 'end' }, end),
		menu &&
			ui.menu &&
			h(
				'button',
				{
					type: 'button',
					class: 'icon small dots',
					title: 'More',
					'aria-label': `More for ${name}`,
					'aria-haspopup': 'menu',
					onclick: (e) => ui.menu(e, name, menu())
				},
				icon('more', 16)
			)
	);
	return menu ? giveMenu(li, name, menu) : li;
}

/** Rows as a list, more of them as you scroll to its end. */
export function list(items, make, { tag = 'ul', atOnce = 100 } = {}) {
	let at = 0;
	const next = () => items.slice(at, (at += atOnce)).map((item, i) => make(item, at - atOnce + i));
	return growing(h(tag, { class: 'list' }, next()), next, items.length > atOnce);
}
/** `next()` gives more to put at the end of `el`, or nothing when there is no more. */
export function growing(el, next, more = true) {
	if (!more) return el;
	const end = h('div');
	const watch = new IntersectionObserver(
		async ([{ isIntersecting }]) => {
			if (!isIntersecting) return;
			watch.unobserve(end);
			const kids = await next();
			el.append(...kids);
			if (kids.length) watch.observe(end);
		},
		{ rootMargin: '600px', scrollMargin: '600px' }
	);
	watch.observe(end);
	return [el, end];
}

/** Where a track comes from, for its menu. */
export const songLinks = (song) => [
	song.albumId && {
		label: 'Go to album',
		run: () => go.album({ id: song.albumId, name: song.album })
	},
	song.artistId && {
		label: 'Go to artist',
		run: () => go.artist({ id: song.artistId, name: song.artist })
	}
];
/** What a track's menu holds everywhere; `star` is its star button. */
const songMenu = (song, star) => [
	{ label: song.starred ? 'Unstar' : 'Star', run: () => star.click() },
	(song.albumId || song.artistId) && '-',
	...songLinks(song)
];

/** One track. `last` closes its menu: what takes it away. */
export function songRow(song, { lead, sub, dataset, onclick, acts, menu, last = [] }) {
	const star = starButton(song, 'song');
	return row({
		cls: 'song',
		lead,
		name: song.title,
		sub,
		dataset,
		title: `Play ${song.title}`,
		onclick,
		acts,
		star,
		end: song.duration ? time(song.duration) : '',
		menu: () => [...menu, '-', ...songMenu(song, star), last.length > 0 && '-', ...last]
	});
}

/**
 * Tracks that play from the one you press. Each has its cover (covers), or its number on the
 * album or in the list (inOrder).
 */
export function songList(songs, { covers, inOrder, hideArtist, showAlbum } = {}) {
	if (!songs.length) return note('No tracks.');
	const number = (song, i) =>
		h('span', { class: 'num' }, String((!inOrder && song.track) || i + 1));
	return [
		list(
			songs,
			(song, i) => {
				const next = () => playNext([song]);
				const add = () => enqueue([song], 'Added to the queue');
				return songRow(song, {
					lead: covers ? coverBox(song.cover, 'tiny', 96) : number(song, i),
					sub: dots(!hideArtist && song.artist, showAlbum && song.album),
					dataset: { id: song.id },
					onclick: () => play(songs, i),
					acts: [
						iconButton('playNext', 'Play next', `Play ${song.title} next`, next),
						iconButton('plus', 'Add to queue', `Add ${song.title} to the queue`, add)
					],
					menu: [
						{ label: 'Play next', run: next },
						{ label: 'Add to queue', run: add }
					]
				});
			},
			{ tag: 'ol' }
		),
		h('p', { class: 'hold-hint' }, 'Hold a track to queue it or star it.')
	];
}

const shuffled = (songs) =>
	play(songs, Math.floor(Math.random() * songs.length), { shuffle: true });
const queueAll = (songs) => enqueue(songs, `Added ${count(songs.length, 'track')}`);

/**
 * What to do with all of a list's tracks, `name`d for its tooltips. Play is the page's main
 * button: in Sanctum's bar on desktop, else the first one here.
 */
export function playBar(songs, name, star) {
	const disabled = !songs.length;
	setMain({ label: 'Play', title: `Play ${name}`.slice(0, 80), disabled }, () => play(songs));
	// Only their icons on phones.
	const short = (iconName, text, run) =>
		button(iconName, text, run, { class: 'short', title: text, 'aria-label': text, disabled });
	return h(
		'div',
		{ class: 'playbar' },
		!mainInBar() && button('play', 'Play', () => play(songs), { class: 'primary', disabled }),
		button('shuffle', 'Shuffle', () => shuffled(songs), { disabled }),
		short('playNext', 'Play next', () => playNext(songs)),
		short('plus', 'Add to queue', () => queueAll(songs)),
		star
	);
}

/** A random mix of one genre, or of everything: the main button of its page. */
export function mixBar(title, genre) {
	setMain({ label: 'Random mix', title }, () => playRandom(genre));
	return (
		!mainInBar() &&
		h(
			'div',
			{ class: 'playbar' },
			button('shuffle', 'Random mix', () => playRandom(genre), { class: 'primary' })
		)
	);
}

/** Play, Shuffle and so on for something whose tracks are fetched first. */
export const listMenu = (tracks) => {
	const then = (run) => () =>
		tracks().then((songs) => (songs.length ? run(songs) : notify('No tracks there')), fail);
	return [
		{ label: 'Play', run: then((songs) => play(songs)) },
		{ label: 'Shuffle', run: then(shuffled) },
		{ label: 'Play next', run: then(playNext) },
		{ label: 'Add to queue', run: then(queueAll) }
	];
};
const starItem = (item, kind) => ({
	label: item.starred ? 'Unstar' : 'Star',
	run: () =>
		S.music.star(item.id, !item.starred, kind).then(({ starred }) => {
			item.starred = starred;
			notify(`${starred ? 'Starred' : 'Unstarred'} ${item.name}`);
		}, fail)
});

export const albumTile = (a) =>
	giveMenu(
		h(
			'li',
			null,
			h(
				'button',
				{
					type: 'button',
					class: 'tile',
					title: dots(a.name, a.artist),
					onclick: () => go.album(a)
				},
				coverBox(a.cover, '', 300),
				h('span', { class: 'tile-title' }, a.name),
				h(
					'span',
					{ class: 'tile-sub' },
					a.artist,
					a.year > 0 && h('span', { class: 'year' }, `${a.artist && ' · '}${a.year}`)
				)
			)
		),
		a.name,
		() => [
			...listMenu(async () => (await S.music.album(a.id)).tracks),
			'-',
			starItem(a, 'album'),
			a.artistId && {
				label: 'Go to artist',
				run: () => go.artist({ id: a.artistId, name: a.artist })
			}
		]
	);
export const albumGrid = (albums) => h('ul', { class: 'grid' }, albums.map(albumTile));

export const artistList = (artists) =>
	list(artists, (a) =>
		row({
			lead: coverBox(a.cover, 'tiny round', 96),
			name: a.name,
			sub: a.albums ? count(a.albums, 'album') : 'Artist',
			onclick: () => go.artist(a),
			menu: () => [
				{
					label: 'Play top tracks',
					run: () =>
						S.music
							.topSongs(a.name, 50)
							.then((songs) => (songs.length ? play(songs) : notify('No top tracks yet')), fail)
				},
				starItem(a, 'artist')
			]
		})
	);

/** The top of an album's, artist's, playlist's or genre's page: the bar has said its name. */
export const header = ({ title, sub, cover, bar }) =>
	h(
		'div',
		{ class: 'head' },
		cover,
		h(
			'div',
			{ class: 'head-text' },
			// In a bar, only what's too long for it.
			(!inBar || title.length > (mainInBar() ? 40 : 24)) && h('h2', null, title),
			sub && h('p', { class: 'dim' }, sub)
		),
		bar
	);
