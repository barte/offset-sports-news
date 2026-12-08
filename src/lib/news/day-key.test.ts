import { describe, expect, it } from 'vitest';
import { articleDayKey } from './day-key';
import type { Article } from './types';

function make(extra: Partial<Article>): Article {
	return {
		id: 'a',
		sourceId: 'yahoo',
		title: 't',
		link: 'https://example.test/a',
		summary: '',
		contentHtml: null,
		published: '2026-12-02T20:00:00.000Z',
		updated: null,
		firstSeen: '2026-12-02T20:00:00.000Z',
		...extra
	};
}

describe('articleDayKey', () => {
	it('is the UTC date of the effective timestamp', () =>
		expect(articleDayKey(make({}))).toBe('2026-12-02'));
	it('uses the latest of published, updated and firstSeen', () =>
		expect(articleDayKey(make({ firstSeen: '2026-12-04T00:00:01.000Z' }))).toBe('2026-12-04'));
	it('uses UTC, not the offset date', () =>
		expect(
			articleDayKey(
				make({ published: '2026-12-02T23:30:00-05:00', firstSeen: '2026-12-02T00:00:00Z' })
			)
		).toBe('2026-12-03'));
	it('is null without a usable timestamp', () => {
		expect(articleDayKey(make({ published: 'garbage' }))).toBeNull();
		expect(articleDayKey(make({ firstSeen: 'garbage' }))).toBeNull();
	});
});
