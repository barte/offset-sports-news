import { describe, expect, it } from 'vitest';
import { isSvgLogo, parseLogoIndex } from './logo';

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

describe('parseLogoIndex', () => {
	const GENERATED = '2026-12-14T12:00:00.000Z';
	it('returns the abbreviations sorted and deduplicated', () =>
		expect(parseLogoIndex({ generatedAt: GENERATED, abbrevs: ['BBB', 'AAA', 'AAA'] })).toEqual([
			'AAA',
			'BBB'
		]));
	it('accepts an empty list', () =>
		expect(parseLogoIndex({ generatedAt: GENERATED, abbrevs: [] })).toEqual([]));
	it.each([
		['null', null],
		['an array', []],
		['an empty object', {}],
		['no generatedAt', { abbrevs: ['AAA'] }],
		['a non-array list', { generatedAt: GENERATED, abbrevs: 'AAA' }],
		['a path-like entry', { generatedAt: GENERATED, abbrevs: ['AAA', '../x'] }],
		['a lower-case entry', { generatedAt: GENERATED, abbrevs: ['aaa'] }]
	])('rejects %s', (_label, raw) => expect(parseLogoIndex(raw)).toBeNull());
});
