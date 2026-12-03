import { describe, expect, it } from 'vitest';
import type { Article } from '../../src/lib/news/types';
import { groupByDay, mergeArticles } from './merge';

const NOW = '2026-12-03T10:00:00.000Z';

function make(id: string, iso: string, extra: Partial<Article> = {}): Article {
	return {
		id,
		sourceId: 'yahoo',
		title: `Title ${id}`,
		link: `https://example.com/${id}`,
		summary: 'summary',
		contentHtml: null,
		published: iso,
		updated: null,
		firstSeen: iso,
		...extra
	};
}

const OLD_A = make('a', '2026-12-01T12:00:00.000Z');
const NEW_B = make('b', '2026-12-03T08:00:00.000Z');
const AGED_31_DAYS = make('aged', '2026-11-02T09:00:00.000Z');
const LATE_DEC2_UTC = make('late2', '2026-12-02T23:59:59.000Z');
const EARLY_DEC3_UTC = make('early3', '2026-12-03T00:00:00.000Z');
const MID_DEC3_UTC = make('mid3', '2026-12-03T12:00:00.000Z');

describe('mergeArticles', () => {
	it('keeps the first stored version when the same id arrives again', () => {
		const merged = mergeArticles(
			[OLD_A],
			[{ ...OLD_A, title: 'Edited', updated: '2026-12-03T09:00:00.000Z', firstSeen: NOW }],
			NOW,
			30
		);
		expect(merged).toEqual([OLD_A]);
	});
	it('adds new articles', () =>
		expect(
			mergeArticles([OLD_A], [NEW_B], NOW, 30)
				.map((a) => a.id)
				.sort()
		).toEqual([OLD_A.id, NEW_B.id].sort()));
	it('drops articles older than the window', () =>
		expect(mergeArticles([AGED_31_DAYS], [], NOW, 30)).toEqual([]));
	it('drops articles without a reliable effective timestamp', () =>
		expect(mergeArticles([{ ...OLD_A, published: 'garbage' }], [], NOW, 30)).toEqual([]));
	it('keeps the first of duplicate ids inside incoming', () => {
		const merged = mergeArticles(
			[],
			[
				{ ...NEW_B, title: 'First' },
				{ ...NEW_B, title: 'Second' }
			],
			NOW,
			30
		);
		expect(merged.map((a) => a.title)).toEqual(['First']);
	});
	it('keeps the first of duplicate ids inside previous', () => {
		const merged = mergeArticles(
			[
				{ ...OLD_A, title: 'First' },
				{ ...OLD_A, title: 'Second' }
			],
			[],
			NOW,
			30
		);
		expect(merged.map((a) => a.title)).toEqual(['First']);
	});
	it('keeps an article exactly at the window boundary and drops one just older', () => {
		const edge = make('edge', '2026-11-03T10:00:00.000Z');
		const older = make('older', '2026-11-03T09:59:59.999Z');
		expect(mergeArticles([edge, older], [], NOW, 30).map((a) => a.id)).toEqual(['edge']);
	});
	it('throws on an invalid nowIso', () => {
		expect(() => mergeArticles([OLD_A], [], 'garbage', 30)).toThrow(Error);
	});
	it('orders newest first, ties by id ascending', () => {
		const t1 = make('z', '2026-12-02T10:00:00.000Z');
		const t2 = make('m', '2026-12-02T10:00:00.000Z');
		const merged = mergeArticles([t1, OLD_A], [t2, NEW_B], NOW, 30);
		expect(merged.map((a) => a.id)).toEqual(['b', 'm', 'z', 'a']);
	});
	it('does not mutate its inputs', () => {
		const prev = [OLD_A, NEW_B];
		const inc = [AGED_31_DAYS];
		const prevCopy = structuredClone(prev);
		const incCopy = structuredClone(inc);
		mergeArticles(prev, inc, NOW, 30);
		expect(prev).toEqual(prevCopy);
		expect(inc).toEqual(incCopy);
	});
});

describe('groupByDay', () => {
	it('groups by the UTC day of the effective timestamp, newest first', () => {
		const g = groupByDay([LATE_DEC2_UTC, EARLY_DEC3_UTC, MID_DEC3_UTC]);
		expect([...g.keys()].sort()).toEqual(['2026-12-02', '2026-12-03']);
		expect(g.get('2026-12-03')!.map((a) => a.id)).toEqual([MID_DEC3_UTC.id, EARLY_DEC3_UTC.id]);
	});
	it('puts the UTC midnight boundary on the correct sides', () => {
		const g = groupByDay([EARLY_DEC3_UTC, LATE_DEC2_UTC]);
		expect(g.get('2026-12-02')!.map((a) => a.id)).toEqual([LATE_DEC2_UTC.id]);
		expect(g.get('2026-12-03')!.map((a) => a.id)).toEqual([EARLY_DEC3_UTC.id]);
	});
	it('skips articles without an effective timestamp and does not throw', () => {
		const g = groupByDay([{ ...OLD_A, published: 'garbage' }, NEW_B]);
		expect([...g.keys()]).toEqual(['2026-12-03']);
	});
	it('breaks ties by id ascending and does not mutate input', () => {
		const x = make('y', '2026-12-03T05:00:00.000Z');
		const w = make('x', '2026-12-03T05:00:00.000Z');
		const input = [x, w];
		const g = groupByDay(input);
		expect(g.get('2026-12-03')!.map((a) => a.id)).toEqual(['x', 'y']);
		expect(input.map((a) => a.id)).toEqual(['y', 'x']);
	});
});
