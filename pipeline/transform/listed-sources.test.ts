import { describe, expect, it } from 'vitest';
import type { Article } from '../../src/lib/news/types';
import { keepListedSources } from './listed-sources';

function article(id: string, sourceId: string): Article {
	return {
		id,
		sourceId,
		title: id,
		link: `https://example.test/${id}`,
		summary: '',
		contentHtml: null,
		published: '2026-12-02T15:00:00.000Z',
		updated: null,
		firstSeen: '2026-12-02T16:00:00.000Z'
	};
}

const LISTED = ['dailyfaceoff', 'yahoo'];

describe('keepListedSources', () => {
	it('keeps articles from listed sources in order and counts the rest', () => {
		const input = [
			article('a', 'dailyfaceoff'),
			article('b', 'gone'),
			article('c', 'yahoo'),
			article('d', 'gone')
		];
		const result = keepListedSources(input, LISTED);
		expect(result.kept.map((a) => a.sourceId)).toEqual(['dailyfaceoff', 'yahoo']);
		expect(result.kept.map((a) => a.id)).toEqual(['a', 'c']);
		expect(result.dropped).toBe(2);
	});

	it('drops everything when no ids are listed', () =>
		expect(keepListedSources([article('a', 'dailyfaceoff')], [])).toEqual({
			kept: [],
			dropped: 1
		}));

	it('returns an empty result for no articles', () =>
		expect(keepListedSources([], LISTED)).toEqual({ kept: [], dropped: 0 }));

	it('does not mutate its input', () => {
		const input = [article('a', 'dailyfaceoff'), article('b', 'gone')];
		const copy = structuredClone(input);
		keepListedSources(input, LISTED);
		expect(input).toEqual(copy);
	});
});
