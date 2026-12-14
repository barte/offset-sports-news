import { describe, expect, it } from 'vitest';
import type { ScheduleFile } from '../leagues/types';
import type { GameDate } from './game-date';
import { cutoffFor, cutoffInstantFor, validGameDays } from './schedule-cutoff';

const schedule: ScheduleFile = {
	generatedAt: '2026-12-03T10:00:00.000Z',
	coverage: { from: '2026-11-03' as GameDate, to: '2026-12-10' as GameDate },
	gameDays: [
		{ gameDate: '2026-12-01' as GameDate, firstStartUTC: '2026-12-02T00:00:00Z' },
		{ gameDate: '2026-12-02' as GameDate, firstStartUTC: '2026-12-03T00:30:00Z' }
	]
};
const iso = (d: string, s: ScheduleFile | null): string =>
	cutoffInstantFor(d as GameDate, s).toISOString();

describe('cutoffInstantFor', () => {
	it('uses the schedule inside coverage', () =>
		expect(iso('2026-12-01', schedule)).toBe('2026-12-03T00:30:00.000Z'));
	it('falls back without a schedule', () =>
		expect(iso('2026-12-01', null)).toBe('2026-12-02T12:00:00.000Z'));
	it('falls back when D is before coverage', () =>
		expect(iso('2026-10-01', schedule)).toBe('2026-10-02T12:00:00.000Z'));
	it('falls back when D is at or after the coverage end', () =>
		expect(iso('2026-12-10', schedule)).toBe('2026-12-11T12:00:00.000Z'));
	it('ignores game days at or after the coverage end', () =>
		expect(
			iso('2026-12-09', {
				...schedule,
				gameDays: [{ gameDate: '2026-12-12' as GameDate, firstStartUTC: '2026-12-13T00:00:00Z' }]
			})
		).toBe('2026-12-10T12:00:00.000Z'));
	it('falls back when coverage dates are invalid', () =>
		expect(
			iso('2026-12-01', {
				...schedule,
				coverage: { from: 'x' as GameDate, to: '2026-12-10' as GameDate }
			})
		).toBe('2026-12-02T12:00:00.000Z'));
	it('falls back when coverage from is not before to', () =>
		expect(
			iso('2026-12-01', {
				...schedule,
				coverage: { from: '2026-12-10' as GameDate, to: '2026-12-10' as GameDate }
			})
		).toBe('2026-12-02T12:00:00.000Z'));

	const withDays = (gameDays: unknown): ScheduleFile =>
		({ ...schedule, gameDays }) as unknown as ScheduleFile;
	const good = { gameDate: '2026-12-02', firstStartUTC: '2026-12-03T00:30:00Z' };

	it.each([
		['bad gameDate entry', withDays([good, { gameDate: '2026-12-019', firstStartUTC: 'x' }])],
		['null entry', withDays([good, null])],
		['non-array gameDays', withDays('nope')],
		['non-string firstStartUTC', withDays([{ gameDate: '2026-12-02', firstStartUTC: 5 }])],
		['missing coverage', { ...schedule, coverage: undefined } as unknown as ScheduleFile],
		['null schedule contents', 42 as unknown as ScheduleFile]
	])('falls back entirely for %s', (_name, bad) =>
		expect(iso('2026-12-01', bad)).toBe('2026-12-02T12:00:00.000Z')
	);

	it('throws RangeError for an invalid D', () =>
		expect(() => cutoffInstantFor('2026-12-1' as GameDate, schedule)).toThrow(RangeError));

	it('ignores a game day exactly at the coverage end', () =>
		expect(
			iso('2026-12-09', {
				...schedule,
				gameDays: [{ gameDate: '2026-12-10' as GameDate, firstStartUTC: '2026-12-11T00:00:00Z' }]
			})
		).toBe('2026-12-10T12:00:00.000Z'));

	it('uses the schedule when D equals coverage from', () =>
		expect(
			iso('2026-11-03', {
				...schedule,
				gameDays: [{ gameDate: '2026-11-04' as GameDate, firstStartUTC: '2026-11-05T00:00:00Z' }]
			})
		).toBe('2026-11-05T00:00:00.000Z'));
});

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
		]
	])('returns %s', (_name, date, s, instant, nextGameDate) =>
		expect(at(date, s)).toEqual({ instant, nextGameDate })
	);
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
