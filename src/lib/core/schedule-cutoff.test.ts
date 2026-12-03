import { describe, expect, it } from 'vitest';
import type { ScheduleFile } from '../news/types';
import type { GameDate } from './game-date';
import { cutoffFor, cutoffInstantFor } from './schedule-cutoff';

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
	const at = (d: string, s: unknown): ReturnType<typeof cutoffFor> => cutoffFor(d as GameDate, s);
	it('returns the next game date inside coverage', () => {
		const result = at('2026-12-01', schedule);
		expect(result.nextGameDate).toBe('2026-12-02');
		expect(result.instant).toEqual(cutoffInstantFor('2026-12-01' as GameDate, schedule));
	});
	it('returns null for a null schedule', () => {
		const result = at('2026-12-01', null);
		expect(result.nextGameDate).toBeNull();
		expect(result.instant).toEqual(cutoffInstantFor('2026-12-01' as GameDate, null));
		expect(result.instant.toISOString()).toBe('2026-12-02T12:00:00.000Z');
	});
	it('returns null for D outside coverage', () => {
		const before = at('2026-10-01', schedule);
		expect(before.nextGameDate).toBeNull();
		expect(before.instant).toEqual(cutoffInstantFor('2026-10-01' as GameDate, schedule));
		const after = at('2026-12-10', schedule);
		expect(after.nextGameDate).toBeNull();
		expect(after.instant).toEqual(cutoffInstantFor('2026-12-10' as GameDate, schedule));
		expect(after.instant.toISOString()).toBe('2026-12-11T12:00:00.000Z');
	});
	it('returns null for a malformed schedule', () => {
		const result = at('2026-12-01', { coverage: 1 });
		expect(result.nextGameDate).toBeNull();
		expect(result.instant).toEqual(
			cutoffInstantFor('2026-12-01' as GameDate, { coverage: 1 } as unknown as ScheduleFile)
		);
	});
});
