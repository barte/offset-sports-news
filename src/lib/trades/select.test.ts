import { describe, expect, it } from 'vitest';
import { computeCutoff, type GameDay } from '../core/cutoff';
import type { GameDate } from '../core/game-date';
import { blockbusterBadge, isBlockbuster, selectVisibleTrades } from './select';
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

describe('blockbusterBadge', () => {
	function withGets(a: string[], b: string[], playerCount: number): Trade {
		const item = (text: string): { text: string; player: boolean } => ({
			text,
			player: !/pick|round|future considerations|cash/i.test(text)
		});
		return {
			...trade('t', '2026-11-22', playerCount),
			sides: [
				{ team: 'MTL', gets: a.map(item) },
				{ team: 'DET', gets: b.map(item) }
			]
		};
	}

	it('counts players and picks', () => {
		const t = withGets(
			['forward A', 'a 3rd-round pick in the 2027 NHL Draft'],
			['forward B', 'goalie C', 'forward D', 'a conditional 1st-round pick', '7th round pick'],
			4
		);
		expect(blockbusterBadge(t)).toBe('★ 4 players · 3 picks');
	});

	it('says 1 pick', () => {
		expect(
			blockbusterBadge(withGets(['forward A', 'a 2nd-round pick'], ['forward B', 'forward C'], 3))
		).toBe('★ 3 players · 1 pick');
	});

	it('leaves out picks when there are none, and ignores future considerations and cash', () => {
		expect(
			blockbusterBadge(
				withGets(['forward A', 'future considerations'], ['forward B', 'forward C', 'cash'], 3)
			)
		).toBe('★ 3 players');
	});

	it('null below 3 players', () => {
		expect(
			blockbusterBadge(withGets(['forward A', 'a 1st-round pick'], ['forward B'], 2))
		).toBeNull();
		expect(blockbusterBadge(trade('u', '2026-11-22', null))).toBeNull();
	});
});
