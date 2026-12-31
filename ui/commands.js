// The music slash commands (manifest "commands", run by this plugin's frame in the open
// chat). They give the page's player commands, like the buttons do. A command's result
// goes to {{pipe}}; the note is what the chat shows.
import { fieldName, fields, label, time } from './track.js';

const S = window.sanctum;
const MAX_SKIP = 50;
/** The longest note Sanctum shows; {{pipe}} gets all of it. */
const MAX_NOTE = 200;

const state = () => S.music.state();
/** After a command that plays something: what went wrong with it is the answer. */
const played = (st) => {
	if (st.error) throw new Error(st.error);
	return st;
};
const now = async () => (await state()).current;
const yes = (v) => ['on', 'yes', 'true', '1'].includes(String(v ?? '').toLowerCase());
const playing = (s) => (s ? `Playing ${label(s)}` : 'Nothing to play');

/** "1:23", "83", "+10" or "-10" as seconds from the start of the track. */
function seconds(text, at) {
	const t = text.trim();
	const m = /^([+-])?(?:(\d{1,3}):)?(\d{1,5})(?:\.\d+)?$/.exec(t);
	if (!m) throw new Error('Give a time like 1:23, or +10 / -10 seconds');
	const s = Number(m[2] || 0) * 60 + Number(m[3]);
	return m[1] === '+' ? at + s : m[1] === '-' ? Math.max(0, at - s) : s;
}

/** What /play and /queue find: tracks from a search, an album, artist, playlist or genre. */
async function find({ named, text }) {
	const q = text.trim();
	const pick = (list, key, name) => {
		const n = name.toLowerCase();
		return (
			list.find((x) => x[key].toLowerCase() === n) ||
			list.find((x) => x[key].toLowerCase().includes(n))
		);
	};
	if (named.album) {
		const r = await S.music.search(named.album, { size: 20 });
		const al = pick(r.albums, 'name', named.album);
		if (!al) throw new Error(`No album called "${named.album}"`);
		return { songs: (await S.music.album(al.id)).tracks, what: al.name };
	}
	if (named.artist) {
		const r = await S.music.search(named.artist, { size: 20 });
		const ar = pick(r.artists, 'name', named.artist);
		if (!ar) throw new Error(`No artist called "${named.artist}"`);
		let songs = await S.music.topSongs(ar.name, 50);
		if (!songs.length) {
			// No top tracks (no last.fm on the server): every album, in order.
			const albums = (await S.music.artist(ar.id)).albumList.slice(0, 20);
			for (const a of albums) songs = songs.concat((await S.music.album(a.id)).tracks);
		}
		return { songs, what: ar.name };
	}
	if (named.playlist) {
		const pl = pick(await S.music.playlists(), 'name', named.playlist);
		if (!pl) throw new Error(`No playlist called "${named.playlist}"`);
		return { songs: (await S.music.playlist(pl.id)).tracks, what: pl.name };
	}
	if (named.genre)
		return { songs: await S.music.random({ size: 100, genre: named.genre }), mix: true };
	if (q.toLowerCase() === 'random')
		return { songs: await S.music.random({ size: 100 }), mix: true };
	if (!q) return null;
	const r = await S.music.search(q, { size: 10 });
	if (r.songs.length) return { songs: r.songs.slice(0, 1) };
	if (r.albums.length)
		return { songs: (await S.music.album(r.albums[0].id)).tracks, what: r.albums[0].name };
	if (r.artists.length) {
		const songs = await S.music.topSongs(r.artists[0].name, 50);
		if (songs.length) return { songs, what: r.artists[0].name };
	}
	throw new Error(`Nothing in your library matches "${q}"`);
}

