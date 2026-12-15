import { describe, expect, it } from 'vitest';
import type { GameDate } from '../core/game-date';
import { row } from './standings-fixtures.test-helper';
import { conferenceRows, inRankOrder, twoDivisions, type RankKey } from './standings-shape';
import type { StandingsRow, StandingsSnapshot } from './types';

const snap = (rows: StandingsRow[]): StandingsSnapshot => ({
	date: '2026-12-02' as GameDate,
	rows
});
const abbrevs = (rows: readonly StandingsRow[] | null): string[] | null =>
	rows === null ? null : rows.map((r) => r.teamAbbrev);

describe('conferenceRows', () => {
	const rows = [
		row({ teamAbbrev: 'E1', conference: 'E' }),
		row({ teamAbbrev: 'W1', conference: 'W' }),
		row({ teamAbbrev: 'E2', conference: 'E' })
	];

	it("returns only that conference's rows", () => {
		expect(abbrevs(conferenceRows(snap(rows), 'E'))).toEqual(['E1', 'E2']);
	});

	it('returns null for an unknown conference', () => {
		expect(conferenceRows(snap(rows), 'X')).toBeNull();
	});

	it('returns null for an empty snapshot', () => {
		expect(conferenceRows(snap([]), 'E')).toBeNull();
	});

	it('returns null when a team abbreviation repeats', () => {
		expect(conferenceRows(snap([...rows, row({ teamAbbrev: 'E1' })]), 'E')).toBeNull();
	});
});

describe('twoDivisions', () => {
	const a = (abbrev: string): StandingsRow =>
		row({ teamAbbrev: abbrev, division: 'A', divisionName: 'Atlantic' });
	const m = (abbrev: string): StandingsRow =>
		row({ teamAbbrev: abbrev, division: 'M', divisionName: 'Metropolitan' });
	const c = (abbrev: string): StandingsRow =>
		row({ teamAbbrev: abbrev, division: 'C', divisionName: 'Central' });

	it('returns two groups in first-seen order for two divisions', () => {
		const groups = twoDivisions([m('M1'), a('A1'), m('M2')]);
		expect(groups?.map(abbrevs)).toEqual([['M1', 'M2'], ['A1']]);
	});

	it('returns null for one division', () => {
		expect(twoDivisions([a('A1'), a('A2')])).toBeNull();
	});

	it('returns null for three divisions', () => {
		expect(twoDivisions([a('A1'), m('M1'), c('C1')])).toBeNull();
	});

	it('returns null when a group disagrees on divisionName', () => {
		expect(twoDivisions([a('A1'), { ...a('A2'), divisionName: 'Other' }, m('M1')])).toBeNull();
	});
});

describe('inRankOrder', () => {
	const KEYS: RankKey[] = ['divisionRank', 'conferenceRank', 'wildCardRank', 'leagueRank'];
	const ranked = (key: RankKey, ranks: number[]): StandingsRow[] =>
		ranks.map((rank, i) => row({ teamAbbrev: `T${i}`, [key]: rank }));

	it.each(KEYS)('sorts shuffled ranks 1..3 by %s', (key) => {
		const sorted = inRankOrder(ranked(key, [2, 3, 1]), key);
		expect(sorted?.map((r) => r[key])).toEqual([1, 2, 3]);
	});

	it.each(KEYS)('returns null for no rows (%s)', (key) => {
		expect(inRankOrder([], key)).toBeNull();
	});

	it.each(KEYS)('returns null for a duplicate %s', (key) => {
		expect(inRankOrder(ranked(key, [1, 1, 2]), key)).toBeNull();
	});

	it.each(KEYS)('returns null for a gap in %s', (key) => {
		expect(inRankOrder(ranked(key, [1, 2, 4]), key)).toBeNull();
	});

	it.each(KEYS)('returns null when %s does not start at 1', (key) => {
		expect(inRankOrder(ranked(key, [2, 3, 4]), key)).toBeNull();
	});
});
