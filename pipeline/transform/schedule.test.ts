import { describe, expect, it } from 'vitest';
import type { GameDate } from '../../src/lib/core/game-date';
import { buildGameDays, scheduleWeekStarts } from './schedule';

const week = (days: { date: string; games: { startTimeUTC: string }[] }[]) => ({ gameWeek: days });

describe('scheduleWeekStarts', () => {
	it('covers back and ahead in 7-day steps', () =>
		expect(scheduleWeekStarts('2026-12-03' as GameDate, 30, 7)).toEqual([
			'2026-11-03',
			'2026-11-10',
			'2026-11-17',
			'2026-11-24',
			'2026-12-01',
			'2026-12-08'
		]));
});

describe('buildGameDays', () => {
	it('takes the earliest start per date and skips dates without games', () =>
		expect(
			buildGameDays([
				week([
					{
						date: '2026-12-01',
						games: [
							{ startTimeUTC: '2026-12-02T01:00:00Z' },
							{ startTimeUTC: '2026-12-02T00:00:00Z' }
						]
					},
					{ date: '2026-12-02', games: [] }
				])
			])
		).toEqual([{ gameDate: '2026-12-01', firstStartUTC: '2026-12-02T00:00:00Z' }]));

	it('returns null for a malformed response', () =>
		expect(buildGameDays([week([]), { nope: true }])).toBeNull());

	it('returns null for no responses', () => expect(buildGameDays([])).toBeNull());

	it('returns null when a response has an empty gameWeek', () =>
		expect(
			buildGameDays([
				week([{ date: '2026-12-01', games: [{ startTimeUTC: '2026-12-02T00:00:00Z' }] }]),
				week([])
			])
		).toBeNull());

	it('compares by parsed time, not string order, and keeps the original string', () =>
		expect(
			buildGameDays([
				week([
					{
						date: '2026-12-01',
						games: [
							{ startTimeUTC: '2026-12-02T00:00:00Z' },
							{ startTimeUTC: '2026-12-02T01:00:00+02:00' }
						]
					}
				])
			])
		).toEqual([{ gameDate: '2026-12-01', firstStartUTC: '2026-12-02T01:00:00+02:00' }]));

	it('merges the same date across responses and sorts ascending', () =>
		expect(
			buildGameDays([
				week([{ date: '2026-12-03', games: [{ startTimeUTC: '2026-12-04T00:00:00Z' }] }]),
				week([
					{ date: '2026-12-01', games: [{ startTimeUTC: '2026-12-02T00:00:00Z' }] },
					{ date: '2026-12-03', games: [{ startTimeUTC: '2026-12-03T23:00:00Z' }] }
				])
			])
		).toEqual([
			{ gameDate: '2026-12-01', firstStartUTC: '2026-12-02T00:00:00Z' },
			{ gameDate: '2026-12-03', firstStartUTC: '2026-12-03T23:00:00Z' }
		]));

	it.each([
		['bad date', { gameWeek: [{ date: '2026-02-31', games: [] }] }],
		['non-array games', { gameWeek: [{ date: '2026-12-01', games: 'x' }] }],
		[
			'bad start',
			{ gameWeek: [{ date: '2026-12-01', games: [{ startTimeUTC: '2026-12-02 00:00' }] }] }
		],
		['missing start', { gameWeek: [{ date: '2026-12-01', games: [{}] }] }],
		['non-object game', { gameWeek: [{ date: '2026-12-01', games: [null] }] }],
		['non-array gameWeek', { gameWeek: {} }],
		['null response', null]
	])('returns null for %s', (_name, response) => expect(buildGameDays([response])).toBeNull());
});
