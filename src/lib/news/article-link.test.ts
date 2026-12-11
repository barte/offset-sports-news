import { describe, expect, it } from 'vitest';
import { articleQuery } from './article-link';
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

describe('articleQuery', () => {
	it('names the day file and id on page 1', () =>
		expect(articleQuery(ARTICLE, 1)).toBe('day=2026-12-10&id=abc123'));
	it('carries the news page when it is above 1', () =>
		expect(articleQuery(ARTICLE, 3)).toBe('day=2026-12-10&id=abc123&page=3'));
	it('uses the UTC day of the effective timestamp', () =>
		expect(articleQuery({ ...ARTICLE, firstSeen: '2026-12-11T00:30:00.000Z' }, 1)).toBe(
			'day=2026-12-11&id=abc123'
		));
	it('leaves the day empty without a timestamp', () =>
		expect(articleQuery({ ...ARTICLE, published: 'x', firstSeen: 'y' }, 1)).toBe('day=&id=abc123'));
});
