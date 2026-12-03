import { describe, it, expect } from 'vitest';
import { addDays, isGameDate, todayInTimeZone, type GameDate } from './game-date';

describe('isGameDate', () => {
	it('accepts a real calendar date', () => expect(isGameDate('2026-12-02')).toBe(true));
	it.each(['2026-02-30', '2026-12-2', '', '2026/12/02', 20261202, null])('rejects %s', (v) =>
		expect(isGameDate(v)).toBe(false)
	);
});
describe('addDays', () => {
	it('crosses a year', () => expect(addDays('2026-12-31' as GameDate, 1)).toBe('2027-01-01'));
	it('is unaffected by DST', () => expect(addDays('2026-03-08' as GameDate, 1)).toBe('2026-03-09'));
});
describe('todayInTimeZone', () => {
	const ny = 'America/New_York';
	it('23:30 New York is still the previous day', () =>
		expect(todayInTimeZone(new Date('2026-12-03T04:30:00Z'), ny)).toBe('2026-12-02'));
	it('midnight New York starts the new day', () =>
		expect(todayInTimeZone(new Date('2026-12-03T05:00:00Z'), ny)).toBe('2026-12-03'));
	it('handles the EST side of spring-forward', () =>
		expect(todayInTimeZone(new Date('2026-03-08T04:59:00Z'), ny)).toBe('2026-03-07'));
	it('handles the EDT side of fall-back', () =>
		expect(todayInTimeZone(new Date('2026-11-01T04:30:00Z'), ny)).toBe('2026-11-01'));
});
