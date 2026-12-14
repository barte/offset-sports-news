import { describe, expect, it } from 'vitest';
import type { GameDate } from '../../src/lib/core/game-date';
import { NHL_TEAM_COUNT, parseNhlStandings } from './nhl-standings';

const D = '2026-12-07' as GameDate;

function nhlStandingsRow(overrides: Record<string, unknown> = {}): Record<string, unknown> {
	return {
		date: D,
		conferenceAbbrev: 'W',
		conferenceName: 'Western',
		divisionAbbrev: 'C',
		divisionName: 'Central',
		divisionSequence: 1,
		conferenceSequence: 2,
		wildcardSequence: 0,
		leagueSequence: 7,
		teamAbbrev: { default: 'COL' },
		teamName: { default: 'Colorado Avalanche' },
		teamCommonName: { default: 'Avalanche' },
		gamesPlayed: 30,
		wins: 20,
		losses: 5,
		otLosses: 5,
		points: 45,
		pointPctg: 0.75,
		regulationWins: 17,
		goalDifferential: 22,
		l10Wins: 7,
		l10Losses: 2,
		l10OtLosses: 1,
		streakCode: 'W',
		streakCount: 3,
		...overrides
	};
}

function table(count = NHL_TEAM_COUNT, overrides: Record<string, unknown> = {}): unknown {
	return {
		wildCardIndicator: true,
		standings: Array.from({ length: count }, (_, i) =>
			nhlStandingsRow({ teamAbbrev: { default: `T${i}` }, ...overrides })
		)
	};
}

describe('parseNhlStandings', () => {
	it('parses 32 rows of standings for the requested date', () => {
		const snap = parseNhlStandings(table(), D)!;
		expect(snap.date).toBe(D);
		expect(snap.rows).toHaveLength(32);
		expect(snap.rows[0]).toEqual({
			teamAbbrev: 'T0',
			teamName: 'Colorado Avalanche',
			teamCommonName: 'Avalanche',
			conference: 'W',
			conferenceName: 'Western',
			division: 'C',
			divisionName: 'Central',
			divisionRank: 1,
			conferenceRank: 2,
			wildCardRank: 0,
			leagueRank: 7,
			gamesPlayed: 30,
			wins: 20,
			losses: 5,
			otLosses: 5,
			points: 45,
			pointPct: 0.75,
			regulationWins: 17,
			goalDiff: 22,
			l10Wins: 7,
			l10Losses: 2,
			l10OtLosses: 1,
			streakCode: 'W',
			streakCount: 3
		});
	});

	it('rejects the empty future-date response', () => {
		expect(parseNhlStandings({ wildCardIndicator: true, standings: [] }, D)).toBeNull();
	});

	it('rejects rows whose date differs from the requested date', () => {
		expect(parseNhlStandings(table(32, { date: '2026-12-08' }), D)).toBeNull();
	});

	it('rejects a table with 31 rows', () => {
		expect(parseNhlStandings(table(31), D)).toBeNull();
	});

	it('rejects a row without leagueSequence', () => {
		const t = table() as { standings: Record<string, unknown>[] };
		t.standings[3] = nhlStandingsRow({ leagueSequence: undefined });
		expect(parseNhlStandings(t, D)).toBeNull();
	});

	it('returns null when a row has no teamCommonName', () => {
		const t = table() as { standings: Record<string, unknown>[] };
		t.standings[2] = nhlStandingsRow({ teamCommonName: undefined });
		expect(parseNhlStandings(t, D)).toBeNull();
	});

	it('rejects a malformed row', () => {
		const t = table() as { standings: Record<string, unknown>[] };
		t.standings[5] = nhlStandingsRow({ points: '45' });
		expect(parseNhlStandings(t, D)).toBeNull();
	});

	it('rejects non-objects', () => {
		expect(parseNhlStandings(null, D)).toBeNull();
		expect(parseNhlStandings({ standings: 'x' }, D)).toBeNull();
	});
	it('rejects an array body', () =>
		expect(parseNhlStandings([], '2026-12-01' as GameDate)).toBeNull());
});
