// What's behind the full player: the cover, out of focus, and never so light that the text on
// it can't be read.
import { darken } from './colors.js';

const S = window.sanctum;
const SIZE = 48;
let shown = '';

/** Put a cover behind the player. Without one it's dark grey. */
export async function showBackdrop(canvas, id) {
	if (shown === (id ?? '')) return;
	shown = id ?? '';
	let picture = null;
	try {
		const bytes = id && (await S.music.cover(id, 96));
		picture = bytes && (await createImageBitmap(new Blob([bytes])));
	} catch {
		// None there, or none this browser can read.
	}
	if (shown !== (id ?? '')) return;
	canvas.hidden = !picture;
	if (!picture) return;
	canvas.width = canvas.height = SIZE;
	const ctx = canvas.getContext('2d', { willReadFrequently: true });
	// A cover you can see through stands on black.
	ctx.fillRect(0, 0, SIZE, SIZE);
	ctx.drawImage(picture, 0, 0, SIZE, SIZE);
	const all = ctx.getImageData(0, 0, SIZE, SIZE);
	darken(all.data);
	ctx.putImageData(all, 0, 0);
	picture.close();
}
