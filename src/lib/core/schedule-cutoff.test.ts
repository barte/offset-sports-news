import { describe, expect, it } from 'vitest';
import type { ScheduleFile } from './data-files';
import type { GameDate } from './game-date';
import { cutoffFor, validGameDays } from './schedule-cutoff';

const schedule: ScheduleFile = {
	generatedAt: '2026-12-03T10:00:00.000Z',
	coverage: { from: '2026-11-03' as GameDate, to: '2026-12-10' as GameDate },
	gameDays: [
		{ gameDate: '2026-12-01' as GameDate, firstStartUTC: '2026-12-02T00:00:00Z' },
		{ gameDate: '2026-12-02' as GameDate, firstStartUTC: '2026-12-03T00:30:00Z' }
	]
};
describe('cutoffFor', () => {
	const at = (d: string, s: unknown): { instant: string; nextGameDate: GameDate | null } => {
		const result = cutoffFor(d as GameDate, s);
		return { instant: result.instant.toISOString(), nextGameDate: result.nextGameDate };
	};
	const withGameDays = (gameDays: unknown[]): unknown => ({ ...schedule, gameDays });

	it.each<[string, string, unknown, string, string | null]>([
		[
			'the next game date inside coverage',
			'2026-12-01',
			schedule,
			'2026-12-03T00:30:00.000Z',
			'2026-12-02'
		],
		[
			'the game date after a gap inside coverage',
			'2026-12-02',
			withGameDays([
				...schedule.gameDays,
				{ gameDate: '2026-12-05', firstStartUTC: '2026-12-06T00:00:00Z' }
			]),
			'2026-12-06T00:00:00.000Z',
			'2026-12-05'
		],
		['null for a null schedule', '2026-12-01', null, '2026-12-02T12:00:00.000Z', null],
		['null for D before coverage', '2026-10-01', schedule, '2026-10-02T12:00:00.000Z', null],
		['null for D at the coverage end', '2026-12-10', schedule, '2026-12-11T12:00:00.000Z', null],
		[
			'null for a game day after the coverage end',
			'2026-12-09',
			withGameDays([{ gameDate: '2026-12-12', firstStartUTC: '2026-12-13T00:00:00Z' }]),
			'2026-12-10T12:00:00.000Z',
			null
		],
		[
			'null for a game day exactly at the coverage end',
			'2026-12-09',
			withGameDays([{ gameDate: '2026-12-10', firstStartUTC: '2026-12-11T00:00:00Z' }]),
			'2026-12-10T12:00:00.000Z',
			null
		],
		[
			'null for a malformed schedule',
			'2026-12-01',
			{ coverage: 1 },
			'2026-12-02T12:00:00.000Z',
			null
		],
		[
			'null when one entry is malformed',
			'2026-12-01',
			withGameDays([...schedule.gameDays, null]),
			'2026-12-02T12:00:00.000Z',
			null
		],
		[
			'null when coverage dates are invalid',
			'2026-12-01',
			{ ...schedule, coverage: { from: 'x', to: '2026-12-10' } },
			'2026-12-02T12:00:00.000Z',
			null
		],
		[
			'null when coverage from is not before to',
			'2026-12-01',
			{ ...schedule, coverage: { from: '2026-12-10', to: '2026-12-10' } },
			'2026-12-02T12:00:00.000Z',
			null
		],
		[
			'the next game date when D equals coverage from',
			'2026-11-03',
			withGameDays([{ gameDate: '2026-11-04', firstStartUTC: '2026-11-05T00:00:00Z' }]),
			'2026-11-05T00:00:00.000Z',
			'2026-11-04'
		]
	])('returns %s', (_name, date, s, instant, nextGameDate) =>
		expect(at(date, s)).toEqual({ instant, nextGameDate })
	);

	const good = { gameDate: '2026-12-02', firstStartUTC: '2026-12-03T00:30:00Z' };
	it.each<[string, unknown]>([
		['bad gameDate entry', withGameDays([good, { gameDate: '2026-12-019', firstStartUTC: 'x' }])],
		['null entry', withGameDays([good, null])],
		['non-array gameDays', { ...schedule, gameDays: 'nope' }],
		['non-string firstStartUTC', withGameDays([{ gameDate: '2026-12-02', firstStartUTC: 5 }])],
		['missing coverage', { ...schedule, coverage: undefined }],
		['null schedule contents', 42]
	])('falls back entirely for %s', (_name, bad) =>
		expect(at('2026-12-01', bad)).toEqual({
			instant: '2026-12-02T12:00:00.000Z',
			nextGameDate: null
		})
	);

	it('throws RangeError for an invalid D', () =>
		expect(() => cutoffFor('2026-12-1' as GameDate, schedule)).toThrow(RangeError));
});

describe('validGameDays', () => {
	const good = {
		coverage: { from: '2026-10-01', to: '2027-04-30' },
		gameDays: [{ gameDate: '2026-12-09', firstStartUTC: '2026-12-10T00:00:00Z' }]
	};
	it('returns the game days of a well-formed schedule', () => {
		expect(validGameDays(good)).toEqual(good.gameDays);
	});
	it('returns null for null, non-array gameDays, null entries and bad dates', () => {
		expect(validGameDays(null)).toBeNull();
		expect(validGameDays({ ...good, gameDays: 'x' })).toBeNull();
		expect(validGameDays({ ...good, gameDays: [null] })).toBeNull();
		expect(
			validGameDays({
				...good,
				gameDays: [{ gameDate: 'garbage', firstStartUTC: '2026-12-10T00:00:00Z' }]
			})
		).toBeNull();
	});

	it('rejects an array schedule', () => expect(validGameDays([])).toBeNull());

	it('rejects an array coverage', () =>
		expect(validGameDays({ ...good, coverage: [] })).toBeNull());
});
