import type { ParsedTrade, Trade } from '../../src/lib/trades/types';

function teamPair(trade: ParsedTrade): string | null {
	return trade.sides === null
		? null
		: `${trade.date}|${trade.sides[0].team}-${trade.sides[1].team}`;
}

/**
 * The trades on this run's page, in page order. A trade seen in an earlier run keeps its first
 * stored version (text, sides and firstSeen), since later edits can reveal results. New trades get
 * firstSeen = nowIso. Previous trades no longer on the page are dropped and returned as `removed`,
 * in previous-file order.
 *
 * A trade whose id changed (for example, its headline link was added or moved) is matched to a
 * previous trade with the same date and teams whose id is no longer on the page, and keeps that
 * trade's first version under the new id. A matched trade isn't removed.
 */
export function mergeTrades(
	previous: readonly Trade[],
	incoming: readonly ParsedTrade[],
	nowIso: string
): { trades: Trade[]; removed: Trade[] } {
	const byId = new Map(previous.map((trade) => [trade.id, trade]));
	const incomingIds = new Set(incoming.map((trade) => trade.id));
	const orphansByPair = new Map<string, Trade[]>();
	for (const trade of previous) {
		const pair = teamPair(trade);
		if (pair === null || incomingIds.has(trade.id)) continue;
		orphansByPair.set(pair, [...(orphansByPair.get(pair) ?? []), trade]);
	}
	const matched = new Set<Trade>();
	const trades = incoming.map((trade) => {
		const known = byId.get(trade.id);
		if (known !== undefined) return known;
		const pair = teamPair(trade);
		const orphan = pair === null ? undefined : orphansByPair.get(pair)?.shift();
		if (orphan === undefined) return { ...trade, firstSeen: nowIso };
		matched.add(orphan);
		return { ...orphan, id: trade.id };
	});
	const removed = previous.filter((trade) => !incomingIds.has(trade.id) && !matched.has(trade));
	return { trades, removed };
}
