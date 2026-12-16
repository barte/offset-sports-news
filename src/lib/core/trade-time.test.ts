import { describe, expect, it } from 'vitest';
import type { GameDate } from './game-date';
import { tradeTimestamp } from './trade-time';

const ET = 'America/New_York';
const at = (date: string): string | undefined =>
	tradeTimestamp(date as GameDate, ET)?.toISOString();

describe('tradeTimestamp', () => {
	it('start of next day in ET (winter)', () => {
		expect(at('2026-12-10')).toBe('2026-12-11T05:00:00.000Z');
	});

	it('summer', () => {
		expect(at('2026-07-01')).toBe('2026-07-02T04:00:00.000Z');
	});

	it('DST change days', () => {
		expect(at('2027-03-13')).toBe('2027-03-14T05:00:00.000Z');
		expect(at('2027-03-14')).toBe('2027-03-15T04:00:00.000Z');
		expect(at('2026-10-31')).toBe('2026-11-01T04:00:00.000Z');
		expect(at('2026-11-01')).toBe('2026-11-02T05:00:00.000Z');
	});

	it('year end', () => {
		expect(at('2026-12-31')).toBe('2027-01-01T05:00:00.000Z');
	});

	it('invalid date', () => {
		expect(tradeTimestamp('2026-02-30' as GameDate, ET)).toBeNull();
	});
});
