// The library's tabs and the pages in them.
import { count, debounce, fill, h } from '/ext-ui.js';
import { coverBox } from './covers.js';
import { dots, fail, playRandom, time } from './music.js';
import {
	albumGrid,
	albumTile,
	artistList,
	go,
	growing,
	header,
	list,
	listMenu,
	mixBar,
	note,
	playBar,
	row,
	songList,
	starButton
} from './parts.js';
import { closeFull } from './full.js';
import { changeOption } from './player.js';
import { matches, showQueue } from './queue.js';
import {
	backButton,
	bar,
	followPages,
	goBack,
	inBar,
	load,
	openPage,
	openTab,
	overTab,
	pressMain,
	put
} from './view.js';

const S = window.sanctum;

go.album = ({ id, name }) => openPage(name || 'Album', () => showAlbum(id));
go.artist = ({ id, name }) => openPage(name || 'Artist', () => showArtist(id));
const h3 = (text) => h('h3', null, text);
const bigCover = (id) => coverBox(id, 'mid', 300);
/** Tracks of different albums. */
const mixedList = (songs) => songList(songs, { covers: true, showAlbum: true });
const grid = (albums, empty) => (albums.length ? albumGrid(albums) : note(empty));
const artistRows = (artists, empty) => (artists.length ? artistList(artists) : note(empty));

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

// ------------------------------------------------------------------ order

/** What each tab's list can be sorted by. The first is what it starts with. */
const ORDERS = {
	albums: {
		newest: 'Recently added',
		recent: 'Recently played',
		frequent: 'Most played',
		random: 'Random',
		highest: 'Top rated',
		alphabeticalByName: 'A to Z',
		alphabeticalByArtist: 'By artist'
	},
	artists: { own: 'A to Z', albums: 'Most albums' },
	playlists: { own: 'As in Navidrome', name: 'A to Z', songs: 'Most tracks', duration: 'Longest' },
	starred: { own: 'As in Navidrome', name: 'A to Z', artist: 'By artist' },
	genres: { songs: 'Most tracks', name: 'A to Z' }
};
const byText = (a, b) => a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true });
const nameOf = (x) => x.title ?? x.name;
const SORTS = {
	name: (a, b) => byText(nameOf(a), nameOf(b)),
	artist: (a, b) => byText(a.artist ?? a.name, b.artist ?? b.name) || SORTS.name(a, b),
	albums: (a, b) => b.albums - a.albums,
	songs: (a, b) => b.songs - a.songs,
	duration: (a, b) => b.duration - a.duration
};
/** The order picked on each tab, if it isn't the first one. */
let orders = {};
const orderOf = (name) =>
	Object.hasOwn(ORDERS[name], orders[name]) ? orders[name] : Object.keys(ORDERS[name])[0];
/** Albums come sorted from Navidrome, and so does what keeps its own order. */
const sorted = (name, list) => {
	const by = SORTS[orderOf(name)];
	return by ? list.toSorted(by) : list;
};
function setOrder(name, id) {
	orders = { ...orders, [name]: id };
	S.storage.set('orders', orders).catch(() => {});
}

// ------------------------------------------------------------------ search

