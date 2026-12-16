import { addDays, type GameDate } from '../core/game-date';
import { formatShortGameDate, formatWeekdayShortDate } from '../format';
import type { TradeSeason } from './types';

/** Days before the freeze's last trading day from which the freeze is announced. */
export const FREEZE_NOTICE_DAYS = 7;

export type TradeWindowStatus =
	| { kind: 'open'; deadline: GameDate; deadlineTimeText: string }
	| { kind: 'freezeAhead'; lastTradeDate: GameDate }
	| { kind: 'frozen'; tradesAllowedAgain: GameDate }
	| { kind: 'closed'; deadline: GameDate };

/**
 * The trade window as it stands after the games of the user's game day. Never uses today's date.
 * Null without a season config or before the window opens. The deadline day counts as closed, since
 * the deadline comes before that day's games, and the freeze's last trading day counts as frozen,
 * since the freeze starts that night. A closed window never names a reopening date: that would give
 * away how long the playoffs last.
 */
export function tradeWindowStatus(
	gameDay: GameDate,
	season: TradeSeason | null
): TradeWindowStatus | null {
	if (season === null || gameDay < season.opens) return null;
	if (gameDay >= season.deadline) return { kind: 'closed', deadline: season.deadline };
	const freeze = season.freeze;
	if (freeze !== null) {
		if (freeze.lastTradeDate <= gameDay && gameDay < freeze.tradesAllowedAgain) {
			return { kind: 'frozen', tradesAllowedAgain: freeze.tradesAllowedAgain };
		}
		if (
			addDays(freeze.lastTradeDate, -FREEZE_NOTICE_DAYS) <= gameDay &&
			gameDay < freeze.lastTradeDate
		) {
			return { kind: 'freezeAhead', lastTradeDate: freeze.lastTradeDate };
		}
	}
	return { kind: 'open', deadline: season.deadline, deadlineTimeText: season.deadlineTimeText };
}

export function tradeWindowText(status: TradeWindowStatus): string {
	switch (status.kind) {
		case 'open':
			return `Trade window open · closes ${formatWeekdayShortDate(status.deadline)}, ${status.deadlineTimeText}`;
		case 'freezeAhead':
			return `Trade window open · holiday roster freeze after ${formatShortGameDate(status.lastTradeDate)}`;
		case 'frozen':
			return `Holiday roster freeze · trades allowed again ${formatShortGameDate(status.tradesAllowedAgain)}`;
		case 'closed':
			return `Trade window closed since ${formatShortGameDate(status.deadline)} · reopens after the season`;
	}
}
