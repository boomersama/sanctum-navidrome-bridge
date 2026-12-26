// The library's tabs and the pages in them.
import { count, debounce, fill, h } from '/ext-ui.js';
import { coverBox } from './covers.js';
import { dots, time } from './music.js';
import {
	albumGrid,
	artistList,
	header,
	note,
	playBar,
	randomMix,
	rowList,
	songList,
	starButton
} from './parts.js';
import { showQueue } from './queue.js';
import {
	backButton,
	bar,
	followPages,
	goBack,
	inBar,
	load,
	openPage,
	openTab,
	put
} from './view.js';

const S = window.sanctum;

const openAlbum = ({ id, name }) => openPage(name || 'Album', () => showAlbum(id));
const openArtist = ({ id, name }) => openPage(name || 'Artist', () => showArtist(id));
const pad = (...kids) => h('div', { class: 'pad' }, kids);
const h3 = (text) => h('h3', null, text);
const bigCover = (id) => coverBox(id, 'mid', 300);
/** Tracks of different albums. */
const mixedList = (songs) => songList(songs, { covers: true, showAlbum: true });

const searchBox = (label, value, oninput) =>
	h('input', {
		type: 'search',
		class: 'search',
		placeholder: label,
		'aria-label': label,
		value,
		autocomplete: 'off',
		spellcheck: 'false',
		oninput
	});

// ------------------------------------------------------------------ search

let query = '';
function showSearch() {
	const box = h('div');
	const run = () => {
		const q = query.trim();
		void load(
			async () => q && S.music.search(q, { size: 40 }),
			(found) => {
				if (!found) return note('Type to search your library.');
				const { artists, albums, songs } = found;
				if (!artists.length && !albums.length && !songs.length) return note('Nothing found.');
				return [
					artists.length > 0 && [h3('Artists'), artistList(artists, openArtist)],
					albums.length > 0 && [h3('Albums'), albumGrid(albums, openAlbum)],
					songs.length > 0 && [h3('Tracks'), mixedList(songs)]
				];
			},
			{ box, loading: q && 'Searching…' }
		);
	};
	if (inBar) {
		put(box);
		return run();
	}
	const runSoon = debounce(run, 300);
	const input = searchBox('Tracks, albums, artists', query, () => {
		query = input.value;
		runSoon();
	});
	input.setAttribute('aria-label', 'Search your music');
	input.addEventListener('keydown', (e) => e.key === 'Enter' && runSoon.flush());
	put(h('div', { class: 'pad sticky' }, input), box);
	run();
	if (matchMedia('(hover: hover)').matches && navigator.userActivation?.isActive) input.focus();
}

// ------------------------------------------------------------------ albums

const ALBUM_LISTS = {
	newest: 'Recently added',
	recent: 'Recently played',
	frequent: 'Most played',
	random: 'Random',
	highest: 'Top rated',
	alphabeticalByName: 'A to Z',
	alphabeticalByArtist: 'By artist'
};
const ALBUMS_AT_ONCE = 60;
let albumType = 'newest';
function showAlbums() {
	let albums = [];
	const box = h('div');
	const more = h('button', { type: 'button', class: 'more', onclick: () => fetchMore() }, 'More');
	const fetchMore = async (loading = null) => {
		more.disabled = true;
		await load(
			() => S.music.albums(albumType, { size: ALBUMS_AT_ONCE, offset: albums.length }),
			(list) => {
				albums = [...albums, ...list];
				more.hidden = list.length < ALBUMS_AT_ONCE;
				return albumGrid(albums, openAlbum, 'No albums yet.');
			},
			{ box, loading }
		);
		more.disabled = false;
	};
	const restart = () => {
		albums = [];
		more.hidden = true;
		void fetchMore('Loading…');
	};
	const select = h(
		'select',
		{
			'aria-label': 'Which albums',
			value: albumType,
			onchange() {
				albumType = select.value;
				restart();
			}
		},
		Object.entries(ALBUM_LISTS).map(([value, text]) => h('option', { value }, text))
	);
	put(h('div', { class: 'pad tools' }, select), box, pad(more));
	restart();
}

const showAlbum = (id) =>
	load(
		() => S.music.album(id),
		(a) => {
			const songs = a.tracks;
			const toArtist = h(
				'button',
				{ type: 'button', class: 'link', onclick: () => openArtist({ id: a.artistId, name: a.artist }) },
				'Go to artist'
			);
			return [
				backButton(),
				header({
					title: a.name,
					sub: dots(a.artist, a.year, count(songs.length, 'track'), a.duration && time(a.duration)),
					cover: bigCover(a.cover),
					actions: [a.artistId && toArtist, starButton(a, 'album')]
				}),
				playBar(songs),
				songList(songs, {
					hideArtist: !songs.some((s) => s.artist && s.artist !== a.artist),
					// Two discs both have a track 1.
					inOrder: songs.some((s) => s.disc !== songs[0].disc)
				})
			];
		}
	);

// ------------------------------------------------------------------ artists

const ARTISTS_SHOWN = 400;
let artistFilter = '';
const showArtists = () =>
	load(S.music.artists, (artists) => {
		const box = h('div');
		const input = searchBox('Filter artists', artistFilter, () => {
			artistFilter = input.value;
			draw();
		});
		const draw = () => {
			const f = artistFilter.trim().toLowerCase();
			const hits = artists.filter((a) => a.name.toLowerCase().includes(f));
			fill(
				box,
				artistList(
					hits.slice(0, ARTISTS_SHOWN),
					openArtist,
					f ? 'No artist matches.' : 'No artists.'
				),
				hits.length > ARTISTS_SHOWN &&
					note(`${hits.length - ARTISTS_SHOWN} more: filter to find them.`)
			);
		};
		draw();
		return [!inBar && h('div', { class: 'pad sticky' }, input), box];
	});

