// Tests that need nothing but Node (22.7 or newer): node --test
// They load the plugin's server half and its commands with a stand-in for Sanctum.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import vm from 'node:vm';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const manifest = JSON.parse(read('manifest.json'));

const track = {
	id: 'tr-2',
	title: 'Slow Rooms',
	artist: 'Velvet Lanterns feat. Guest Singer',
	artists: ['Velvet Lanterns', 'Guest Singer'],
	album: 'Lanterns at Dusk',
	albumArtist: 'Velvet Lanterns',
	albumArtists: ['Velvet Lanterns'],
	genres: ['Ambient'],
	moods: ['calm', 'warm'],
	bpm: 100,
	duration: 225,
	year: 2014,
	releaseDate: '2014-03-07',
	originalDate: '2013-11',
	composer: 'A. Composer',
	track: 2,
	disc: 1,
	playCount: 7,
	rating: 4,
	starred: true,
	lyrics: 'Slow rooms, slow light\n\nLeave the door ajar'
};
const before = { id: 'tr-1', title: 'Ember', artist: 'Velvet Lanterns' };
const after = { id: 'tr-3', title: 'Paper Moon' };

/** What the prompt.inject hook in server.js answers when Sanctum says `music` plays. */
function macros(music) {
	const hooks = {};
	const sanctum = { on: (name, fn) => (hooks[name] = fn), storage: {}, log() {} };
	vm.runInNewContext(read('server.js'), { sanctum });
	assert.deepEqual(Object.keys(hooks), manifest.hooks);
	const answer = JSON.parse(JSON.stringify(hooks['prompt.inject']({ chatId: 'c1', music })));
	assert.deepEqual(answer.injections, []);
	return answer.macros;
}

describe('manifest', () => {
	it('asks for music, macros and its menu page, and nothing else', () => {
		assert.equal(manifest.id, 'navidrome');
		assert.deepEqual(manifest.permissions, ['net.navidrome', 'prompt.inject', 'nav.page']);
		assert.deepEqual(manifest.ui.slots, ['chat.toolbar', 'chat.panel']);
	});

	it('keeps to the lengths Sanctum accepts', () => {
		assert.ok(manifest.description.length <= 300);
		for (const { name, help } of [...manifest.macros, ...manifest.commands])
			assert.ok(help.length <= 300, name);
	});
});

describe('macros', () => {
	const playing = { state: 'playing', position: 80, current: track, previous: before, next: after };

	it('print the tracks, their fields and one line for the prompt', () => {
		const m = macros(playing);
		assert.equal(m.nowPlaying, '"Slow Rooms" by Velvet Lanterns feat. Guest Singer');
		assert.equal(m['nowPlaying::albumartist'], 'Velvet Lanterns');
		assert.equal(m['nowPlaying::length'], '3:45');
		assert.equal(m['nowPlaying::position'], '1:20');
		assert.equal(m['nowPlaying::remaining'], '2:25');
		assert.equal(m.prevTrack, '"Ember" by Velvet Lanterns');
		assert.equal(m.nextTrack, '"Paper Moon"');
		assert.equal(m['nextTrack::title'], 'Paper Moon');
		assert.equal(m.musicState, 'playing');
		assert.equal(m.lyrics, track.lyrics);
		assert.equal(m['nextTrack::lyrics'], '');
		assert.doesNotMatch(m.trackInfo, /ajar/);
		assert.equal(
			m.trackInfo,
			'"Slow Rooms" by Velvet Lanterns feat. Guest Singer, from Lanterns at Dusk (2014). ' +
				'Genre: Ambient. Mood: calm, warm. 100 BPM. 1:20 of 3:45.'
		);
		assert.match(macros({ ...playing, state: 'paused' }).trackInfo, /^Paused: "Slow Rooms"/);
	});

	it('are the ones the manifest lists, each with a value', () => {
		const names = manifest.macros.map((x) => x.name).sort();
		const filled = new Set(Object.keys(macros(playing)).map((k) => k.split('::')[0]));
		assert.deepEqual([...filled].sort(), names);
	});

	it('are empty when nothing plays, so none prints as its own name', () => {
		const full = macros(playing);
		const none = macros({
			state: 'stopped',
			position: 0,
			current: null,
			previous: null,
			next: null
		});
		assert.deepEqual(Object.keys(none).sort(), Object.keys(full).sort());
		for (const [k, v] of Object.entries(none))
			assert.equal(v, /^(musicState|nowPlaying::state)$/.test(k) ? 'stopped' : '', k);
	});

	it('cover every field the help names', () => {
		const m = macros(playing);
		const { help } = manifest.macros.find((x) => x.name === 'nowPlaying');
		const listed = help.split('one field: ')[1].replace(/\.$/, '').split(', ');
		assert.ok(listed.length > 15);
		for (const f of listed) assert.ok(`nowPlaying::${f.replaceAll('_', '')}` in m, f);
	});

	it('print long lyrics whole, and stay below what Sanctum accepts', () => {
		const long = (text) => macros({ ...playing, current: { ...track, lyrics: text } }).lyrics;
		assert.equal(long('la '.repeat(3000)).length, 9000);
		assert.ok(long('{'.repeat(50000)).length <= 20000);
		// Without them (an older Sanctum), it's empty.
		assert.equal(long(undefined), '');
	});

	it('never let a tag run as a macro', () => {
		const m = macros({ ...playing, current: { ...track, title: '{{char}} & {x}' } });
		assert.equal(m['nowPlaying::title'], '\\{\\{char\\}\\} & \\{x\\}');
		for (const v of Object.values(m)) assert.doesNotMatch(v, /(^|[^\\])[{}]/);
	});
});

