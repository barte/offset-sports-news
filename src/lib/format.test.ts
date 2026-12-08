import { describe, expect, it } from 'vitest';
import type { GameDate } from './core/game-date';
import { formatArticleTime, formatGameDate } from './format';

describe('formatGameDate', () => {
	it('formats a game date for display', () => {
		expect(formatGameDate('2026-12-02' as GameDate)).toBe('Wed, Dec 2, 2026');
	});
});

describe('formatArticleTime', () => {
	it('formats article time in a given zone', () => {
		expect(
			formatArticleTime('2026-12-02T20:00:00.000Z', 'Europe/Stockholm').replace(/\s/g, ' ')
		).toBe('Wed, Dec 2, 9:00 PM');
	});
	it('returns an empty string for an unparseable ISO string', () => {
		expect(formatArticleTime('not a date', 'UTC')).toBe('');
	});
});
