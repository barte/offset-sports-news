import type { GameDay } from '../../src/lib/core/cutoff';
import type { Game } from '../../src/lib/core/data-files';
import type { GameDate } from '../../src/lib/core/game-date';
import type { LogoVariant } from '../../src/lib/leagues/logos';
import type { LeagueConfig, StandingsSnapshot } from '../../src/lib/leagues/types';
import type { ParsedTrade } from '../../src/lib/trades/types';

/** games null = game parsing failed, gameDays still valid. */
export interface LeagueSchedule {
	gameDays: GameDay[];
	games: Game[] | null;
}

export interface LeagueAdapter {
	readonly league: LeagueConfig;
	/** Null unless every date from..to is present in the responses (gap check). Never throws; failures are logged. */
	fetchSchedule(from: GameDate, to: GameDate): Promise<LeagueSchedule | null>;
	/** Null when unavailable or malformed. Never throws; failures are logged. */
	fetchStandings(date: GameDate): Promise<StandingsSnapshot | null>;
	/** Null when unavailable or not a valid SVG. Never throws; failures are logged. */
	fetchLogo(abbrev: string, variant: LogoVariant): Promise<string | null>;
	/** The season's trades in source order, newest first. Null when unavailable or none parse. Never throws; failures are logged. */
	fetchTrades(): Promise<ParsedTrade[] | null>;
}
