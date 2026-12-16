import { isGameDate } from '../core/game-date';
import { parseInstant } from '../core/instant';
import { isRecord } from '../core/is-record';
import type { Trade, TradeItem, TradeSide, TradesFile } from './types';

function isTradeItem(value: unknown): value is TradeItem {
	return isRecord(value) && typeof value.text === 'string' && typeof value.player === 'boolean';
}

function isTradeSide(value: unknown): value is TradeSide {
	return (
		isRecord(value) &&
		typeof value.team === 'string' &&
		Array.isArray(value.gets) &&
		(value.gets as unknown[]).every(isTradeItem)
	);
}

function hasValidSides(value: Record<string, unknown>): boolean {
	if (value.sides === null) return value.playerCount === null;
	return (
		Array.isArray(value.sides) &&
		value.sides.length === 2 &&
		(value.sides as unknown[]).every(isTradeSide) &&
		typeof value.playerCount === 'number' &&
		Number.isInteger(value.playerCount) &&
		value.playerCount >= 0
	);
}

export function isTrade(value: unknown): value is Trade {
	if (!isRecord(value)) return false;
	return (
		typeof value.id === 'string' &&
		value.id !== '' &&
		isGameDate(value.date) &&
		typeof value.text === 'string' &&
		typeof value.firstSeen === 'string' &&
		parseInstant(value.firstSeen) !== null &&
		hasValidSides(value)
	);
}

/** Null unless the file has a string generatedAt and a trades array; invalid trades are dropped. */
export function parseTradesFile(value: unknown): TradesFile | null {
	if (!isRecord(value)) return null;
	if (typeof value.generatedAt !== 'string' || !Array.isArray(value.trades)) return null;
	return { generatedAt: value.generatedAt, trades: (value.trades as unknown[]).filter(isTrade) };
}
