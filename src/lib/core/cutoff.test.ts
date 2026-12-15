import { describe, expect, it } from 'vitest';
import { computeCutoff, computeCutoffInstant, isVisible, type GameDay } from './cutoff';
import type { GameDate } from './game-date';

const d = (s: string) => s as GameDate;
const days: GameDay[] = [
	{ gameDate: d('2026-12-01'), firstStartUTC: '2026-12-02T00:00:00Z' },
	{ gameDate: d('2026-12-02'), firstStartUTC: '2026-12-03T00:30:00Z' },
	{ gameDate: d('2026-12-03'), firstStartUTC: '2026-12-04T00:00:00Z' }
];
describe('computeCutoffInstant', () => {
	it('is the first puck drop of the next game day', () =>
		expect(computeCutoffInstant(d('2026-12-01'), days).toISOString()).toBe(
			'2026-12-03T00:30:00.000Z'
		));
	it('does not depend on input order', () =>
		expect(computeCutoffInstant(d('2026-12-01'), [...days].reverse()).toISOString()).toBe(
			'2026-12-03T00:30:00.000Z'
		));
	it('skips dates without games', () =>
		expect(
			computeCutoffInstant(d('2026-12-01'), [
				days[0],
				{ gameDate: d('2026-12-04'), firstStartUTC: '2026-12-05T00:00:00Z' }
			]).toISOString()
		).toBe('2026-12-05T00:00:00.000Z'));
	it('falls back to D+1 12:00 UTC when no later game day is known', () =>
		expect(computeCutoffInstant(d('2026-12-03'), days).toISOString()).toBe(
			'2026-12-04T12:00:00.000Z'
		));
	it('falls back when the next game day has an invalid start time', () =>
		expect(
			computeCutoffInstant(d('2026-12-01'), [
				{ gameDate: d('2026-12-02'), firstStartUTC: 'not-a-date' },
				{ gameDate: d('2026-12-03'), firstStartUTC: '2026-12-04T00:00:00Z' }
			]).toISOString()
		).toBe('2026-12-02T12:00:00.000Z'));
});
describe('isVisible', () => {
	const cutoff = new Date('2026-12-03T00:30:00Z');
	it('shows content strictly before the cutoff', () =>
		expect(isVisible(new Date('2026-12-03T00:29:59Z'), cutoff)).toBe(true));
	it('hides content exactly at the cutoff', () =>
		expect(isVisible(new Date('2026-12-03T00:30:00Z'), cutoff)).toBe(false));
	it('hides content after the cutoff', () =>
		expect(isVisible(new Date('2026-12-04T00:00:00Z'), cutoff)).toBe(false));
	it('hides content without a timestamp', () => expect(isVisible(null, cutoff)).toBe(false));
	it('hides content with an invalid timestamp', () =>
		expect(isVisible(new Date('nope'), cutoff)).toBe(false));
});

describe('computeCutoffInstant hardening', () => {
	const early = { gameDate: d('2026-12-02'), firstStartUTC: '2026-12-03T00:30:00Z' };
	const late = { gameDate: d('2026-12-02'), firstStartUTC: '2026-12-03T02:00:00Z' };
	const bad = { gameDate: d('2026-12-02'), firstStartUTC: 'not-a-date' };
	it('uses the earliest start among duplicate entries (late first)', () =>
		expect(computeCutoffInstant(d('2026-12-01'), [late, early]).toISOString()).toBe(
			'2026-12-03T00:30:00.000Z'
		));
	it('uses the earliest start among duplicate entries (early first)', () =>
		expect(computeCutoffInstant(d('2026-12-01'), [early, late]).toISOString()).toBe(
			'2026-12-03T00:30:00.000Z'
		));
	it('falls back when any duplicate entry is invalid (valid first)', () =>
		expect(computeCutoffInstant(d('2026-12-01'), [early, bad]).toISOString()).toBe(
			'2026-12-02T12:00:00.000Z'
		));
	it('falls back when any duplicate entry is invalid (invalid first)', () =>
		expect(computeCutoffInstant(d('2026-12-01'), [bad, early]).toISOString()).toBe(
			'2026-12-02T12:00:00.000Z'
		));
	it('falls back when the start has no zone suffix', () =>
		expect(
			computeCutoffInstant(d('2026-12-01'), [
				{ gameDate: d('2026-12-02'), firstStartUTC: '2026-12-03T00:30:00' }
			]).toISOString()
		).toBe('2026-12-02T12:00:00.000Z'));
	it('falls back when the start is a loose date format', () =>
		expect(
			computeCutoffInstant(d('2026-12-01'), [
				{ gameDate: d('2026-12-02'), firstStartUTC: 'Dec 3 2026' }
			]).toISOString()
		).toBe('2026-12-02T12:00:00.000Z'));
	it.each([
		['9999-12-31T00:00:00Z', '2026-12-02T12:00:00.000Z'],
		['2026-12-04T00:00:00Z', '2026-12-02T12:00:00.000Z'],
		['2026-12-03T12:00:00Z', '2026-12-03T12:00:00.000Z']
	])('bounds an implausibly late start %s to %s', (start, expected) =>
		expect(
			computeCutoffInstant(d('2026-12-01'), [
				{ gameDate: d('2026-12-02'), firstStartUTC: start }
			]).toISOString()
		).toBe(expected)
	);
	it('accepts an explicit offset', () =>
		expect(
			computeCutoffInstant(d('2026-12-01'), [
				{ gameDate: d('2026-12-02'), firstStartUTC: '2026-12-02T19:30:00-05:00' }
			]).toISOString()
		).toBe('2026-12-03T00:30:00.000Z'));
});

