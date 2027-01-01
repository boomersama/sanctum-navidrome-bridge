// Album covers lean toward the mouse with a soft light where it is, like the cards in Sanctum's
// gallery. Only for a mouse, and not with "Reduce motion". style.css draws it from these variables.

/** Degrees, at the cover's edges. */
const MOST = 6;
const canHover = matchMedia('(hover: hover) and (pointer: fine)');

/** `tile` picks what the mouse has to be over, `cover` what leans in it. */
export function leanOver(root, tile, cover) {
	let at = null;
	let frame = 0;
	const rest = (next = null) => {
		if (at !== next) at?.removeAttribute('data-lean');
		at = next;
	};
	const lean = ({ clientX, clientY }) => {
		frame = 0;
		const box = at?.getBoundingClientRect();
		if (!box?.width) return;
		const part = (v) => Math.min(1, Math.max(0, v));
		const x = part((clientX - box.left) / box.width);
		const y = part((clientY - box.top) / box.height);
		const set = (name, v) => at.style.setProperty(name, v);
		set('--lean-x', `${((0.5 - y) * 2 * MOST).toFixed(2)}deg`);
		set('--lean-y', `${((x - 0.5) * 2 * MOST).toFixed(2)}deg`);
		set('--light-x', `${Math.round(x * 100)}%`);
		set('--light-y', `${Math.round(y * 100)}%`);
		at.dataset.lean = '';
	};
	root.addEventListener('pointermove', (e) => {
		const on = e.pointerType === 'mouse' && canHover.matches && !window.sanctum.lessMotion;
		rest((on && e.target.closest?.(tile)?.querySelector(cover)) || null);
		if (!at) return;
		cancelAnimationFrame(frame);
		frame = requestAnimationFrame(() => lean(e));
	});
	root.addEventListener('pointerleave', () => rest());
}
