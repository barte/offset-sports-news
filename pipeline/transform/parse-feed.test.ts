import { describe, expect, it } from 'vitest';
import { parseFeed } from './parse-feed';

const FIXTURE = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/">
<channel>
<title>Synthetic</title>
<item>
  <guid>a-1</guid>
  <title> Alpha </title>
  <link>https://example.com/nhl/a</link>
  <description>Desc A</description>
  <content:encoded><![CDATA[<p>Body A</p>]]></content:encoded>
  <pubDate>Wed, 02 Dec 2026 20:00:00 GMT</pubDate>
  <modifiedDate>Wed, 02 Dec 2026 21:00:00 GMT</modifiedDate>
  <category>NHL</category>
  <category>News</category>
</item>
<item>
  <title>Beta</title>
  <link>https://example.com/nhl/b</link>
  <description>Desc B</description>
</item>
</channel>
</rss>`;

describe('parseFeed', () => {
	it('reads all fields of a full item', () => {
		const [a] = parseFeed(FIXTURE);
		expect(a).toEqual({
			guid: 'a-1',
			title: 'Alpha',
			link: 'https://example.com/nhl/a',
			description: 'Desc A',
			contentHtml: '<p>Body A</p>',
			published: '2026-12-02T20:00:00.000Z',
			updated: '2026-12-02T21:00:00.000Z',
			categories: ['NHL', 'News']
		});
	});

	it('fills missing fields with null', () => {
		const b = parseFeed(FIXTURE)[1];
		expect([b.guid, b.contentHtml, b.published, b.updated]).toEqual([null, null, null, null]);
		expect(b.categories).toEqual([]);
	});

	it('returns [] for non-RSS input', () => expect(parseFeed('<html></html>')).toEqual([]));

	it('returns [] for malformed XML without throwing', () =>
		expect(parseFeed('<rss><channel><item>')).toEqual([]));

	it('keeps a numeric guid as a string', () => {
		const xml = '<rss><channel><item><guid>12345</guid><title>2026</title></item></channel></rss>';
		const [item] = parseFeed(xml);
		expect(item.guid).toBe('12345');
		expect(item.title).toBe('2026');
	});

	it('reads a single item', () => {
		const xml = '<rss><channel><item><title>Solo</title></item></channel></rss>';
		expect(parseFeed(xml)).toHaveLength(1);
	});

	it('uses dc:date as updated (ISO or RFC 822) and prefers modifiedDate', () => {
		const iso = parseFeed(
			'<rss xmlns:dc="x"><channel><item><dc:date>2026-12-02T21:00:00+01:00</dc:date></item></channel></rss>'
		)[0];
		expect(iso.updated).toBe('2026-12-02T20:00:00.000Z');
		const both = parseFeed(
			'<rss xmlns:dc="x"><channel><item><modifiedDate>Wed, 02 Dec 2026 21:00:00 GMT</modifiedDate><dc:date>2026-12-03T00:00:00Z</dc:date></item></channel></rss>'
		)[0];
		expect(both.updated).toBe('2026-12-02T21:00:00.000Z');
		const bad = parseFeed(
			'<rss xmlns:dc="x"><channel><item><dc:date>2026-12-02 21:00</dc:date></item></channel></rss>'
		)[0];
		expect(bad.updated).toBeNull();
	});

	it('treats empty guid and content as missing and drops empty categories', () => {
		const xml =
			'<rss xmlns:content="c"><channel><item><guid> </guid><content:encoded> </content:encoded><category>NHL</category><category></category></item></channel></rss>';
		const [item] = parseFeed(xml);
		expect(item.guid).toBeNull();
		expect(item.contentHtml).toBeNull();
		expect(item.categories).toEqual(['NHL']);
	});
});

describe('parseFeed repeated elements', () => {
	const wrap = (item: string): string =>
		`<?xml version="1.0"?><rss version="2.0"><channel><item>${item}</item></channel></rss>`;

	it('reads the first non-empty link when an empty app-deep-link link follows', () => {
		const xml = wrap(
			'<title>T</title><link><![CDATA[ https://example.com/nhl/article/x ]]></link><link type="app-deep-link-field"></link>'
		);
		expect(parseFeed(xml)[0].link).toBe('https://example.com/nhl/article/x');
	});

	it('takes the first non-empty value of a duplicated title', () => {
		const xml = wrap(
			'<title></title><title>Real</title><title>Other</title><link>https://example.com/a</link>'
		);
		expect(parseFeed(xml)[0].title).toBe('Real');
	});
});