const showArtist = (id) =>
	load(
		async () => {
			const artist = await S.music.artist(id);
			return { artist, top: await S.music.topSongs(artist.name, 10).catch(() => []) };
		},
		({ artist, top }) => [
			backButton(),
			header({
				title: artist.name,
				sub: count(artist.albumList.length, 'album'),
				cover: bigCover(artist.cover),
				actions: starButton(artist, 'artist')
			}),
			top.length > 0 && [
				h3('Top tracks'),
				songList(top, { covers: true, hideArtist: true, showAlbum: true })
			],
			h3('Albums'),
			albumGrid(artist.albumList, openAlbum)
		]
	);

// ------------------------------------------------------------------ playlists, stars, genres

const showPlaylists = () =>
	load(S.music.playlists, (list) =>
		rowList(
			list,
			(p) => ({
				name: p.name,
				meta: dots(count(p.songs, 'track'), p.duration && time(p.duration)),
				cover: coverBox(p.cover, 'tiny', 80)
			}),
			({ id, name }) => openPage(name || 'Playlist', () => showPlaylist(id)),
			'No playlists. Make them in Navidrome.'
		)
	);

const showPlaylist = (id) =>
	load(
		() => S.music.playlist(id),
		(p) => [
			backButton(),
			header({
				title: p.name,
				sub: dots(count(p.tracks.length, 'track'), p.duration && time(p.duration)),
				cover: bigCover(p.cover)
			}),
			playBar(p.tracks),
			mixedList(p.tracks)
		]
	);

const showStarred = () =>
	load(S.music.starred, ({ songs, albums, artists }) =>
		songs.length || albums.length || artists.length
			? [
					songs.length > 0 && [h3('Tracks'), playBar(songs), mixedList(songs)],
					albums.length > 0 && [h3('Albums'), albumGrid(albums, openAlbum)],
					artists.length > 0 && [h3('Artists'), artistList(artists, openArtist)]
				]
			: note('Nothing starred yet. Use the star next to a track, album or artist.')
	);

const showGenres = () =>
	load(S.music.genres, (genres) => [
		pad(randomMix('Random mix of everything')),
		rowList(
			genres.toSorted((a, b) => b.songs - a.songs),
			(g) => ({ name: g.name, meta: count(g.songs, 'track') }),
			({ name }) => openPage(name, () => showGenre(name)),
			'No genres.'
		)
	]);

const GENRE_SONGS = 300;
const showGenre = (name) =>
	load(
		() => S.music.songsByGenre(name, { size: GENRE_SONGS }),
		(songs) => [
			backButton(),
			header({
				title: name,
				sub:
					count(songs.length, 'track') +
					(songs.length >= GENRE_SONGS ? ` (first ${GENRE_SONGS})` : '')
			}),
			h('div', { class: 'playbar' }, randomMix('Random mix', name, { class: 'primary' })),
			mixedList(songs)
		]
	);

// ------------------------------------------------------------------ tabs

const TABS = {
	search: showSearch,
	albums: showAlbums,
	artists: showArtists,
	playlists: showPlaylists,
	starred: showStarred,
	genres: showGenres,
	queue: showQueue
};
const NAMES = {
	albums: 'Albums',
	artists: 'Artists',
	playlists: 'Playlists',
	starred: 'Starred',
	genres: 'Genres',
	queue: 'Queue'
};
let tab;
const tabButtons = document.querySelectorAll('.tabs button');

/** With Sanctum's bar, what's typed in its filter searches the library, from any tab. */
const searching = () => inBar && !!query.trim();
/** Sanctum's bar: the tabs and the filter, or the name of the page over them, with Back. */
function showBar(sub) {
	const filter = sub || tab === 'queue' ? null : { what: 'your music' };
	const tabs = Object.entries(NAMES).map(([id, label]) => ({ id, label }));
	bar({ tabs, tab, filter, sub: sub.slice(0, 40) });
}

function setTab(name) {
	tab = name;
	for (const b of tabButtons) {
		b.setAttribute('aria-selected', String(b.dataset.tab === name));
		b.tabIndex = b.dataset.tab === name ? 0 : -1;
	}
	openTab(searching() && name !== 'queue' ? showSearch : TABS[name]);
}
export const isQueueOpen = () => tab === 'queue';

export async function startLibrary() {
	const pick = (name) => {
		setTab(name);
		S.storage.set('tab', tab).catch(() => {});
	};
	for (const b of tabButtons) b.onclick = () => pick(b.dataset.tab);
	if (inBar) {
		document.querySelector('.tabs').hidden = true;
		followPages(showBar);
		const search = debounce(() => setTab(tab), 300);
		S.on('page', (e) => {
			if (e.tab) pick(e.tab);
			else if (e.back) goBack();
			else if (e.filter !== undefined) {
				query = e.filter;
				search();
			}
		});
	}
	const saved = await S.storage.get('tab').catch(() => null);
	const known = typeof saved === 'string' && Object.hasOwn(inBar ? NAMES : TABS, saved);
	setTab(known ? saved : 'albums');
}
