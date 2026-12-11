import { describe, expect, it } from 'vitest';
import { sanitizeArticleHtml, toPlainText, toSummary } from './sanitize';

describe('sanitizeArticleHtml', () => {
	it('strips scripts, iframes, handlers and javascript: links', () => {
		const out = sanitizeArticleHtml(
			'<p onclick="x()">Hi<script>alert(1)</script></p><iframe src="https://e.com"></iframe>' +
				'<img src="https://e.com/a.jpg" onerror="x()"><a href="javascript:alert(1)">bad</a><a href="https://e.com/ok">ok</a>'
		);
		expect(out).not.toMatch(/script|iframe|onclick|onerror|javascript:/i);
		expect(out).toContain('<p>Hi</p>');
		expect(out).toMatch(/<img src="https:\/\/e\.com\/a\.jpg" referrerpolicy="no-referrer" ?\/?>/);
		const link = out.match(/<a [^>]*>ok<\/a>/)![0];
		['href="https://e.com/ok"', 'rel="noopener noreferrer nofollow"', 'target="_blank"'].forEach(
			(attr) => expect(link).toContain(attr)
		);
	});
	it('sets referrerpolicy="no-referrer" on kept images, overwriting a feed value', () => {
		const plain = sanitizeArticleHtml('<img src="https://e.com/a.jpg">');
		expect(plain).toContain('referrerpolicy="no-referrer"');
		const forced = sanitizeArticleHtml(
			'<img src="https://e.com/a.jpg" referrerpolicy="unsafe-url" alt="x">'
		);
		expect(forced).toContain('referrerpolicy="no-referrer"');
		expect(forced).not.toContain('unsafe-url');
	});
	it('is idempotent', () => {
		const once = sanitizeArticleHtml(
			'<p>Hi</p><img src="https://e.com/a.jpg" alt="x"><a href="https://e.com/ok">ok</a>'
		);
		expect(sanitizeArticleHtml(once)).toBe(once);
	});
	it('drops http (non-https) images', () =>
		expect(sanitizeArticleHtml('<img src="http://e.com/a.jpg">')).toBe(''));
	it('drops relative and protocol-relative images', () => {
		expect(sanitizeArticleHtml('<img src="/a.jpg">')).toBe('');
		expect(sanitizeArticleHtml('<img src="//e.com/a.jpg">')).toBe('');
	});
	it('keeps text of links without an absolute https href, without attributes', () => {
		expect(sanitizeArticleHtml('<a href="/x">t</a>')).toBe('<a>t</a>');
		expect(sanitizeArticleHtml('<a href="//e.com/x" target="_self">t</a>')).toBe('<a>t</a>');
	});
	it('overwrites feed-supplied rel and target', () => {
		const out = sanitizeArticleHtml('<a href="https://e.com" rel="x" target="_top">t</a>');
		expect(out).toContain('rel="noopener noreferrer nofollow"');
		expect(out).toContain('target="_blank"');
		expect(out).not.toContain('_top');
	});
	it('drops a link that wraps an image, with all its text (related-article card)', () => {
		const html =
			'<p>Body.</p><a href="https://example.com/other"><img src="https://img.example.com/a.jpg" alt="Other headline"/><span>Other headline</span><span>Teaser</span></a><p>More.</p>';
		expect(sanitizeArticleHtml(html)).toBe('<p>Body.</p><p>More.</p>');
	});
	it.each([
		[
			'span wrapper',
			'<a href="https://e.com/o"><span><img src="https://i.com/a.jpg"/></span>Txt</a>'
		],
		[
			'strong wrapper',
			'<a href="https://e.com/o"><strong><img src="https://i.com/a.jpg"/></strong>Txt</a>'
		],
		[
			'strong and em wrappers',
			'<a href="https://e.com/o"><strong><em><img src="https://i.com/a.jpg"/></em></strong>Txt</a>'
		],
		[
			'picture',
			'<a href="https://e.com/o"><picture><source srcset="x"/><img src="https://i.com/a.jpg"/></picture>Txt</a>'
		]
	])('drops a card with a nested image (%s), idempotently', (_name, card) => {
		const out = sanitizeArticleHtml(`<p>Body.</p>${card}<p>More.</p>`);
		expect(out).toBe('<p>Body.</p><p>More.</p>');
		expect(sanitizeArticleHtml(out)).toBe(out);
	});
	it('keeps a text link after a card and does not leak the count into it', () =>
		expect(
			sanitizeArticleHtml(
				'<a href="https://e.com/o"><img src="https://i.com/a.jpg"/>T</a><a href="https://e.com/x">x</a>'
			)
		).toContain('>x</a>'));
	it('drops a linked image inside a figure, image and link', () =>
		expect(
			sanitizeArticleHtml(
				'<figure><a href="https://e.com/o"><img src="https://i.com/a.jpg"/></a></figure>'
			)
		).toBe('<figure></figure>'));
	it('keeps an article image inside a figure', () => {
		const out = sanitizeArticleHtml(
			'<figure><img src="https://img.example.com/a.jpg" alt="x" /></figure>'
		);
		expect(out).toContain('<figure><img src="https://img.example.com/a.jpg"');
		expect(out).toContain('referrerpolicy="no-referrer"');
	});
	it('keeps a text-only link', () =>
		expect(sanitizeArticleHtml('<p><a href="https://example.com/x">x</a></p>')).toContain(
			'>x</a>'
		));
	it('unwraps divs and spans but keeps their text', () =>
		expect(sanitizeArticleHtml('<div><span>t</span></div>')).toBe('t'));
	it('drops video and audio with their fallback text', () => {
		const out = sanitizeArticleHtml(
			'<p>Before</p><video src="https://e.com/v.mp4">Your browser does not support video.</video>' +
				'<audio src="https://e.com/a.mp3"><p>No audio support.</p></audio><p>After</p>'
		);
		expect(out).toBe('<p>Before</p><p>After</p>');
	});
});

describe('toPlainText', () => {
	it('decodes entities', () =>
		expect(toPlainText('Oilers&#8217; win &amp; more')).toBe('Oilers’ win & more'));
	it('decodes hex and named entities, leaves unknown ones', () => {
		expect(toPlainText('a&#x2019;b &mdash; c&nbsp;d &foo; &hellip;')).toBe('a’b — c d &foo; …');
	});
	it('drops script contents', () => {
		const out = toPlainText('<p>a</p><script>x</script>b');
		expect(out).not.toContain('x');
		expect(out).toMatch(/^a ?b$/);
	});
	it('does not double-decode', () => expect(toPlainText('&amp;lt;')).toBe('&lt;'));
	it('drops video fallback text', () =>
		expect(toPlainText('<p>a</p><video>Your browser does not support video.</video>')).toBe('a'));
});

describe('toSummary', () => {
	it('strips tags, collapses whitespace and truncates on a word with an ellipsis', () => {
		expect(toSummary('<p>One  two</p>\n<p>three</p>')).toBe('One two three');
		expect(toSummary('aaaa bbbb cccc', 9)).toBe('aaaa…');
	});
	it('never exceeds maxChars and does not truncate short text', () => {
		expect(toSummary('abcdefghij', 5)).toBe('abcd…');
		expect(toSummary('aaaa bbbb', 9)).toBe('aaaa bbbb');
	});
});
