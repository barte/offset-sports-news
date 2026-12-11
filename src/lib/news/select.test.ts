import { describe, expect, it } from 'vitest';
import type { Article } from './types';
import {
	NEWS_DAYS_TO_LOAD,
	daysToLoad,
	findReadableArticle,
	selectVisibleArticles
} from './select';

const cutoff = new Date('2026-12-03T00:30:00Z');
const LISTED = ['dailyfaceoff', 'yahoo'];

function article(id: string, sourceId: string, published: string): Article {
	return {
		id,
		sourceId,
		title: id,
		link: `https://example.test/${id}`,
		summary: '',
		contentHtml: null,
		published,
		updated: null,
		firstSeen: published
	};
}

const BEFORE_DFO = article('a-dfo', 'dailyfaceoff', '2026-12-02T20:00:00.000Z');
const BEFORE_YAHOO_LATER = article('b-yahoo', 'yahoo', '2026-12-02T22:00:00.000Z');
const AT_CUTOFF = article('c-at', 'yahoo', '2026-12-03T00:30:00.000Z');
const AFTER = article('d-after', 'yahoo', '2026-12-03T05:00:00.000Z');

describe('daysToLoad', () => {
	it('loads only days starting before the cutoff, newest first, capped', () =>
		expect(
			daysToLoad(
				{
					generatedAt: 'x',
					days: ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']
				},
				cutoff,
				3
			)
		).toEqual(['2026-12-03', '2026-12-02', '2026-12-01']));
	it('loads nothing without an index', () => expect(daysToLoad(null, cutoff, 7)).toEqual([]));
	it('does not load a day starting exactly at the cutoff', () =>
		expect(
			daysToLoad(
				{ generatedAt: 'x', days: ['2026-12-02', '2026-12-03'] },
				new Date('2026-12-03T00:00:00Z'),
				7
			)
		).toEqual(['2026-12-02']));
	it('skips malformed day strings', () =>
		expect(
			daysToLoad({ generatedAt: 'x', days: ['../evil', '2026-12-01', 'nope'] }, cutoff, 7)
		).toEqual(['2026-12-01']));
	it('loads nothing for an Invalid Date cutoff', () =>
		expect(daysToLoad({ generatedAt: 'x', days: ['2026-12-01'] }, new Date('x'), 7)).toEqual([]));
	it('exports the default window', () => expect(NEWS_DAYS_TO_LOAD).toBe(7));
});

describe('selectVisibleArticles', () => {
	it('shows only articles strictly before the cutoff, newest first', () =>
		expect(
			selectVisibleArticles(
				[BEFORE_DFO, AT_CUTOFF, AFTER, BEFORE_YAHOO_LATER],
				cutoff,
				[],
				LISTED
			).map((a) => a.id)
		).toEqual([BEFORE_YAHOO_LATER.id, BEFORE_DFO.id]));
	it('respects disabled sources', () =>
		expect(
			selectVisibleArticles([BEFORE_DFO, BEFORE_YAHOO_LATER], cutoff, ['yahoo'], LISTED).map(
				(a) => a.id
			)
		).toEqual([BEFORE_DFO.id]));
	it('uses the effective timestamp, so a late firstSeen hides the article', () =>
		expect(
			selectVisibleArticles(
				[{ ...BEFORE_DFO, firstSeen: '2026-12-03T01:00:00.000Z' }],
				cutoff,
				[],
				LISTED
			)
		).toEqual([]));
	it('skips malformed elements without throwing', () => {
		const bad = { id: 'x' } as unknown as Article;
		expect(selectVisibleArticles([bad, BEFORE_DFO], cutoff, [], LISTED).map((a) => a.id)).toEqual([
			BEFORE_DFO.id
		]);
	});
	it('breaks timestamp ties by id ascending', () => {
		const t = '2026-12-02T20:00:00.000Z';
		expect(
			selectVisibleArticles(
				[article('z', 'yahoo', t), article('m', 'yahoo', t)],
				cutoff,
				[],
				LISTED
			).map((a) => a.id)
		).toEqual(['m', 'z']);
	});
	it('returns a duplicate id once, keeping the first occurrence', () => {
		const first = { ...BEFORE_DFO, title: 'first' };
		const second = { ...BEFORE_DFO, title: 'second' };
		const result = selectVisibleArticles([first, second], cutoff, [], LISTED);
		expect(result).toHaveLength(1);
		expect(result[0].title).toBe('first');
	});
	it('skips articles from unlisted sources', () =>
		expect(
			selectVisibleArticles(
				[BEFORE_DFO, article('x-gone', 'retired-source', '2026-12-02T21:00:00.000Z')],
				cutoff,
				[],
				LISTED
			).map((a) => a.id)
		).toEqual(['a-dfo']));
	it('shows nothing when no sources are listed', () =>
		expect(selectVisibleArticles([BEFORE_DFO], cutoff, [], [])).toEqual([]));
});

