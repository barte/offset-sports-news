import { describe, expect, it } from 'vitest';
import type { GameDate } from './game-date';
import {
	getCutoffGameDate,
	getWatchSettings,
	parseSettings,
	serializeSettings,
	settingsAfterRefresh,
	withCutoff,
	withFollowedTeam,
	withoutCutoff,
	withRacePicks,
	withSourceEnabled,
	type Settings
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

describe('watch settings', () => {
	const DEFAULTS = { followedTeams: [], racePicks: false };
	const withWatch = (watch: string): string =>
		`{"version":1,"leagues":{"nhl":{"cutoffGameDate":"2026-12-02"}},"disabledSources":["cbs"],"watch":${watch}}`;
	const watched: Settings = {
		version: 1,
		leagues: { nhl: { cutoffGameDate: '2026-12-02' as GameDate } },
		disabledSources: ['cbs'],
		watch: { nhl: { followedTeams: ['DET', 'VGK'], racePicks: true } }
	};

	it('keeps settings without watch unchanged', () => {
		expect(parseSettings(valid)?.watch).toBeUndefined();
		expect(serializeSettings(parseSettings(valid)!)).toBe(valid);
	});
	it('parses watch settings', () =>
		expect(
			getWatchSettings(
				parseSettings(withWatch('{"nhl":{"followedTeams":["VGK","DET"],"racePicks":true}}')),
				'nhl'
			)
		).toEqual({ followedTeams: ['DET', 'VGK'], racePicks: true }));
	it.each([
		['"x"', DEFAULTS],
		['[]', DEFAULTS],
		['{"nhl":"x"}', DEFAULTS],
		['{"nhl":{"followedTeams":"DET"}}', DEFAULTS],
		[
			'{"nhl":{"followedTeams":["DET","det","DETROIT",7,"DET"],"racePicks":"yes"}}',
			{ followedTeams: ['DET'], racePicks: false }
		]
	])('malformed watch %s keeps the cutoff', (watch, expected) => {
		const parsed = parseSettings(withWatch(watch));
		expect(parsed?.leagues.nhl?.cutoffGameDate).toBe('2026-12-02');
		expect(parsed?.disabledSources).toEqual(['cbs']);
		expect(getWatchSettings(parsed, 'nhl')).toEqual(expected);
	});
	it('returns the defaults for null settings and an unknown league', () => {
		expect(getWatchSettings(null, 'nhl')).toEqual(DEFAULTS);
		expect(getWatchSettings(watched, 'shl')).toEqual(DEFAULTS);
	});
	it('withFollowedTeam adds a team, sorted and unique', () => {
		const once = withFollowedTeam(watched, 'nhl', 'BOS', true);
		expect(getWatchSettings(once, 'nhl').followedTeams).toEqual(['BOS', 'DET', 'VGK']);
		expect(
			getWatchSettings(withFollowedTeam(once, 'nhl', 'BOS', true), 'nhl').followedTeams
		).toEqual(['BOS', 'DET', 'VGK']);
	});
	it('withFollowedTeam removes a team', () =>
		expect(
			getWatchSettings(withFollowedTeam(watched, 'nhl', 'DET', false), 'nhl').followedTeams
		).toEqual(['VGK']));
	it('withFollowedTeam creates settings without a cutoff from nothing', () =>
		expect(withFollowedTeam(null, 'nhl', 'DET', true)).toEqual({
			version: 1,
			leagues: {},
			disabledSources: [],
			watch: { nhl: { followedTeams: ['DET'], racePicks: false } }
		}));
	it('withRacePicks switches on and off and keeps the teams', () => {
		const off = withRacePicks(watched, 'nhl', false);
		expect(getWatchSettings(off, 'nhl')).toEqual({
			followedTeams: ['DET', 'VGK'],
			racePicks: false
		});
		expect(getWatchSettings(withRacePicks(off, 'nhl', true), 'nhl').racePicks).toBe(true);
	});
	it('every writer preserves watch', () => {
		expect(withCutoff(watched, 'nhl', '2026-12-01' as GameDate).watch).toEqual(watched.watch);
		expect(withoutCutoff(watched, 'nhl')?.watch).toEqual(watched.watch);
		expect(withSourceEnabled(watched, 'yahoo', false).watch).toEqual(watched.watch);
		for (const next of [
			withFollowedTeam(watched, 'nhl', 'BOS', true),
			withRacePicks(watched, 'nhl', false)
		]) {
			expect(next.leagues.nhl?.cutoffGameDate).toBe('2026-12-02');
			expect(next.disabledSources).toEqual(['cbs']);
		}
	});
	it('round-trips watch settings', () =>
		expect(parseSettings(serializeSettings(watched))).toEqual(watched));
	it('does not mutate its input', () => {
		withFollowedTeam(watched, 'nhl', 'BOS', true);
		withRacePicks(watched, 'nhl', false);
		expect(watched.watch).toEqual({ nhl: { followedTeams: ['DET', 'VGK'], racePicks: true } });
	});
});

describe('settingsAfterRefresh', () => {
	const A = withCutoff(null, 'nhl', '2026-12-10' as GameDate);
	const B = withCutoff(null, 'nhl', '2026-12-12' as GameDate);
	const base = { current: A, stored: B, unsaved: false, storedChanged: false, visible: true };

	it('takes the stored settings when the page is visible and the last change was saved', () =>
		expect(settingsAfterRefresh(base)).toBe(B));
	it('clears here when storage was cleared elsewhere and the last change was saved', () =>
		expect(settingsAfterRefresh({ ...base, stored: null })).toBeNull());
	it('keeps the current settings while the page is hidden', () =>
		expect(settingsAfterRefresh({ ...base, visible: false })).toBe(A));
	it('keeps a change that could not be saved when storage is empty', () =>
		expect(settingsAfterRefresh({ ...base, stored: null, unsaved: true })).toBe(A));
	it('keeps a change that could not be saved over older stored settings', () =>
		expect(settingsAfterRefresh({ ...base, unsaved: true })).toBe(A));
	it('keeps an unsaved change while the page is hidden', () =>
		expect(settingsAfterRefresh({ ...base, unsaved: true, visible: false })).toBe(A));
	it('takes storage over an unsaved change once another tab has written since', () => {
		const earlier = withCutoff(null, 'nhl', '2026-12-08' as GameDate);
		const later = withCutoff(null, 'nhl', '2026-12-12' as GameDate);
		expect(
			settingsAfterRefresh({
				...base,
				current: later,
				stored: earlier,
				unsaved: true,
				storedChanged: true
			})
		).toBe(earlier);
		expect(
			settingsAfterRefresh({
				...base,
				current: later,
				stored: null,
				unsaved: true,
				storedChanged: true
			})
		).toBeNull();
	});
	it('waits for a visible page before taking storage that changed since an unsaved change', () =>
		expect(
			settingsAfterRefresh({ ...base, unsaved: true, storedChanged: true, visible: false })
		).toBe(A));
});
