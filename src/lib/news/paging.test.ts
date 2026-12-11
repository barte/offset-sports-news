import { describe, expect, it } from 'vitest';
import type { GameDate } from '../core/game-date';
import type { NewsGroup } from './group';
import { NEWS_PAGE_SIZE, pageOfGroups, parsePageParam } from './paging';
import type { Article } from './types';

function group(gameDate: string, count: number): NewsGroup {
	const articles: Article[] = [];
	for (let i = 0; i < count; i++) {
		const id = `${gameDate}-${i}`;
		articles.push({
			id,
			sourceId: 'dailyfaceoff',
			title: id,
			link: `https://example.test/${id}`,
			summary: '',
			contentHtml: null,
			published: `${gameDate}T20:00:00.000Z`,
			updated: null,
			firstSeen: `${gameDate}T20:00:00.000Z`
		});
	}
	return { gameDate: gameDate as GameDate, articles };
}

function ids(start: number, end: number, gameDate: string): string[] {
	const out: string[] = [];
	for (let i = start; i <= end; i++) out.push(`${gameDate}-${i}`);
	return out;
}

describe('NEWS_PAGE_SIZE', () => {
	it('is 25', () => expect(NEWS_PAGE_SIZE).toBe(25));
});

describe('parsePageParam', () => {
	it('reads a plain whole number', () => {
		expect(parsePageParam('3')).toBe(3);
		expect(parsePageParam('1')).toBe(1);
	});
	it.each([null, '', 'abc', '0', '-1', '2.5', '1e3', '03', ' 2', '9'.repeat(25)])(
		'falls back to page 1 for %j',
		(value) => expect(parsePageParam(value)).toBe(1)
	);
});

describe('pageOfGroups', () => {
	it('returns the first 25 articles on page 1', () => {
		const result = pageOfGroups([group('2026-12-09', 30)], 1, 25);
		expect(result.page).toBe(1);
		expect(result.pageCount).toBe(2);
		expect(result.groups).toHaveLength(1);
		expect(result.groups[0].articles.map((a) => a.id)).toEqual(ids(0, 24, '2026-12-09'));
	});

	it('repeats a split game day on the next page', () => {
		const groups = [group('2026-12-09', 20), group('2026-12-08', 10)];
		const first = pageOfGroups(groups, 1, 25);
		expect(first.groups.map((g) => [g.gameDate, g.articles.length])).toEqual([
			['2026-12-09', 20],
			['2026-12-08', 5]
		]);
		const second = pageOfGroups(groups, 2, 25);
		expect(second.groups.map((g) => g.gameDate)).toEqual(['2026-12-08']);
		expect(second.groups[0].articles.map((a) => a.id)).toEqual(ids(5, 9, '2026-12-08'));
	});

	it('keeps exactly 25 articles on one page', () =>
		expect(pageOfGroups([group('2026-12-09', 25)], 1, 25).pageCount).toBe(1));

	it('puts the 26th article on page 2', () => {
		const result = pageOfGroups([group('2026-12-09', 26)], 2, 25);
		expect(result.pageCount).toBe(2);
		expect(result.groups).toHaveLength(1);
		expect(result.groups[0].articles.map((a) => a.id)).toEqual(['2026-12-09-25']);
	});

	it('shows the last page for a page past the end', () => {
		const result = pageOfGroups([group('2026-12-09', 30)], 9, 25);
		expect(result.page).toBe(2);
		expect(result.pageCount).toBe(2);
		expect(result.groups[0].articles).toHaveLength(5);
	});

	it('treats a page below 1 as page 1', () =>
		expect(pageOfGroups([group('2026-12-09', 30)], 0, 25).page).toBe(1));

	it('returns one empty page for no groups', () => {
		expect(pageOfGroups([], 1, 25)).toEqual({ groups: [], page: 1, pageCount: 1 });
		expect(pageOfGroups([], 4, 25)).toEqual({ groups: [], page: 1, pageCount: 1 });
	});

	it('does not mutate its input', () => {
		const input = [group('2026-12-09', 20), group('2026-12-08', 10)];
		const copy = structuredClone(input);
		pageOfGroups(input, 2, 25);
		expect(input).toEqual(copy);
	});
});
