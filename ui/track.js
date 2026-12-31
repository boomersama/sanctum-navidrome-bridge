// A track's fields by name, for /track: the same names as the {{nowPlaying::…}} macros
// (keep in step with fields() in ../server.js; test/plugin.test.mjs compares them). It imports
// nothing, so the tests can load it outside a browser.

/** Seconds as 3:05 or 1:02:03. */
export function time(seconds) {
	const all = Math.max(0, Math.floor(Number(seconds) || 0));
	const [hours, minutes] = [Math.floor(all / 3600), Math.floor(all / 60) % 60];
	const two = (n) => String(n).padStart(2, '0');
	return hours ? `${hours}:${two(minutes)}:${two(all % 60)}` : `${minutes}:${two(all % 60)}`;
}

const list = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string').join(', ') : '');
const whole = (n) => (Number.isFinite(n) && n > 0 ? String(Math.round(n)) : '');

/** "Title" by Artist */
export const label = (s) => (s ? (s.artist ? `"${s.title}" by ${s.artist}` : `"${s.title}"`) : '');

/** A field name as the macros read it: album_artist, Album Artist and albumArtist match. */
export const fieldName = (s) =>
	s
		.trim()
		.toLowerCase()
		.replace(/[\s_-]+/g, '');

export function fields(s) {
	const artists = list(s.artists) || s.artist;
	return {
		title: s.title,
		artist: s.artist || artists,
		artists,
		album: s.album,
		albumartist: s.albumArtist,
		albumartists: list(s.albumArtists) || s.albumArtist,
		genre: list(s.genres),
		genres: list(s.genres),
		mood: list(s.moods),
		moods: list(s.moods),
		bpm: whole(s.bpm),
		length: s.duration ? time(s.duration) : '',
		duration: s.duration ? time(s.duration) : '',
		seconds: whole(s.duration),
		year: s.year ? String(s.year) : (s.releaseDate || '').slice(0, 4),
		releasedate: s.releaseDate,
		date: s.releaseDate,
		originaldate: s.originalDate,
		composer: s.composer,
		track: whole(s.track),
		disc: whole(s.disc),
		plays: whole(s.playCount),
		rating: whole(s.rating),
		starred: s.starred ? 'yes' : 'no',
		lyrics: s.lyrics || ''
	};
}
