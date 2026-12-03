import { describe, expect, it } from 'vitest';
import { computeCutoffInstant, isVisible, type GameDay } from './cutoff';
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
