import type { GameDate } from '../core/game-date';

/** One thing a team receives in a trade: a player or a non-player (pick, cash, future considerations). */
export interface TradeItem {
	text: string;
	player: boolean;
}

export interface TradeSide {
	/** Team abbreviation, for example 'BUF'. */
	team: string;
	gets: TradeItem[];
}

export interface Trade {
	/** Stable across runs, so the first version can be kept. Never derived from the free text. */
	id: string;
	/** The trade date in the league's time zone. */
	date: GameDate;
	/** The source sentence as plain text. */
	text: string;
	/** Null when the line couldn't be split into two sides. */
	sides: [TradeSide, TradeSide] | null;
	/** Players in the whole trade; null exactly when sides is null. */
	playerCount: number | null;
	/** ISO instant when the pipeline first saw this trade. */
	firstSeen: string;
}

export type ParsedTrade = Omit<Trade, 'firstSeen'>;

export interface TradesFile {
	generatedAt: string;
	/** In page order, newest first. */
	trades: Trade[];
}

export interface TradeFreeze {
	/** The last day trades are allowed before the holiday roster freeze. */
	lastTradeDate: GameDate;
	/** The first day trades are allowed again after the freeze. */
	tradesAllowedAgain: GameDate;
}

/** A league's trade setup for one season, kept by hand once a year. */
export interface TradeSeason {
	/** The page listing the season's trades. */
	url: string;
	/** The calendar year the season starts in (July–December dates use it, January–June the next). */
	firstYear: number;
	opens: GameDate;
	deadline: GameDate;
	/** The deadline's time as published, for example '3 p.m. ET'. */
	deadlineTimeText: string;
	freeze: TradeFreeze | null;
}
