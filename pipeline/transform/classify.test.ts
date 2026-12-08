import { describe, expect, it } from 'vitest';
import { isNhlItem } from './classify';
import type { NhlRule } from '../../src/lib/news/types';
import type { FeedItem } from './parse-feed';

const BASE_ITEM: FeedItem = {
	guid: 'g1',
	title: 'T',
	link: 'https://x.com/a',
	description: '',
	contentHtml: null,
	published: '2026-12-03T08:00:00.000Z',
	updated: null,
	categories: []
};
const item = (link: string, categories: string[] = []): FeedItem => ({
	...BASE_ITEM,
	link,
	categories
});

describe('isNhlItem', () => {
	it('all', () => expect(isNhlItem(item('https://x.com/a'), { kind: 'all' })).toBe(true));
	it('allExceptCategory', () => {
		const rule: NhlRule = { kind: 'allExceptCategory', categories: ['PWHL'] };
		expect(isNhlItem(item('https://x.com/a', ['PWHL']), rule)).toBe(false);
		expect(isNhlItem(item('https://x.com/a', ['Quick Hits']), rule)).toBe(true);
	});
	it('categoryEquals', () => {
		const rule = { kind: 'categoryEquals', category: 'NHL' } as const;
		expect(isNhlItem(item('https://x.com/a', ['NHL']), rule)).toBe(true);
		expect(isNhlItem(item('https://x.com/a', ['SHL']), rule)).toBe(false);
	});
	it('linkPathContains checks the path, not the host or query', () => {
		const rule = { kind: 'linkPathContains', text: '/nhl/' } as const;
		expect(isNhlItem(item('https://www.cbssports.com/nhl/news/x'), rule)).toBe(true);
		expect(isNhlItem(item('https://www.cbssports.com/betting/news/x?ref=/nhl/'), rule)).toBe(false);
		expect(isNhlItem(item('not a url'), rule)).toBe(false);
	});
});
