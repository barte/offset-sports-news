import { compareStrings } from '../core/compare';
import { isVisible } from '../core/cutoff';
import { tradeTimestamp } from '../core/trade-time';
import type { Trade } from './types';

export const BLOCKBUSTER_MIN_PLAYERS = 3;

export function isBlockbuster(trade: Trade): boolean {
	return trade.playerCount !== null && trade.playerCount >= BLOCKBUSTER_MIN_PLAYERS;
}

/**
 * Trades the user may see: each trade's date must be over before the cutoff instant (see
 * tradeTimestamp). Keeps the first of any repeated id. Newest date first; trades on the same date
 * keep their file order.
 */
export function selectVisibleTrades(
	trades: readonly Trade[],
	cutoffInstant: Date,
	timeZone: string
): Trade[] {
	const seen = new Set<string>();
	const visible: Trade[] = [];
	for (const trade of trades) {
		if (seen.has(trade.id)) continue;
		seen.add(trade.id);
		if (isVisible(tradeTimestamp(trade.date, timeZone), cutoffInstant)) visible.push(trade);
	}
	// Array.prototype.sort is stable, so same-date trades keep their order.
	return visible.sort((a, b) => compareStrings(b.date, a.date));
}
