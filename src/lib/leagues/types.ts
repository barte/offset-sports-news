import type { GameDay } from '../core/cutoff';
import type { GameDate } from '../core/game-date';

export interface LeagueConfig {
	id: string;
	name: string;
	/** IANA time zone in which the league's game dates are defined. */
	timeZone: string;
	/** Regular-season games per team, for "games left" in the playoff race. */
	regularSeasonGames: number;
}

export interface ScheduleFile {
	generatedAt: string;
	coverage: { from: GameDate; to: GameDate };
	gameDays: GameDay[];
}

/** name is "<placeName> <commonName>", e.g. "Colorado Avalanche". */
export interface Team {
	abbrev: string;
	name: string;
}

export type GameStatus = 'final' | 'postponed' | 'other';
export type GameEnd = 'REG' | 'OT' | 'SO';

export interface Game {
	id: number;
	gameDate: GameDate;
	startTimeUTC: string;
	regularSeason: boolean;
	away: Team;
	home: Team;
	status: GameStatus;
	/** awayScore, homeScore and end are all non-null if and only if status is 'final'. */
	awayScore: number | null;
	homeScore: number | null;
	end: GameEnd | null;
}

export interface GamesFile {
	gameDate: GameDate;
	games: Game[];
}

export interface DateIndex {
	generatedAt: string;
	dates: GameDate[];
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
