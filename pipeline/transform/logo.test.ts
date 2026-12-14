import { describe, expect, it } from 'vitest';
import { isSvgLogo, parseLogoIndex } from './logo';

const SVG =
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 640"><path d="M0 0h1"/></svg>';

describe('isSvgLogo', () => {
	it('accepts an SVG document', () => expect(isSvgLogo(SVG)).toBe(true));
	it('accepts an XML prolog and surrounding whitespace', () =>
		expect(isSvgLogo(`\n<?xml version="1.0"?>\n${SVG}\n`)).toBe(true));
	it.each([
		['fill none', SVG.replace('<path ', '<path fill="none" ')],
		['a short upper-case hex fill', SVG.replace('<path ', '<path fill="#FFF" ')],
		['fill-rule nonzero', SVG.replace('<path ', '<path fill-rule="nonzero" ')],
		['a viewBox with signs, decimals and commas', SVG.replace('0 0 960 640', '-1.5,+2 9.6e2, 640')],
		['path data with exponents and signs', SVG.replace('M0 0h1', 'M-1.5e2,+3l.5-.5z')]
	])('accepts %s', (_, text) => expect(isSvgLogo(text)).toBe(true));
	it('accepts several paths with fill and fill-rule, closed or self-closing, across lines', () =>
		expect(
			isSvgLogo(
				'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">\n' +
					'  <path fill="#fff" fill-rule="evenodd" d="M0 0h1"/>\n' +
					'  <path fill="#000" d="M1 1h1"></path>\n</svg>'
			)
		).toBe(true));
	it.each([
		['empty', ''],
		['HTML error page', '<!doctype html><html><body>Not found</body></html>'],
		['JSON', '{"error":"x"}'],
		['unterminated', '<svg xmlns="http://www.w3.org/2000/svg">'],
		['script', SVG.replace('<path', '<script>alert(1)</script><path')],
		['foreignObject', SVG.replace('<path', '<foreignObject></foreignObject><path')],
		['too large', SVG.replace('M0 0h1', 'M0 0h1'.repeat(20_000))],
		['an on* handler on svg', SVG.replace('<svg ', '<svg onload="alert(1)" ')],
		['an on* handler on path', SVG.replace('<path ', '<path onclick="x()" ')],
		['a link', SVG.replace('<path', '<a href="javascript:alert(1)"><path d="M0 0"/></a><path')],
		['set', SVG.replace('<path', '<set attributeName="fill" to="red"/><path')],
		['animate', SVG.replace('<path', '<animate attributeName="d"/><path')],
		['g', SVG.replace('<path d="M0 0h1"/>', '<g><path d="M0 0h1"/></g>')],
		['style element', SVG.replace('<path', '<style>*{}</style><path')],
		['style attribute', SVG.replace('<path ', '<path style="fill:red" ')],
		['xlink:href', SVG.replace('<path ', '<path xlink:href="#x" ')],
		['an id attribute', SVG.replace('<path ', '<path id="p" ')],
		['a comment', SVG.replace('<path', '<!-- x --><path')],
		['a doctype', `<!DOCTYPE svg [<!ENTITY x "y">]>${SVG}`],
		['CDATA', SVG.replace('<path', '<![CDATA[x]]><path')],
		['a stylesheet instruction', `<?xml version="1.0"?><?xml-stylesheet href="x.css"?>${SVG}`],
		['text content', SVG.replace('<path', 'hello<path')],
		['a single-quoted value', SVG.replace('d="M0 0h1"', "d='M0 0h1'")],
		['an attribute without a value', SVG.replace('<path ', '<path hidden ')],
		['upper-case SVG', SVG.replace('<svg', '<SVG').replace('</svg>', '</SVG>')],
		['two roots', SVG + SVG],
		['content after the root', SVG + '<path d="M0 0"/>'],
		['a second svg closing tag', SVG.replace('</svg>', '</svg><path d="M0 0"/></svg>')],
		['a nested svg', SVG.replace('<path', '<svg><path d="M0 0"/></svg><path')],
		['a no-break space between tags', SVG.replace('<path', '\u00a0<path')],
		['a no-break space before an attribute', SVG.replace('<path d=', '<path\u00a0d=')],
		['a line separator between tags', SVG.replace('<path', '\u2028<path')],
		['a leading no-break space', `\u00a0${SVG}`],
		['a fill url', SVG.replace('<path ', '<path fill="url(https://example.com/x.svg#g)" ')],
		['a named fill colour', SVG.replace('<path ', '<path fill="red" ')],
		['an unknown fill-rule', SVG.replace('<path ', '<path fill-rule="inherit" ')],
		['another namespace', SVG.replace('http://www.w3.org/2000/svg', 'javascript:alert(1)')],
		['a viewBox with letters', SVG.replace('0 0 960 640', '0 0 960 x')],
		['a viewBox with three numbers', SVG.replace('0 0 960 640', '0 0 960')],
		['path data with other characters', SVG.replace('M0 0h1', 'M0 0h1 url(x)')]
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
