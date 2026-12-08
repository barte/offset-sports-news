import { describe, expect, it } from 'vitest';
import { NHL_SOURCES } from '../../src/lib/news/sources';
import type { NewsSource } from '../../src/lib/news/types';
import type { FeedItem } from './parse-feed';
import { toArticle } from './to-article';

const DFO = NHL_SOURCES.find((s) => s.id === 'dailyfaceoff')!;
const SPORTSNET_WITH_MATCHING_LINK: NewsSource = NHL_SOURCES.find((s) => s.id === 'sportsnet')!;
const NOW = '2026-12-03T10:00:00.000Z';

const FULL_ITEM: FeedItem = {
	guid: 'https://example.com/?p=1',
	title: 'Oilers&#8217; win &amp; more',
	link: 'https://example.com/nhl/article/a',
	description: '<p>Short description &amp; more</p>',
	contentHtml: null,
	published: '2026-12-03T08:00:00.000Z',
	updated: null,
	categories: ['NHL']
};
const FULL_ITEM_LONG: FeedItem = {
	...FULL_ITEM,
	contentHtml: `<p>${'word '.repeat(60)}</p><script>x()</script>`
};

describe('toArticle', () => {
	it('builds an article with a stable 16-hex id and firstSeen = now', () => {
		const a = toArticle(FULL_ITEM, DFO, NOW)!;
		expect(a.id).toMatch(/^[0-9a-f]{16}$/);
		expect(toArticle(FULL_ITEM, DFO, '2026-12-04T00:00:00.000Z')!.id).toBe(a.id);
		expect(a.firstSeen).toBe(NOW);
		expect(a.sourceId).toBe('dailyfaceoff');
		expect(a.title).toBe('Oilers’ win & more');
		expect(a.summary).toBe('Short description & more');
		expect(a.published).toBe(FULL_ITEM.published);
	});
	it('returns null without a parseable published date', () =>
		expect(toArticle({ ...FULL_ITEM, published: null }, DFO, NOW)).toBeNull());
	it('returns null when the item is not NHL', () =>
		expect(toArticle({ ...FULL_ITEM, categories: ['PWHL'] }, DFO, NOW)).toBeNull());
	it('keeps contentHtml only for fullText sources with at least 200 chars of text', () => {
		expect(toArticle(FULL_ITEM_LONG, DFO, NOW)!.contentHtml).not.toBeNull();
		expect(toArticle(FULL_ITEM_LONG, SPORTSNET_WITH_MATCHING_LINK, NOW)!.contentHtml).toBeNull();
		expect(
			toArticle({ ...FULL_ITEM_LONG, contentHtml: '<p>short</p>' }, DFO, NOW)!.contentHtml
		).toBeNull();
	});
	it('stores sanitized contentHtml', () => {
		expect(toArticle(FULL_ITEM_LONG, DFO, NOW)!.contentHtml).not.toContain('script');
	});
	it('rejects non-https links', () =>
		expect(toArticle({ ...FULL_ITEM, link: 'http://e.com/nhl/a' }, DFO, NOW)).toBeNull());
	it('rejects unparseable links', () =>
		expect(toArticle({ ...FULL_ITEM, link: 'nope' }, DFO, NOW)).toBeNull());
	it('returns null when the title is empty after cleaning', () => {
		expect(toArticle({ ...FULL_ITEM, title: '<b> </b>' }, DFO, NOW)).toBeNull();
	});
	it('falls back to link for the id when guid is null', () => {
		expect(toArticle({ ...FULL_ITEM, guid: null }, DFO, NOW)!.id).toMatch(/^[0-9a-f]{16}$/);
	});
});