const COMMANDS = {
	async skip({ text }) {
		const n = text.trim() ? Number(text) : 1;
		if (!Number.isInteger(n) || n < 1 || n > MAX_SKIP)
			throw new Error(`Skip 1 to ${MAX_SKIP} tracks`);
		let st = await state();
		if (st.index < 0) throw new Error('The queue is empty');
		if (st.repeat !== 'all' && st.index + n >= st.length)
			throw new Error(
				n === 1 ? 'That was the last track in the queue' : 'The queue isn’t that long'
			);
		const to = (st.index + n) % st.length;
		st = played(await S.music.control('jump', to));
		return { result: label(st.current), note: playing(st.current) };
	},
	async prev() {
		const st = await state();
		if (st.index <= 0) {
			await S.music.control('seek', 0);
			return { result: label(st.current), note: 'Back to the start of the track' };
		}
		const next = played(await S.music.control('jump', st.index - 1));
		return { result: label(next.current), note: playing(next.current) };
	},
	async pause() {
		const st = await S.music.control('pause');
		return { result: label(st.current), note: 'Paused' };
	},
	async play(cmd) {
		const found = await find(cmd);
		if (!found) {
			const st = played(await S.music.control('play'));
			return { result: label(st.current), note: playing(st.current) };
		}
		if (!found.songs.length) throw new Error('No tracks there');
		const shuffle = found.mix || yes(cmd.named.shuffle);
		const st = played(await S.music.play(found.songs, 0, { shuffle }));
		return {
			result: label(st.current),
			note: found.what ? `Playing ${found.what}` : playing(st.current)
		};
	},
	async queue(cmd) {
		const found = await find(cmd);
		if (!found) {
			// The next tracks, one per line.
			const st = await S.music.state(true);
			const rest = (st.queue || []).slice(st.index + 1, st.index + 11);
			return {
				result: rest.map(label).join('\n'),
				note: rest.length
					? `Next: ${rest.slice(0, 3).map(label).join(', ')}${rest.length > 3 ? '…' : ''}`
					: 'Nothing comes next'
			};
		}
		if (!found.songs.length) throw new Error('No tracks there');
		const next = yes(cmd.named.next);
		await S.music.enqueue(found.songs, next);
		const what = found.what || label(found.songs[0]);
		return { result: what, note: next ? `${what} plays next` : `Added ${what} to the queue` };
	},
	async track({ text }) {
		const st = await state();
		const cur = st.current;
		if (!cur) return { result: '', note: 'Nothing is playing' };
		if (!text.trim()) return { result: label(cur), note: label(cur) };
		const at = time(st.position);
		const f = {
			...fields(await S.music.song(cur.id)),
			state: st.playing ? 'playing' : 'paused',
			position: at,
			elapsed: at,
			remaining: cur.duration ? time(cur.duration - st.position) : ''
		};
		const key = fieldName(text);
		if (!(key in f)) throw new Error(`Tracks have no "${text.trim()}"`);
		const v = f[key] || '';
		const line = v.replace(/\n+/g, ' / ');
		const short = line.length > MAX_NOTE ? `${line.slice(0, MAX_NOTE - 1)}…` : line;
		return { result: v, note: short || `This track has no ${text.trim()}` };
	},
	async shuffle() {
		const st = await state();
		if (st.length - st.index < 3) throw new Error('Not enough tracks come next to shuffle');
		await S.music.control('shuffle');
		return { result: '', note: 'Shuffled what comes next' };
	},
	async repeat({ text }) {
		const t = text.trim().toLowerCase();
		const order = ['off', 'all', 'one'];
		if (t && !order.includes(t)) throw new Error('Repeat off, all or one');
		const st = await state();
		const to = t || order[(order.indexOf(st.repeat) + 1) % 3];
		await S.music.control('repeat', to);
		return {
			result: to,
			note:
				to === 'off' ? 'Repeat off' : to === 'all' ? 'Repeating the queue' : 'Repeating this track'
		};
	},
	async volume({ text }) {
		const st = await state();
		const t = text.trim().replace(/%$/, '');
		const cur = Math.round(st.volume * 100);
		if (!t) return { result: String(cur), note: `Volume ${cur}%` };
		const m = /^([+-])?(\d{1,3})$/.exec(t);
		if (!m) throw new Error('Volume is 0 to 100, or +10 / -10');
		const n = Number(m[2]);
		const v = Math.min(100, Math.max(0, m[1] === '+' ? cur + n : m[1] === '-' ? cur - n : n));
		await S.music.control('volume', v / 100);
		return { result: String(v), note: `Volume ${v}%` };
	},
	async mute() {
		const st = await S.music.control('mute');
		return { result: st.muted ? 'on' : 'off', note: st.muted ? 'Muted' : 'Sound on' };
	},
	async star() {
		const cur = await now();
		if (!cur) throw new Error('Nothing is playing');
		const r = await S.music.star(cur.id, !cur.starred);
		return {
			result: r.starred ? 'on' : 'off',
			note: r.starred ? `Starred ${label(cur)}` : 'Unstarred'
		};
	},
	async seek({ text }) {
		const st = await state();
		if (!st.current) throw new Error('Nothing is playing');
		const to = seconds(text, st.position);
		await S.music.control('seek', to);
		return { result: time(to), note: `At ${time(to)}` };
	}
};

/** How many commands are running: the answer says what goes wrong with them. */
export const running = { now: 0 };

/** Answer the music commands in this chat. */
export function serveCommands() {
	S.commands
		.serve(async (cmd) => {
			const run = COMMANDS[cmd.name];
			if (!run) throw new Error(`Unknown command /${cmd.name}`);
			running.now++;
			try {
				return await run(cmd);
			} finally {
				running.now--;
			}
		})
		.catch(() => {});
}
