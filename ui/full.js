// The player in the whole window, under Sanctum's top bar: the cover, big, and the lyrics next
// to it, or on phones in its place.
import { $, fill, menu } from '/ext-ui.js';
import { showBackdrop } from './backdrop.js';
import { showBigCover } from './covers.js';
import { lyricsOf, runLyrics, showLyrics } from './lyrics.js';
import { icon, player } from './music.js';
import { songLinks } from './parts.js';
import { cover, narrow } from './view.js';

const S = window.sanctum;
const el = $('full');

let open = false;
/** A chat's panel opened it, and closing it leads back there. */
let fromChat = S.focus === 'player';
/** The lyrics on the screen, which track they're of, and the track they were asked for. */
let words = null;
let wordsOf = null;
let asked = null;

/** Whether you want to see lyrics: next to the cover, and on phones in its place. */
let wanted = { beside: true, instead: false };
const way = () => (narrow() ? 'instead' : 'beside');
const showsWords = () => !!words && wanted[way()];

function layout() {
	const on = showsWords();
	el.classList.toggle('with-words', on);
	const b = $('full-words');
	b.hidden = !words;
	b.title = on ? 'Hide the lyrics' : 'Show the lyrics';
	b.setAttribute('aria-label', 'Lyrics');
	b.setAttribute('aria-pressed', String(on));
	runLyrics(open && on);
}

/** Their place is kept for the next track's: most albums have them for every track or none. */
const PATIENCE_MS = 800;
async function getWords(id) {
	if (asked === id) return;
	asked = id;
	const show = (found) => {
		if (asked !== id) return;
		words = found;
		showLyrics(found);
		layout();
	};
	if (words) showLyrics(null);
	const late = setTimeout(show, PATIENCE_MS, null);
	const found = await lyricsOf(id);
	clearTimeout(late);
	if (asked === id) wordsOf = id;
	show(found);
}

/** The player said something. */
export function renderFull() {
	const song = player.now?.current;
	if (!open) return;
	// Nothing left to play. Before the player's first word, nobody knows.
	if (!song) return void (player.now && closeFull());
	void showBigCover($('full-cover'), song.cover);
	void showBackdrop($('full-back'), song.cover);
	if (wordsOf !== song.id) void getWords(song.id);
	else runLyrics(!el.hidden && showsWords());
}

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
/** Sanctum takes its bar away, or puts it back, and the page gets taller or shorter with it. */
const resized = () =>
	narrow()
		? null
		: Promise.race([
				new Promise((done) => addEventListener('resize', done, { once: true })),
				wait(150)
			]);

export async function openFull() {
	if (open) return;
	open = true;
	const song = player.now?.current;
	cover('Now playing');
	renderFull();
	// The lyrics are mostly there at once, and then nothing has to move over for them.
	await Promise.all([resized(), song && Promise.race([lyricsOf(song.id), wait(250)])]);
	if (!open) return;
	el.hidden = false;
	$('app').inert = true;
	layout();
	// Right after it's loaded, the page around it may keep the keyboard.
	if (navigator.userActivation?.hasBeenActive ?? true) el.focus({ preventScroll: true });
}

/** false: it wasn't open. `then` opens another page in its place. */
export function closeFull(then) {
	if (!open) return false;
	open = fromChat = false;
	runLyrics(false);
	then?.();
	cover('');
	void hide(!then);
	return true;
}
async function hide(back) {
	await resized();
	if (open) return;
	el.hidden = true;
	$('app').inert = false;
	if (back) $('np-open').focus({ preventScroll: true });
}

export function startFull(openQueue) {
	fill($('full-close'), icon('x', 22));
	fill($('full-more'), icon('more', 24));
	fill($('full-words'), icon('lyrics', 24));
	$('full-close').onclick = () => closeFull();
	$('full-more').onclick = (e) => {
		const song = player.now?.current;
		if (!song) return;
		const links = songLinks(song).map((l) => l && { ...l, run: () => closeFull(l.run) });
		menu(e, song.title, [
			...links,
			// Back in the chat its panel shows it. Phones have no panel open there.
			!(fromChat && narrow()) && { label: 'Show the queue', run: () => closeFull(openQueue) }
		]);
	};
	$('full-words').onclick = () => {
		wanted = { ...wanted, [way()]: !wanted[way()] };
		S.storage.set('lyrics', wanted).catch(() => {});
		layout();
	};
	addEventListener('keydown', (e) => {
		if (e.key === 'Escape' && !e.defaultPrevented && closeFull()) e.preventDefault();
	});
	// A phone turned on its side.
	new MutationObserver(() => open && layout()).observe(document.documentElement, {
		attributes: true,
		attributeFilter: ['data-narrow']
	});
	S.storage.get('lyrics').then(
		(kept) => {
			for (const k of Object.keys(wanted)) if (typeof kept?.[k] === 'boolean') wanted[k] = kept[k];
			if (open) layout();
		},
		() => {}
	);
}
