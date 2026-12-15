import type { GameDay } from './cutoff';
import type { GameDate } from './game-date';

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
