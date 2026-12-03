import { describe, expect, it } from 'vitest';
import type { GameDate } from './game-date';
import {
	getCutoffGameDate,
	parseSettings,
	serializeSettings,
	withCutoff,
	withoutCutoff
} from './settings';

const valid =
	'{"version":1,"leagues":{"nhl":{"cutoffGameDate":"2026-12-02"}},"disabledSources":[]}';
const s = parseSettings(valid);

describe('settings', () => {
	it('parses valid settings', () =>
		expect(parseSettings(valid)?.leagues.nhl?.cutoffGameDate).toBe('2026-12-02'));
	it('round-trips', () =>
		expect(parseSettings(serializeSettings(parseSettings(valid)!))).toEqual(parseSettings(valid)));
	it('serializes byte for byte', () =>
		expect(serializeSettings(parseSettings(valid)!)).toBe(valid));
	it.each([
		null,
		'',
		'not json',
		'{"version":2,"leagues":{},"disabledSources":[]}',
		'{"version":1,"leagues":[],"disabledSources":[]}',
		'{"version":1,"leagues":{},"disabledSources":"x"}',
		'[]'
	])('rejects %s', (raw) => expect(parseSettings(raw)).toBeNull());
	it('drops league entries with an invalid date', () =>
		expect(
			parseSettings(
				'{"version":1,"leagues":{"nhl":{"cutoffGameDate":"2026-02-30"}},"disabledSources":[]}'
			)?.leagues.nhl
		).toBeUndefined());
	it('returns the cutoff when it is today or earlier', () =>
		expect(getCutoffGameDate(s, 'nhl', '2026-12-02' as GameDate)).toBe('2026-12-02'));
	it('treats a future cutoff as unset', () =>
		expect(getCutoffGameDate(s, 'nhl', '2026-12-01' as GameDate)).toBeNull());
	it('returns null for an unknown league', () =>
		expect(getCutoffGameDate(s, 'shl', '2026-12-02' as GameDate)).toBeNull());
	it('withCutoff creates settings from nothing', () =>
		expect(withCutoff(null, 'nhl', '2026-12-01' as GameDate)).toEqual({
			version: 1,
			leagues: { nhl: { cutoffGameDate: '2026-12-01' } },
			disabledSources: []
		}));
	it('withCutoff does not mutate its input', () => {
		withCutoff(s, 'nhl', '2026-11-30' as GameDate);
		expect(s?.leagues.nhl?.cutoffGameDate).toBe('2026-12-02');
	});
	it('withoutCutoff removes the league entry', () =>
		expect(withoutCutoff(s, 'nhl')?.leagues.nhl).toBeUndefined());
});
