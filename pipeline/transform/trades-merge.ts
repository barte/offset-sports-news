import type { ParsedTrade, Trade } from '../../src/lib/trades/types';

/**
 * The trades on this run's page, in page order. A trade seen in an earlier run keeps its first
 * stored version (text, sides and firstSeen), since later edits can reveal results. New trades get
 * firstSeen = nowIso. Previous trades no longer on the page are dropped.
 */
export function mergeTrades(
	previous: readonly Trade[],
	incoming: readonly ParsedTrade[],
	nowIso: string
): Trade[] {
	const byId = new Map(previous.map((trade) => [trade.id, trade]));
	return incoming.map((trade) => byId.get(trade.id) ?? { ...trade, firstSeen: nowIso });
}
