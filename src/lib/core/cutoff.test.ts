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
	it('reports the next game date when the start comes from it', () => {
		const result = computeCutoff(d('2026-12-02'), days);
		expect(result.nextGameDate).toBe('2026-12-03');
		expect(result.instant).toEqual(computeCutoffInstant(d('2026-12-02'), days));
		expect(result.instant.toISOString()).toBe('2026-12-04T00:00:00.000Z');
	});
	it('reports null with no later day', () => {
		const result = computeCutoff(d('2026-12-03'), days);
		expect(result.nextGameDate).toBeNull();
		expect(result.instant).toEqual(computeCutoffInstant(d('2026-12-03'), days));
	});
	it('reports null with an invalid next start', () => {
		const bad: GameDay[] = [{ gameDate: d('2026-12-03'), firstStartUTC: '2026-12-04 00:00' }];
		const result = computeCutoff(d('2026-12-02'), bad);
		expect(result.nextGameDate).toBeNull();
		expect(result.instant).toEqual(computeCutoffInstant(d('2026-12-02'), bad));
		expect(result.instant.toISOString()).toBe('2026-12-03T12:00:00.000Z');
	});
	it('reports null when the plausibility bound fails', () => {
		const far: GameDay[] = [{ gameDate: d('2026-12-03'), firstStartUTC: '2026-12-05T12:00:01Z' }];
		const result = computeCutoff(d('2026-12-02'), far);
		expect(result.nextGameDate).toBeNull();
		expect(result.instant).toEqual(computeCutoffInstant(d('2026-12-02'), far));
	});
	it('matches computeCutoffInstant in the normal case', () =>
		expect(computeCutoff(d('2026-12-01'), days).instant).toEqual(
			computeCutoffInstant(d('2026-12-01'), days)
		));
});