let query = '';
/** Navidrome searches tracks, albums and artists. Playlists and genres are found by name here. */
async function searchAll(q) {
	const named = (list) =>
		list().then(
			(all) => all.filter((x) => matches(q, x.name)),
			() => []
		);
	const [found, playlists, genres] = await Promise.all([
		S.music.search(q, { size: 40 }),
		named(S.music.playlists),
		named(S.music.genres)
	]);
	return { ...found, playlists, genres };
}
function showSearch() {
	const box = h('div');
	const run = () => {
		const q = query.trim();
		void load(
			async () => q && searchAll(q),
			(found) => {
				if (!found) return note('Type to search your library');
				const { artists, albums, songs, playlists, genres } = found;
				if (!Object.values(found).some((list) => list.length))
					return note(
						`No music matches ${q}`,
						inBar && h('button', { type: 'button', onclick: clearFilter }, 'Clear filter')
					);
				return [
					playlists.length > 0 && [h3('Playlists'), list(playlists, playlistRow)],
					genres.length > 0 && [h3('Genres'), list(genres, genreRow)],
					artists.length > 0 && [h3('Artists'), artistList(artists)],
					albums.length > 0 && [h3('Albums'), albumGrid(albums)],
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

const ALBUMS_AT_ONCE = 60;
function showAlbums() {
	const box = h('div');
	/** The albums that are there. Random ones can come twice. */
	let seen;
	let at;
	const fetch = async () => {
		const found = await S.music.albums(orderOf('albums'), { size: ALBUMS_AT_ONCE, offset: at });
		at += ALBUMS_AT_ONCE;
		const fresh = found.filter((a) => !seen.has(a.id));
		for (const a of fresh) seen.add(a.id);
		return { fresh, more: found.length === ALBUMS_AT_ONCE };
	};
	const start = () => {
		seen = new Set();
		at = 0;
		void load(
			fetch,
			({ fresh, more }) => {
				if (!fresh.length) return note('No albums yet. Add music in Navidrome.');
				const next = async () => {
					if (!more) return [];
					const page = await fetch().catch((e) => (fail(e), { fresh: [] }));
					more = page.more;
					return page.fresh.map(albumTile);
				};
				return growing(albumGrid(fresh), next, more);
			},
			{ box }
		);
	};
	const select = h(
		'select',
		{
			'aria-label': 'Which albums',
			value: orderOf('albums'),
			onchange() {
				setOrder('albums', select.value);
				start();
			}
		},
		Object.entries(ORDERS.albums).map(([value, text]) => h('option', { value }, text))
	);
	put(!inBar && h('div', { class: 'tools' }, select), box);
	start();
}

const showAlbum = (id) =>
	load(
		() => S.music.album(id),
		(a) => {
			const songs = a.tracks;
			const artist = a.artistId
				? h(
						'button',
						{
							type: 'button',
							class: 'link',
							title: 'Go to artist',
							onclick: () => go.artist({ id: a.artistId, name: a.artist })
						},
						a.artist
					)
				: a.artist;
			const facts = dots(a.year, count(songs.length, 'track'), a.duration && time(a.duration));
			return [
				backButton(),
				header({
					title: a.name,
					sub: [artist, a.artist && ' · ', facts],
					cover: bigCover(a.cover),
					bar: playBar(songs, a.name, starButton(a, 'album'))
				}),
				songList(songs, {
					hideArtist: !songs.some((s) => s.artist && s.artist !== a.artist),
					// Two discs both have a track 1.
					inOrder: songs.some((s) => s.disc !== songs[0].disc)
				})
			];
		}
	);

// ------------------------------------------------------------------ artists

let artistFilter = '';
const showArtists = () =>
	load(S.music.artists, (found) => {
		const artists = sorted('artists', found);
		if (inBar) return artistRows(artists, 'No artists yet. Add music in Navidrome.');
		const box = h('div');
		const input = searchBox('Filter artists', artistFilter, () => {
			artistFilter = input.value;
			draw();
		});
		const draw = () => {
			const f = artistFilter.trim().toLowerCase();
			const hits = artists.filter((a) => a.name.toLowerCase().includes(f));
			fill(box, artistRows(hits, f ? `No artists match ${f}` : 'No artists yet'));
		};
		draw();
		return [h('div', { class: 'tools sticky' }, input), box];
	});

const showArtist = (id) =>
	load(
		async () => {
			const artist = await S.music.artist(id);
			return { artist, top: await S.music.topSongs(artist.name, 10).catch(() => []) };
		},
		({ artist, top }) => {
			const star = starButton(artist, 'artist');
			return [
				backButton(),
				header({
					title: artist.name,
					sub: count(artist.albumList.length, 'album'),
					cover: bigCover(artist.cover),
					bar: top.length
						? playBar(top, `the top tracks of ${artist.name}`, star)
						: h('div', { class: 'playbar' }, star)
				}),
				top.length > 0 && [
					h3('Top tracks'),
					songList(top, { covers: true, hideArtist: true, showAlbum: true })
				],
				h3('Albums'),
				grid(artist.albumList, 'No albums')
			];
		}
	);

// ------------------------------------------------------------------ playlists, stars, genres

const tracksOf = async (id) => (await S.music.playlist(id)).tracks;
const playlistRow = (p) =>
	row({
		lead: coverBox(p.cover, 'tiny', 96),
		name: p.name,
		sub: dots(count(p.songs, 'track'), p.duration && time(p.duration)),
		onclick: () => openPage(p.name || 'Playlist', () => showPlaylist(p.id)),
		menu: () => listMenu(() => tracksOf(p.id))
	});
const showPlaylists = () =>
	load(S.music.playlists, (found) =>
		found.length
			? list(sorted('playlists', found), playlistRow)
			: note('No playlists yet. Make them in Navidrome.')
	);

const showPlaylist = (id) =>
	load(
		() => S.music.playlist(id),
		(p) => [
			backButton(),
			header({
				title: p.name,
				sub: dots(count(p.tracks.length, 'track'), p.duration && time(p.duration)),
				cover: bigCover(p.cover),
				bar: playBar(p.tracks, p.name)
			}),
			mixedList(p.tracks)
		]
	);

const showStarred = () =>
	load(S.music.starred, (found) => {
		const [songs, albums, artists] = [found.songs, found.albums, found.artists].map((x) =>
			sorted('starred', x)
		);
		return songs.length || albums.length || artists.length
			? [
					songs.length > 0 && [
						h3('Tracks'),
						playBar(songs, 'your starred tracks'),
						mixedList(songs)
					],
					albums.length > 0 && [h3('Albums'), albumGrid(albums)],
					artists.length > 0 && [h3('Artists'), artistList(artists)]
				]
			: note('Nothing starred yet. Star a track, an album or an artist and it shows here.');
	});

const genreRow = ({ name, songs }) =>
	row({
		name,
		end: count(songs, 'track'),
		onclick: () => openPage(name, () => showGenre(name)),
		menu: () => [{ label: 'Random mix', run: () => playRandom(name) }]
	});
const showGenres = () =>
	load(S.music.genres, (genres) =>
		genres.length
			? [mixBar('A random mix of everything'), list(sorted('genres', genres), genreRow)]
			: note('No genres yet. Navidrome reads them from your files.')
	);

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
					(songs.length >= GENRE_SONGS ? ` (first ${GENRE_SONGS})` : ''),
				bar: mixBar(`A random mix of ${name}`.slice(0, 80), name)
			}),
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
	queue: () => showQueue(inBar ? query.trim() : '', clearFilter)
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

/**
 * With Sanctum's bar, what's typed in its filter searches the library from any tab. In the queue
 * it finds what's in the queue.
 */
const searching = () => inBar && !!query.trim() && tab !== 'queue';
const filter = () => ({ what: tab === 'queue' ? 'tracks' : 'your music' });
const parts = (names) => Object.entries(names).map(([id, label]) => ({ id, label }));
/**
 * Sanctum's bar: the filter, the order of the tab's list and the tabs, or the name of the page
 * over them, with Back.
 */
function showBar(sub) {
	bar({
		tabs: parts(NAMES),
		tab,
		filter: sub ? null : filter(),
		// The queue is in the order it plays.
		sort: tab === 'queue' ? null : { options: parts(ORDERS[tab]), by: orderOf(tab) },
		sub: sub.slice(0, 40)
	});
}
/** Picking a tab or an order shows that list, not what was searched for before. */
function endSearch() {
	if (!query) return;
	query = '';
	bar({ filter: { ...filter(), words: '' } });
}
function clearFilter() {
	endSearch();
	setTab(tab);
}

function setTab(name) {
	tab = name;
	for (const b of tabButtons) {
		b.setAttribute('aria-selected', String(b.dataset.tab === name));
		b.tabIndex = b.dataset.tab === name ? 0 : -1;
	}
	openTab(searching() ? showSearch : TABS[name]);
}
/** Show a tab, and start with it the next time. */
function pick(name) {
	setTab(name);
	S.storage.set('tab', tab).catch(() => {});
}
export const openQueue = () => pick('queue');
export const isQueueOpen = () => tab === 'queue' && !overTab();

export async function startLibrary() {
	for (const b of tabButtons) b.onclick = () => pick(b.dataset.tab);
	if (inBar) {
		document.querySelector('.tabs').hidden = true;
		followPages(showBar);
		const search = debounce(() => setTab(tab), 300);
		S.on('page', (e) => {
			if (e.main) pressMain();
			else if (e.tab) {
				endSearch();
				pick(e.tab);
			} else if (e.sort) {
				endSearch();
				setOrder(tab, e.sort);
				setTab(tab);
			} else if (e.more) changeOption(e);
			else if (e.back) closeFull() || goBack();
			else if (e.filter !== undefined) {
				query = e.filter;
				search();
			}
		});
	}
	const [saved, kept] = await Promise.all(
		['tab', 'orders'].map((key) => S.storage.get(key).catch(() => null))
	);
	if (kept && typeof kept === 'object') orders = kept;
	const known = typeof saved === 'string' && Object.hasOwn(inBar ? NAMES : TABS, saved);
	setTab(known ? saved : 'albums');
}
