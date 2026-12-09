import { describe, expect, it } from 'vitest';
import type { GameDate } from '../../src/lib/core/game-date';
import { isFresh, isStandingsFinal } from './freshness';

const NOW = new Date('2026-12-03T10:00:00Z');
const DAY = 24 * 3600 * 1000;
const D = (s: string): GameDate => s as GameDate;

describe('isFresh', () => {
	it('23h old is fresh, 24h is not, future is not, junk is not', () => {
		expect(isFresh('2026-12-02T11:00:00.000Z', NOW, DAY)).toBe(true);
		expect(isFresh('2026-12-02T10:00:00.000Z', NOW, DAY)).toBe(false);
		expect(isFresh('2026-12-03T10:00:00.000Z', NOW, DAY)).toBe(true);
		expect(isFresh('2026-12-03T10:00:01.000Z', NOW, DAY)).toBe(false);
		expect(isFresh('2026-12-03', NOW, DAY)).toBe(false);
		expect(isFresh('2026-12-03T09:00:00', NOW, DAY)).toBe(false);
		expect(isFresh('garbage', NOW, DAY)).toBe(false);
		expect(isFresh(undefined, NOW, DAY)).toBe(false);
		expect(isFresh(42, NOW, DAY)).toBe(false);
	});
});

describe('isStandingsFinal', () => {
	const gameDays = [
		{ gameDate: D('2026-12-02'), firstStartUTC: '2026-12-02T18:00:00Z' },
		{ gameDate: D('2026-12-03'), firstStartUTC: '2026-12-03T23:00:00Z' }
	];
	it('false until the next game day has started, false without a schedule', () => {
		expect(isStandingsFinal(D('2026-12-01'), gameDays, NOW)).toBe(true);
		expect(isStandingsFinal(D('2026-12-02'), gameDays, NOW)).toBe(false);
		expect(isStandingsFinal(D('2026-12-03'), gameDays, NOW)).toBe(false);
		expect(isStandingsFinal(D('2026-12-01'), null, NOW)).toBe(false);
		expect(isStandingsFinal(D('2026-12-03'), [], NOW)).toBe(false);
	});
});
