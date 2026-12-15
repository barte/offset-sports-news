import type { StandingsRow } from './types';

/** Test-only: one valid standings row with the given fields overridden. */
export function row(overrides: Partial<StandingsRow>): StandingsRow {
	return {
		teamAbbrev: 'AAA',
		teamName: 'Team',
		teamCommonName: 'Team',
		conference: 'E',
		conferenceName: 'Eastern',
		division: 'A',
		divisionName: 'Atlantic',
		divisionRank: 1,
		conferenceRank: 1,
		wildCardRank: 0,
		leagueRank: 1,
		gamesPlayed: 20,
		wins: 10,
		losses: 8,
		otLosses: 2,
		points: 22,
		pointPct: 0.55,
		regulationWins: 8,
		goalDiff: 0,
		l10Wins: 5,
		l10Losses: 4,
		l10OtLosses: 1,
		streakCode: 'W',
		streakCount: 1,
		...overrides
	};
}
