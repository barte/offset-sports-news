import { describe, expect, it } from 'vitest';
import type { GameDate } from './game-date';
import {
	getCutoffGameDate,
	parseSettings,
	serializeSettings,
	withCutoff,
	withoutCutoff,
	withSourceEnabled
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

describe('withSourceEnabled', () => {
	const SETTINGS_WITH_CUTOFF = s!;
	it('disables a source', () =>
		expect(withSourceEnabled(null, 'yahoo', false).disabledSources).toEqual(['yahoo']));
	it('re-enables a source', () =>
		expect(
			withSourceEnabled(withSourceEnabled(null, 'yahoo', false), 'yahoo', true).disabledSources
		).toEqual([]));
	it('keeps the list unique and sorted', () =>
		expect(
			withSourceEnabled(
				withSourceEnabled(withSourceEnabled(null, 'yahoo', false), 'cbs', false),
				'yahoo',
				false
			).disabledSources
		).toEqual(['cbs', 'yahoo']));
	it('does not touch leagues', () =>
		expect(withSourceEnabled(SETTINGS_WITH_CUTOFF, 'cbs', false).leagues).toEqual(
			SETTINGS_WITH_CUTOFF.leagues
		));
	it('returns valid settings with no cutoff from null, and round-trips', () => {
		const result = withSourceEnabled(null, 'cbs', false);
		expect(result).toEqual({ version: 1, leagues: {}, disabledSources: ['cbs'] });
		expect(parseSettings(serializeSettings(result))).toEqual(result);
		expect(Object.keys(result)).toEqual(['version', 'leagues', 'disabledSources']);
	});
	it('keeps unknown ids, sorting and deduplicating', () =>
		expect(
			withSourceEnabled(
				{ version: 1, leagues: {}, disabledSources: ['zzz-removed', 'cbs', 'cbs'] },
				'yahoo',
				false
			).disabledSources
		).toEqual(['cbs', 'yahoo', 'zzz-removed']));
	it('does not mutate its input', () => {
		const input = { version: 1 as const, leagues: {}, disabledSources: ['cbs'] };
		withSourceEnabled(input, 'yahoo', false);
		expect(input.disabledSources).toEqual(['cbs']);
	});
});
