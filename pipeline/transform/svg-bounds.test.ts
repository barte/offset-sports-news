import { describe, expect, it } from 'vitest';
import { isSvgLogo } from './logo';
import { cropLogo, pathBounds } from './svg-bounds';

const close = (actual: number | undefined, expected: number): void =>
	expect(actual).toBeCloseTo(expected, 6);

function expectBox(d: string, [minX, minY, maxX, maxY]: [number, number, number, number]): void {
	const box = pathBounds(d);
	expect(box).not.toBeNull();
	close(box?.minX, minX);
	close(box?.minY, minY);
	close(box?.maxX, maxX);
	close(box?.maxY, maxY);
}

describe('pathBounds', () => {
	it('covers straight lines', () => expectBox('M10 20 L30 5 Z', [10, 5, 30, 20]));
	it('follows relative commands and implicit line-tos', () =>
		expectBox('m10 10 20 0 0 20 h-5 v5', [10, 10, 30, 35]));
	it('reads implicit absolute line-tos after M', () => expectBox('M0 0 10 10', [0, 0, 10, 10]));
	it('reads compact numbers', () => expectBox('M-.5.5L1e1 2', [-0.5, 0.5, 10, 2]));
	it('uses the curve extreme, not the control points, for a cubic', () =>
		expectBox('M0 0 C0 10 10 10 10 0', [0, 0, 10, 7.5]));
	it('reflects the control point for a smooth cubic', () =>
		expectBox('M0 0 C0 10 10 10 10 0 S20 -10 20 0', [0, -7.5, 20, 7.5]));
	it('handles quadratic and smooth quadratic curves', () =>
		expectBox('M0 0 Q5 10 10 0 T20 0', [0, -5, 20, 5]));
	it('handles relative curves', () => expectBox('M0 0 c0 10 10 10 10 0', [0, 0, 10, 7.5]));
	it.each([
		['sweep 1 bulges up (y is down in SVG)', 'M0 0 A10 10 0 0 1 20 0', [0, -10, 20, 0]],
		['sweep 0 bulges down', 'M0 0 A10 10 0 0 0 20 0', [0, 0, 20, 10]],
		['radii too small are scaled up', 'M0 0 A1 1 0 0 1 20 0', [0, -10, 20, 0]],
		['zero radius is a line', 'M0 0 A0 5 0 0 1 20 4', [0, 0, 20, 4]],
		['relative arc', 'M0 0 a10 10 0 0 1 20 0', [0, -10, 20, 0]],
		['large arc with packed flags', 'M10 0A10 10 0 1110 20', [10, 0, 20, 20]],
		['small quarter arc picks its centre', 'M0 0 A10 10 0 0 1 10 10', [0, 0, 10, 10]],
		['large quarter arc picks the other centre', 'M0 0 A10 10 0 1 1 10 10', [0, -10, 20, 10]],
		['rotated ellipse', 'M0 0 A20 10 90 0 1 0 40', [0, 0, 10, 40]]
	] as const)('arcs: %s', (_, d, box) => expectBox(d, [...box]));
	it('uses the current point as control for S after a non-cubic', () =>
		expectBox('M0 0 C0 10 10 10 10 0 L10 0 S20 -10 20 0', [0, -40 / 9, 20, 7.5]));
	it('uses the current point as control for T after a non-quadratic', () =>
		expectBox('M0 0 Q5 10 10 0 L10 0 T20 0', [0, 0, 20, 5]));
	it('finds the extreme of a cubic whose leading coefficient is a float residue', () => {
		// a ≈ 1.1e-12 here; a naive quadratic formula loses ~28 units of maxX.
		const box = pathBounds('M680.827 0C911.219 0 61.3 0 -1868.929999999999 0');
		expect(box?.maxX).toBeCloseTo(717.6778, 3);
	});
	it('starts a new subpath at the start point after Z', () =>
		expectBox('M5 5 L10 5 Z l0 10', [5, 5, 10, 15]));
	it.each([
		['empty', ''],
		['no initial move', 'L5 5'],
		['unknown command', 'M0 0 X5'],
		['missing numbers', 'M0 0 L5'],
		['not a number', 'M0 0 Lfoo 5'],
		['a non-finite number', 'M0 0 L1e999 5']
	])('returns null for %s', (_, d) => expect(pathBounds(d)).toBeNull());
});

