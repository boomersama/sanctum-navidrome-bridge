// What every part of the music plugin uses: the player's state, its commands and icons.
import { errorText, icon as pathIcon } from '/ext-ui.js';
import { trackClock } from './timing.js';
export { time } from './track.js';

const S = window.sanctum;

/** The player as Sanctum last said (sanctum.music.state); .now is null before that. */
export const player = { now: null };
/** Where the track is right now, between what Sanctum says. */
export const clock = trackClock();

/** Keep up with the player: `onchange` runs now and after every change. */
export async function followPlayer(onchange) {
	const update = (state) => {
		player.now = state;
		clock.hear(state);
		onchange();
	};
	S.on('music', update);
	update(await S.music.state());
}

export const notify = (text) => S.ui.notify(text).catch(() => {});
export const fail = (e) => S.ui.notify(errorText(e), true).catch(() => {});

/** A command for the player: control('toggle'), control('volume', 0.5)… */
export const control = (action, value) => S.music.control(action, value).catch(fail);
export const play = (songs, from = 0, opts = undefined) =>
	S.music.play(songs, from, opts).catch(fail);
export const playNext = (songs) =>
	S.music.enqueue(songs, true).then(() => notify('Plays next'), fail);
export const enqueue = (songs, done) => S.music.enqueue(songs).then(() => notify(done), fail);
/** A random mix from the whole library, or one genre of it. */
export const playRandom = (genre) =>
	S.music
		.random({ size: 100, ...(genre && { genre }) })
		.then((songs) => S.music.play(songs, 0))
		.catch(fail);

const PATHS = {
	play: 'M7 4.5v15l12-7.5z',
	pause: 'M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z',
	stop: 'M6 6h12v12H6z',
	next: 'M5 5v14l10-7zM17 5h2.5v14H17z',
	prev: 'M19 5v14L9 12zM4.5 5H7v14H4.5z',
	shuffle:
		'M3 7h3.5c3 0 4 2 5.5 5s2.5 5 5.5 5H21M17.5 14l3.5 3-3.5 3M3 17h3.5c1.4 0 2.3-.5 3-1.3M14.5 8.3c.7-.8 1.6-1.3 3-1.3H21M17.5 4l3.5 3-3.5 3',
	repeat: 'M4 11V9a3 3 0 0 1 3-3h12M16 3l3 3-3 3M20 13v2a3 3 0 0 1-3 3H5M8 21l-3-3 3-3',
	note: 'M9 18.5a2.5 2.5 0 1 1-2.5-2.5H9V5l11-2v13.5a2.5 2.5 0 1 1-2.5-2.5H20',
	star: 'M12 3.5l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3.1-5.4 3.1 1.2-6L3.3 9.8l6.1-.7z',
	speaker: 'M4 9v6h4l5 4V5L8 9H4zM16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11',
	muted: 'M4 9v6h4l5 4V5L8 9H4zM16.5 9.5l5 5M21.5 9.5l-5 5',
	back: 'M15 5l-7 7 7 7',
	plus: 'M12 5v14M5 12h14',
	up: 'M12 19V5M6 11l6-6 6 6',
	down: 'M12 5v14M6 13l6 6 6-6',
	x: 'M6 6l12 12M18 6L6 18',
	playNext: 'M4 6h10M4 12h10M4 18h6M17 14v8M13 18h8',
	more: 'M5 12h.01M12 12h.01M19 12h.01',
	open: 'M13.5 4.5h6v6M10.5 19.5h-6v-6M19.5 4.5l-7 7M4.5 19.5l7-7',
	lyrics: 'M4 4.5h16v12h-8.5L7 20.5v-4H4zM8.5 8.5h2.2v2.2l-1.2 2M13.3 8.5h2.2v2.2l-1.2 2',
	sliders: 'M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4'
};
const FILLED = ['play', 'pause', 'stop', 'next', 'prev'];
export const icon = (name, size = 18) =>
	pathIcon(PATHS[name], {
		size,
		stroke: name === 'more' ? 2.6 : 1.8,
		filled: FILLED.includes(name)
	});

/** "Artist · Album · 3:05", without the parts that aren't there. */
export const dots = (...parts) => parts.filter(Boolean).join(' · ');