describe('slash commands', async () => {
	/** The player and library as Sanctum gives them to the plugin's frame. */
	const state = {
		index: 1,
		length: 3,
		repeat: 'off',
		position: 80,
		playing: true,
		volume: 0.5,
		current: track
	};
	const calls = [];
	let run;
	globalThis.window = {
		sanctum: {
			commands: { serve: async (fn) => void (run = fn) },
			music: {
				state: async () => state,
				song: async () => track,
				control: async (...a) => (calls.push(a), state)
			}
		}
	};
	const { serveCommands } = await import('../ui/commands.js');
	const { fields } = await import('../ui/track.js');
	serveCommands();
	const type = (name, text = '', named = {}) => run({ name, text, named });

	it('are all answered', async () => {
		for (const { name, run: where } of manifest.commands) {
			assert.equal(where, 'frame');
			await type(name).catch((e) => assert.doesNotMatch(e.message, /Unknown command/, name));
		}
		await assert.rejects(type('song'), /Unknown command/);
	});

	it('/track gives the track or one field of it', async () => {
		assert.equal(
			(await type('track')).result,
			'"Slow Rooms" by Velvet Lanterns feat. Guest Singer'
		);
		assert.equal((await type('track', 'Album Artist')).result, 'Velvet Lanterns');
		assert.equal((await type('track', 'position')).result, '1:20');
		assert.equal((await type('track', 'remaining')).result, '2:25');
		assert.equal((await type('track', 'state')).result, 'playing');
		const lyrics = await type('track', 'lyrics');
		assert.equal(lyrics.result, track.lyrics);
		assert.equal(lyrics.note, 'Slow rooms, slow light / Leave the door ajar');
		await assert.rejects(type('track', 'nope'), /Tracks have no "nope"/);
	});

	it('/seek and /skip check what you type', async () => {
		calls.length = 0;
		await type('seek', '1:23');
		await type('seek', '-10');
		await type('skip');
		assert.deepEqual(calls, [
			['seek', 83],
			['seek', 70],
			['jump', 2]
		]);
		await assert.rejects(type('skip', '0'), /Skip 1 to 50 tracks/);
		await assert.rejects(type('seek', 'soon'), /Give a time/);
	});

	it('say what went wrong when a track can’t play', async () => {
		state.error = 'Couldn’t play "Slow Rooms"';
		for (const name of ['play', 'skip', 'prev']) await assert.rejects(type(name), /Couldn’t play/);
		delete state.error;
		assert.match((await type('play')).note, /^Playing /);
	});

	it('/track reads the same fields as the macros', () => {
		const m = macros({ state: 'playing', position: 80, current: track });
		const own = ['state', 'position', 'elapsed', 'remaining'];
		const fromServer = Object.entries(m)
			.filter(([k]) => k.startsWith('nowPlaying::') && !own.includes(k.slice(12)))
			.map(([k, v]) => [k.slice(12), v]);
		assert.deepEqual(fields(track), Object.fromEntries(fromServer));
	});
});

describe('the manifest', () => {
	it('keeps the id and menu title that installs already know', () => {
		assert.equal(manifest.name, 'Navidrome');
		assert.equal(manifest.id, 'navidrome'); // changing it would orphan every install
		assert.equal(manifest.ui.nav.label, 'Navidrome');
	});
});