const svg = (body: string, viewBox = '0 0 960 640'): string =>
	`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${body}</svg>`;

describe('cropLogo', () => {
	it('crops the viewBox to the paths with a small margin', () => {
		const out = cropLogo(svg('<path fill="#000" d="M100 100h200v100h-200z"/>'));
		// margin = 3% of the longer side (200) = 6
		expect(out).toBe(svg('<path fill="#000" d="M100 100h200v100h-200z"/>', '94 94 212 112'));
	});
	it('unions every path', () => {
		const out = cropLogo(svg('<path d="M100 100h10v10h-10z"/><path d="M300 200h10v10h-10z"/>'));
		expect(out).toContain('viewBox="93.7 93.7 222.6 122.6"');
	});
	it('rounds the viewBox outward to 0.1, so nothing is clipped', () =>
		expect(cropLogo(svg('<path d="M100.123 100.456h100.789v50z"/>'))).toContain(
			'viewBox="97 97.4 107 56.1"'
		));
	it('is idempotent', () => {
		const once = cropLogo(svg('<path d="M100 100h200v100h-200z"/>'));
		expect(cropLogo(once)).toBe(once);
	});
	it('keeps a valid logo valid', () =>
		expect(isSvgLogo(cropLogo(svg('<path d="M100 100h200v100h-200z"/>')))).toBe(true));
	it.each([
		['another drawing element', '<path d="M100 100h10v10z"/><circle cx="5" cy="5" r="5"/>'],
		['a transform', '<path transform="scale(2)" d="M100 100h10v10z"/>'],
		['a stroke', '<path stroke="#000" d="M100 100h10v10z"/>'],
		['an unreadable path', '<path d="M100 100 X"/>'],
		['no paths', ''],
		['zero-height artwork', '<path d="M0 0h1"/>'],
		[
			'a nested svg',
			'<path d="M100 100h10v10z"/><svg x="500" y="300"><path d="M0 0h10v10z"/></svg>'
		],
		['a transform with spaces', '<path transform = "scale(2)" d="M100 100h10v10z"/>'],
		['a style attribute', '<path style="transform:scale(2)" d="M100 100h10v10z"/>'],
		['a filter', '<path filter="url(#f)" d="M100 100h10v10z"/>'],
		['a clip path', '<path clip-path="url(#c)" d="M100 100h10v10z"/>'],
		['a mask', '<path mask="url(#m)" d="M100 100h10v10z"/>'],
		['a comment', '<!-- note --><path d="M100 100h10v10z"/>']
	])('leaves the logo unchanged with %s', (_, body) => expect(cropLogo(svg(body))).toBe(svg(body)));
	it('leaves the logo unchanged with preserveAspectRatio on the root', () => {
		const sliced =
			'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 640" preserveAspectRatio="xMidYMid slice"><path d="M100 100h10v10z"/></svg>';
		expect(cropLogo(sliced)).toBe(sliced);
	});
	it('leaves the logo unchanged when a comment precedes the root', () => {
		const commented = `<!-- <svg viewBox="0 0 1 1"> -->${svg('<path d="M100 100h10v10z"/>')}`;
		expect(cropLogo(commented)).toBe(commented);
	});
	it('never crops beyond the original canvas', () =>
		// artwork from x=-50 to 50 on a 0 0 960 640 canvas: the left edge stays at 0
		expect(cropLogo(svg('<path d="M-50 100h100v100h-100z"/>'))).toContain('viewBox="0 97 53 106"'));
	it('reads <path></path> as well as self-closing paths', () =>
		expect(cropLogo(svg('<path d="M100 100h200v100h-200z"></path>'))).toContain(
			'viewBox="94 94 212 112"'
		));
	it('leaves a logo without a viewBox unchanged', () => {
		const noViewBox = '<svg xmlns="http://www.w3.org/2000/svg"><path d="M100 100h10v10z"/></svg>';
		expect(cropLogo(noViewBox)).toBe(noViewBox);
	});
});
