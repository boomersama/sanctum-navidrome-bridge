// How dark the picture behind the full player has to be for the text on it. It imports nothing,
// so the tests can load it outside a browser.

/** The player's text, in light themes too, and how much of it the quiet text has (style.css). */
const TEXT = [245, 245, 247];
const QUIET = 0.66;
/** What the quiet text needs at least, against what's behind it. */
const ENOUGH = 4.6;

const linear = (c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const back = (l) => 255 * (l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055);
const light = (r, g, b) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);

/** The contrast of the quiet text on `bg`, [r, g, b]: 1 to 21. */
export function contrast(bg) {
	const text = light(...TEXT.map((c, k) => QUIET * c + (1 - QUIET) * bg[k]));
	return (text + 0.05) / (light(...bg) + 0.05);
}

/** Darkens the pixels (RGBA, in place) that the quiet text couldn't be read on. Their hue stays. */
export function darken(pixels) {
	for (let i = 0; i < pixels.length; i += 4) {
		const was = [pixels[i], pixels[i + 1], pixels[i + 2]];
		if (contrast(was) >= ENOUGH) continue;
		const at = (share) => was.map((c) => Math.round(back(linear(c) * share)));
		let [low, high] = [0, 1];
		for (let n = 0; n < 7; n++) {
			const mid = (low + high) / 2;
			if (contrast(at(mid)) >= ENOUGH) low = mid;
			else high = mid;
		}
		at(low).forEach((c, k) => (pixels[i + k] = c));
	}
	return pixels;
}
