import { describe, expect, it } from 'vitest';
import { computeCutoff, type GameDay } from '../core/cutoff';
import type { GameDate } from '../core/game-date';
import { isBlockbuster, selectVisibleTrades } from './select';
import type { Trade } from './types';

const ET = 'America/New_York';

function trade(id: string, date: string, playerCount: number | null = null): Trade {
	return {
		id,
		date: date as GameDate,
		text: id,
		sides: null,
		playerCount,
		firstSeen: '2026-12-01T00:00:00.000Z'
	};
}

function day(gameDate: string, firstStartUTC: string): GameDay {
	return { gameDate: gameDate as GameDate, firstStartUTC };
}

const ids = (trades: Trade[]): string[] => trades.map((t) => t.id);

describe('selectVisibleTrades', () => {
	it('shows trades on the game day, hides the next game date', () => {
		const cutoff = computeCutoff('2026-12-10' as GameDate, [
			day('2026-12-11', '2026-12-12T00:00:00Z')
		]);
		const trades = [
			trade('next', '2026-12-11'),
			trade('day', '2026-12-10'),
			trade('before', '2026-12-09')
		];
		expect(ids(selectVisibleTrades(trades, cutoff.instant, ET))).toEqual(['day', 'before']);
	});

	it('shows an off day before the next game date', () => {
		const cutoff = computeCutoff('2026-12-10' as GameDate, [
			day('2026-12-12', '2026-12-12T17:00:00Z')
		]);
		const trades = [trade('next', '2026-12-12'), trade('off', '2026-12-11')];
		expect(ids(selectVisibleTrades(trades, cutoff.instant, ET))).toEqual(['off']);
	});

	it('fallback cutoff', () => {
		const cutoff = computeCutoff('2026-12-10' as GameDate, []);
		expect(cutoff.instant.toISOString()).toBe('2026-12-11T12:00:00.000Z');
		const trades = [trade('next', '2026-12-11'), trade('day', '2026-12-10')];
		expect(ids(selectVisibleTrades(trades, cutoff.instant, ET))).toEqual(['day']);
	});

	it('newest first, same date keeps file order', () => {
		const cutoff = computeCutoff('2026-12-10' as GameDate, []);
		const trades = [trade('a', '2026-12-01'), trade('b', '2026-12-05'), trade('c', '2026-12-05')];
		expect(ids(selectVisibleTrades(trades, cutoff.instant, ET))).toEqual(['b', 'c', 'a']);
	});

	it('repeated id', () => {
		const cutoff = computeCutoff('2026-12-10' as GameDate, []);
		const first = trade('x', '2026-12-01');
		const second = { ...trade('x', '2026-12-02'), text: 'second' };
		expect(selectVisibleTrades([first, second], cutoff.instant, ET)).toEqual([first]);
	});
});

describe('isBlockbuster', () => {
	it('needs 3 or more players', () => {
		expect(isBlockbuster(trade('a', '2026-12-01', 3))).toBe(true);
		expect(isBlockbuster(trade('b', '2026-12-01', 2))).toBe(false);
		expect(isBlockbuster(trade('c', '2026-12-01', null))).toBe(false);
	});
});
