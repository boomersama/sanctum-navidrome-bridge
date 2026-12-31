// Navidrome: the server half. Fills the music macros before every reply, from what
// Sanctum says is playing (c.music, with the "net.navidrome" permission): track details that
// Sanctum's server looked up in Navidrome itself.
//
//   {{nowPlaying}}  {{nowPlaying::title}}  {{nowPlaying::album_artist}} …   the current track
//   {{prevTrack}} {{prevTrack::…}}  {{nextTrack}} {{nextTrack::…}}
//   {{trackInfo}}    one line for the prompt ('' when nothing plays)
//   {{musicState}}   playing, paused or stopped
//   {{lyrics}}       the current track's, line by line, as {{nowPlaying::lyrics}}
//
// Keep the fields in step with fields() in ui/track.js (the /track command).

const MAX = 300;
/** Sanctum takes 20,000 characters for a macro, and a brace becomes two. */
const MAX_LYRICS = 10000;

/** Braces in a tag would read as macros: \{ prints a plain brace. */
const plain = (v, max = MAX) =>
	String(v ?? '')
		.slice(0, max)
		.replace(/[{}]/g, (c) => '\\' + c);

function time(seconds) {
	const all = Math.max(0, Math.floor(Number(seconds) || 0));
	const h = Math.floor(all / 3600);
	const m = Math.floor(all / 60) % 60;
	const two = (n) => String(n).padStart(2, '0');
	return h ? `${h}:${two(m)}:${two(all % 60)}` : `${m}:${two(all % 60)}`;
}

const list = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string').join(', ') : '');
const whole = (n) => (Number.isFinite(n) && n > 0 ? String(Math.round(n)) : '');

/** "Title" by Artist */
const label = (s) => (s ? (s.artist ? `"${s.title}" by ${s.artist}` : `"${s.title}"`) : '');

/** Every field of a track, by the name after :: (no _ - or spaces, lowercase). All of
 * them are there without a track too (empty), so {{nowPlaying::title}} never prints as itself. */
function fields(track) {
	const s = track || {};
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
		starred: track ? (s.starred ? 'yes' : 'no') : '',
		lyrics: s.lyrics || ''
	};
}

/** One line about the track that's playing, for the prompt. */
function trackInfo(m) {
	const s = m.current;
	if (!s || m.state === 'stopped') return '';
	const f = fields(s);
	const parts = [label(s)];
	if (f.album) parts[0] += `, from ${f.album}${f.year ? ` (${f.year})` : ''}`;
	else if (f.year) parts[0] += ` (${f.year})`;
	if (f.genre) parts.push(`Genre: ${f.genre}`);
	if (f.mood) parts.push(`Mood: ${f.mood}`);
	if (f.bpm) parts.push(`${f.bpm} BPM`);
	if (f.length) parts.push(`${time(m.position)} of ${f.length}`);
	return (m.state === 'paused' ? 'Paused: ' : '') + parts.join('. ') + '.';
}

function fill(out, name, track, extra) {
	out[name] = plain(label(track));
	const f = { ...fields(track), ...extra };
	for (const k of Object.keys(f))
		out[`${name}::${k}`] = plain(f[k], k === 'lyrics' ? MAX_LYRICS : MAX);
}

sanctum.on('prompt.inject', (c) => {
	const m = c.music || { state: 'stopped', position: 0, current: null };
	const macros = { musicState: m.state, trackInfo: plain(trackInfo(m)) };
	const cur = m.current;
	const left = cur && cur.duration ? Math.max(0, cur.duration - m.position) : 0;
	fill(macros, 'nowPlaying', cur, {
		state: m.state,
		position: cur ? time(m.position) : '',
		elapsed: cur ? time(m.position) : '',
		remaining: cur && cur.duration ? time(left) : ''
	});
	macros.lyrics = macros['nowPlaying::lyrics'];
	fill(macros, 'prevTrack', m.previous);
	fill(macros, 'nextTrack', m.next);
	return { injections: [], macros };
});