describe('computeCutoff', () => {
	const early: GameDay = { gameDate: d('2026-12-02'), firstStartUTC: '2026-12-03T00:30:00Z' };
	const late: GameDay = { gameDate: d('2026-12-02'), firstStartUTC: '2026-12-03T02:00:00Z' };
	const bad: GameDay = { gameDate: d('2026-12-02'), firstStartUTC: 'not-a-date' };
	const at = (
		date: string,
		gameDays: readonly GameDay[]
	): { instant: string; nextGameDate: GameDate | null } => {
		const result = computeCutoff(d(date), gameDays);
		return { instant: result.instant.toISOString(), nextGameDate: result.nextGameDate };
	};

	it.each<[string, string, readonly GameDay[], string, string | null]>([
		['the next game day', '2026-12-02', days, '2026-12-04T00:00:00.000Z', '2026-12-03'],
		[
			'the game day after a gap without games',
			'2026-12-01',
			[days[0], { gameDate: d('2026-12-04'), firstStartUTC: '2026-12-05T00:00:00Z' }],
			'2026-12-05T00:00:00.000Z',
			'2026-12-04'
		],
		[
			'the next game day when D has no games',
			'2026-11-30',
			days,
			'2026-12-02T00:00:00.000Z',
			'2026-12-01'
		],
		[
			'one date for duplicate entries (late first)',
			'2026-12-01',
			[late, early],
			'2026-12-03T00:30:00.000Z',
			'2026-12-02'
		],
		[
			'one date for duplicate entries (early first)',
			'2026-12-01',
			[early, late],
			'2026-12-03T00:30:00.000Z',
			'2026-12-02'
		],
		[
			'the game date, not the UTC date, for an evening start',
			'2026-12-01',
			[{ gameDate: d('2026-12-02'), firstStartUTC: '2026-12-02T19:30:00-05:00' }],
			'2026-12-03T00:30:00.000Z',
			'2026-12-02'
		],
		[
			'the next game day when the start is exactly at the plausibility bound',
			'2026-12-02',
			[{ gameDate: d('2026-12-03'), firstStartUTC: '2026-12-04T12:00:00Z' }],
			'2026-12-04T12:00:00.000Z',
			'2026-12-03'
		],
		['null with no later day', '2026-12-03', days, '2026-12-04T12:00:00.000Z', null],
		[
			'null with an invalid next start',
			'2026-12-02',
			[{ gameDate: d('2026-12-03'), firstStartUTC: '2026-12-04 00:00' }],
			'2026-12-03T12:00:00.000Z',
			null
		],
		[
			'null when any duplicate entry is invalid',
			'2026-12-01',
			[early, bad],
			'2026-12-02T12:00:00.000Z',
			null
		],
		[
			'null when the plausibility bound fails',
			'2026-12-02',
			[{ gameDate: d('2026-12-03'), firstStartUTC: '2026-12-04T12:00:01Z' }],
			'2026-12-03T12:00:00.000Z',
			null
		]
	])('reports %s', (_name, date, gameDays, instant, nextGameDate) =>
		expect(at(date, gameDays)).toEqual({ instant, nextGameDate })
	);

	it.each(['2026-12-1', '2026-02-30', '', '2026-12-01T00:00:00Z'])(
		'throws RangeError for the invalid D %j',
		(bad) => {
			expect(() => computeCutoff(d(bad), [])).toThrow(RangeError);
			expect(() => computeCutoff(d(bad), days)).toThrow(RangeError);
		}
	);
});
