import { describe, expect, it } from 'vitest';
import type { GameDate } from './core/game-date';
import { formatGameDate } from './format';

describe('formatGameDate', () => {
	it('formats a game date for display', () => {
		expect(formatGameDate('2026-12-02' as GameDate)).toBe('Wed, Dec 2, 2026');
	});
});
