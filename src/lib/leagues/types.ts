import type { GameDate } from '../core/game-date';

export interface LeagueConfig {
	id: string;
	name: string;
	/** IANA time zone in which the league's game dates are defined. */
	timeZone: string;
	/** Regular-season games per team, for "games left" in the playoff race. */
	regularSeasonGames: number;
}

export interface StandingsRow {
	teamAbbrev: string;
	teamName: string;
	teamCommonName: string;
	conference: string;
	conferenceName: string;
	division: string;
	divisionName: string;
	divisionRank: number;
	conferenceRank: number;
	wildCardRank: number;
	leagueRank: number;
	gamesPlayed: number;
	wins: number;
	losses: number;
	otLosses: number;
	points: number;
	pointPct: number;
	regulationWins: number;
	goalDiff: number;
	l10Wins: number;
	l10Losses: number;
	l10OtLosses: number;
	streakCode: string;
	streakCount: number;
}

export interface StandingsSnapshot {
	date: GameDate;
	rows: StandingsRow[];
}