describe('selectVisibleArticles edge cases', () => {
	it('returns nothing when the first copy of an id is hidden and the second is visible', () => {
		const hidden = { ...AFTER, id: 'dup' };
		const visible = { ...BEFORE_DFO, id: 'dup' };
		expect(selectVisibleArticles([hidden, visible], cutoff, [], LISTED)).toEqual([]);
	});
	it('returns nothing for an Invalid Date cutoff', () =>
		expect(selectVisibleArticles([BEFORE_DFO], new Date('x'), [], LISTED)).toEqual([]));
	it('skips null, number, string and array elements without throwing', () => {
		const junk = [null, 42, 'str', [BEFORE_DFO]] as unknown as Article[];
		expect(
			selectVisibleArticles([...junk, BEFORE_DFO], cutoff, [], LISTED).map((a) => a.id)
		).toEqual([BEFORE_DFO.id]);
	});
});

describe('selectVisibleArticles order', () => {
	it('sorts visible articles by published time, newest first, even when effective times disagree', () => {
		const backfilled = {
			...BEFORE_DFO,
			updated: null,
			id: 'b',
			published: '2026-12-01T10:00:00.000Z',
			firstSeen: '2026-12-02T23:00:00.000Z'
		};
		const fresh = {
			...BEFORE_DFO,
			updated: null,
			id: 'f',
			published: '2026-12-02T12:00:00.000Z',
			firstSeen: '2026-12-02T12:05:00.000Z'
		};
		expect(selectVisibleArticles([backfilled, fresh], cutoff, [], LISTED).map((a) => a.id)).toEqual(
			['f', 'b']
		);
	});

	it('still filters by the effective timestamp', () => {
		const late = {
			...BEFORE_DFO,
			published: '2026-12-01T10:00:00.000Z',
			firstSeen: '2026-12-03T01:00:00.000Z'
		};
		expect(selectVisibleArticles([late], cutoff, [], LISTED)).toEqual([]);
	});
});

describe('findReadableArticle', () => {
	it('returns null when the first copy of an id is hidden and the second is visible', () => {
		const hidden = { ...AFTER, id: 'dup' };
		const visible = { ...BEFORE_DFO, id: 'dup' };
		expect(findReadableArticle([hidden, visible], 'dup', cutoff, LISTED)).toBeNull();
	});
	it('returns null for an article exactly at the cutoff instant', () =>
		expect(findReadableArticle([AT_CUTOFF], AT_CUTOFF.id, cutoff, LISTED)).toBeNull());
	it('returns null for an Invalid Date cutoff', () =>
		expect(findReadableArticle([BEFORE_DFO], BEFORE_DFO.id, new Date('x'), LISTED)).toBeNull());
	it('skips null, number, string and array elements without throwing', () => {
		const junk = [null, 42, 'str', [BEFORE_DFO]] as unknown as Article[];
		expect(findReadableArticle(junk, BEFORE_DFO.id, cutoff, LISTED)).toBeNull();
		expect(findReadableArticle([...junk, BEFORE_DFO], BEFORE_DFO.id, cutoff, LISTED)).toEqual(
			BEFORE_DFO
		);
	});

	it('refuses an article after the cutoff even by direct id', () =>
		expect(findReadableArticle([AFTER], AFTER.id, cutoff, LISTED)).toBeNull());
	it('returns a visible article by id', () =>
		expect(findReadableArticle([BEFORE_DFO], BEFORE_DFO.id, cutoff, LISTED)).toEqual(BEFORE_DFO));
	it('returns null for an unknown id', () =>
		expect(findReadableArticle([BEFORE_DFO], 'nope', cutoff, LISTED)).toBeNull());
	it('skips malformed elements without throwing', () => {
		const bad = { id: 'x' } as unknown as Article;
		expect(findReadableArticle([bad], 'x', cutoff, LISTED)).toBeNull();
	});
	it('returns null for a visible article from an unlisted source', () =>
		expect(
			findReadableArticle(
				[article('x-gone', 'retired-source', '2026-12-02T21:00:00.000Z')],
				'x-gone',
				cutoff,
				LISTED
			)
		).toBeNull());
	it('still returns a visible article from a listed source', () =>
		expect(findReadableArticle([BEFORE_YAHOO_LATER], 'b-yahoo', cutoff, LISTED)).toEqual(
			BEFORE_YAHOO_LATER
		));
});
