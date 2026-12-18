import { describe, expect, it } from 'vitest';
import type { GameDate } from '../core/game-date';
import { articleQuery, newsBackPath } from './article-link';
import type { Article } from './types';

const ARTICLE: Article = {
	id: 'abc123',
	sourceId: 'dailyfaceoff',
	title: 't',
	link: 'https://example.test/a',
	summary: '',
	contentHtml: null,
	published: '2026-12-10T20:00:00.000Z',
	updated: null,
	firstSeen: '2026-12-10T21:00:00.000Z'
};

const DAY = '2026-12-09' as GameDate;

describe('articleQuery', () => {
	it('names the day file, id and news day', () =>
		expect(articleQuery(ARTICLE, DAY)).toBe('day=2026-12-10&id=abc123&date=2026-12-09'));
	it('uses the UTC day of the effective timestamp', () =>
		expect(articleQuery({ ...ARTICLE, firstSeen: '2026-12-11T00:30:00.000Z' }, DAY)).toBe(
			'day=2026-12-11&id=abc123&date=2026-12-09'
		));
	it('leaves the day empty without a timestamp', () =>
		expect(articleQuery({ ...ARTICLE, published: 'x', firstSeen: 'y' }, DAY)).toBe(
			'day=&id=abc123&date=2026-12-09'
		));
});

describe('newsBackPath', () => {
	it('returns to the news day the article was opened from', () =>
		expect(newsBackPath('2026-12-09')).toBe('/?date=2026-12-09'));
	it.each([null, '', '3', '2026-02-30', '2026-12-09&x=1'])('goes to plain News for %j', (date) =>
		expect(newsBackPath(date)).toBe('/')
	);
});
