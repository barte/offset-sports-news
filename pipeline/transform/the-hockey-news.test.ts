import { describe, expect, it } from 'vitest';
import { NHL_SOURCES } from '../../src/lib/news/sources';
import type { Article } from '../../src/lib/news/types';
import { parseFeed } from './parse-feed';
import { toArticle } from './to-article';

// Hand-written, modeled on The Hockey News feed's shape: no categories, a GMT pubDate,
// ISO <updated>/<atom:updated>, an opaque non-permalink guid and full text with media.
const BODY = 'The team kept rolling through a long road trip with steady goaltending. '.repeat(5);
const THN_RSS = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:atom="http://www.w3.org/2005/Atom">
<channel><title>The Hockey News</title><link>https://thehockeynews.com/news</link><pubDate>Tue, 16 Apr 2024 20:02:32 GMT</pubDate>
<item>
<title><![CDATA[How the Example Team found its game]]></title>
<description><![CDATA[A short teaser about the Example Team.]]></description>
<link>https://thehockeynews.com/news/latest-news/how-the-example-team-found-its-game</link>
<guid isPermaLink="false">Tk3xExampleGuidOne</guid>
<dc:creator><![CDATA[A. Writer]]></dc:creator>
<content:encoded><![CDATA[<figure><img src="https://images.example.test/a.jpg" alt="Players"><figcaption>Players on the ice.</figcaption></figure><p>${BODY}</p><video src="https://video.example.test/v.mp4"></video>]]></content:encoded>
<pubDate>Thu, 10 Dec 2026 23:07:07 GMT</pubDate>
<updated>2026-12-10T23:30:00.000Z</updated>
<atom:updated>2026-12-10T23:30:00.000Z</atom:updated>
</item>
<item>
<title><![CDATA[Junior tournament roster takes shape]]></title>
<description><![CDATA[A look at a made-up junior roster.]]></description>
<link>https://thehockeynews.com/news/latest-news/junior-tournament-roster-takes-shape</link>
<guid isPermaLink="false">Zq8yExampleGuidTwo</guid>
<content:encoded><![CDATA[<p>${BODY}</p>]]></content:encoded>
<pubDate>Wed, 09 Dec 2026 19:05:00 GMT</pubDate>
<atom:updated>2026-12-09T19:05:00.000Z</atom:updated>
</item>
</channel></rss>`;

const THN = NHL_SOURCES.find((s) => s.id === 'thehockeynews')!;
const NOW = '2026-12-11T10:00:00.000Z';

function articles(): (Article | null)[] {
	return parseFeed(THN_RSS).map((item) => toArticle(item, THN, NOW));
}

describe('The Hockey News feed', () => {
	it('turns every item into an article, NHL or not', () => {
		const result = articles();
		expect(result).toHaveLength(2);
		expect(result.every((a) => a !== null)).toBe(true);
	});

	it('reads the GMT pubDate as published', () =>
		expect(articles()[0]?.published).toBe('2026-12-10T23:07:07.000Z'));

	it('keeps full text with images but without video', () => {
		const html = articles()[0]?.contentHtml ?? '';
		expect(html).toContain('<img');
		expect(html).toContain('<figcaption');
		expect(html).not.toContain('<video');
	});

	it('does not read atom:updated', () => expect(articles()[0]?.updated).toBeNull());

	it('builds the id from the guid', () => {
		const [a, b] = articles();
		expect(a?.id).toMatch(/^[0-9a-f]{16}$/);
		expect(b?.id).toMatch(/^[0-9a-f]{16}$/);
		expect(a?.id).not.toBe(b?.id);
	});
});
