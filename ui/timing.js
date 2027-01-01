// When each line of the lyrics is sung, and where the track is right now. It imports nothing,
// so the tests can load it outside a browser.

/** A pause at least this long (seconds) shows its dots. */
const LONG = 4;
/** Lines light up a little before they're sung: the eye needs that long. */
const SOONER = 0.1;

/**
 * What the lyrics show, from sanctum.music.lyrics(id): { kind: 'line', at, text, words },
 * { kind: 'gap', at, end } for a long pause with no singing, and { kind: 'space' } between verses.
 */
export function items({ timed, lines }) {
	const out = [];
	const gap = (at, end) => end - at >= LONG && out.push({ kind: 'gap', at, end });
	if (timed) gap(0, lines.find((l) => l.at !== null)?.at ?? 0);
	for (const [i, line] of lines.entries()) {
		const next = lines.slice(i + 1).find((l) => l.at !== null)?.at ?? null;
		if (!line.text) {
			// After the last line there's nothing to wait for.
			if (next === null && timed) out.push({ kind: 'space', at: line.at });
			else if (line.at === null || !gap(line.at, next)) out.push({ kind: 'space', at: line.at });
			continue;
		}
		out.push({ kind: 'line', ...line });
		const end = line.end ?? line.words?.at(-1).end;
		if (end !== undefined && next !== null && lines[i + 1]?.text) gap(end, next);
	}
	return out;
}

/**
 * The items that are on at `t`: [first, last]. Lines with the same time, like a line and its
 * translation, are on together. null before the first one.
 */
export function onAt(list, t) {
	let last = -1;
	for (const [i, { at }] of list.entries()) {
		if (at === null) continue;
		if (at > t + SOONER) break;
		last = i;
	}
	if (last < 0) return null;
	let first = last;
	while (first > 0 && list[first - 1].at === list[last].at) first--;
	return [first, last];
}

/** How much of a word, or of a pause, is over: 0 to 1. It lasts until `end`, or else `next`. */
export function done({ at, end }, t, next) {
	const until = end ?? next ?? at + 0.4;
	return Math.min(1, Math.max(0, (t + SOONER / 2 - at) / Math.max(0.05, until - at)));
}

/**
 * Where the track is, between the player's own reports (about one a second): it runs on from
 * the last one. `now()` is a clock in seconds.
 */
export function trackClock(now = () => performance.now() / 1000) {
	let [from, since, runs, most, id] = [0, 0, false, 0, null];
	const at = () => from + (runs ? Math.min(now() - since, most) : 0);
	return {
		at,
		/** What the player said: sanctum.music.state(), or a "music" event. */
		hear({ current, position, playing, loading, output }) {
			const other = current?.id !== id;
			id = current?.id;
			const server = output === 'server';
			const [was, going] = [at(), playing && !loading];
			const off = position - was;
			// Navidrome's speakers only tell whole seconds.
			const near = server ? off > -1.3 && off < 0.3 : Math.abs(off) < 0.25;
			if (other || !runs || !going || !near) from = position;
			// A little early or late: no jump, it closes up.
			else from = server ? was : was + off / 4;
			since = now();
			runs = going;
			// Without news for long, it has stopped somewhere.
			most = server ? 5 : 2.5;
		},
		/** You moved it there. */
		jump(t) {
			from = t;
			since = now();
		}
	};
}
