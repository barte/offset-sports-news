import { describe, expect, it } from 'vitest';
import { isSvgLogo } from './logo';

const SVG =
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 640"><path d="M0 0h1"/></svg>';

describe('isSvgLogo', () => {
	it('accepts an SVG document', () => expect(isSvgLogo(SVG)).toBe(true));
	it('accepts an XML prolog and surrounding whitespace', () =>
		expect(isSvgLogo(`\n<?xml version="1.0"?>\n${SVG}\n`)).toBe(true));
	it.each([
		['empty', ''],
		['HTML error page', '<!doctype html><html><body>Not found</body></html>'],
		['JSON', '{"error":"x"}'],
		['unterminated', '<svg xmlns="http://www.w3.org/2000/svg">'],
		['script', SVG.replace('<path', '<script>alert(1)</script><path')],
		['foreignObject', SVG.replace('<path', '<foreignObject></foreignObject><path')],
		['too large', SVG.replace('M0 0h1', 'M0 0h1'.repeat(20_000))]
	])('rejects %s', (_, text) => expect(isSvgLogo(text)).toBe(false));
});
