import { describe, expect, it } from 'vitest';
import type { GameDate } from '../core/game-date';
import { NHL_TRADE_SEASON } from '../leagues/nhl-trades';
import { tradeWindowStatus, tradeWindowText } from './window';

const status = (d: string): ReturnType<typeof tradeWindowStatus> =>
	tradeWindowStatus(d as GameDate, NHL_TRADE_SEASON);
const text = (d: string): string | null => {
	const s = status(d);
	return s === null ? null : tradeWindowText(s);
};

describe('tradeWindowStatus', () => {
	it('null before the window opens', () => {
		expect(status('2026-06-30')).toBeNull();
		expect(tradeWindowStatus('2026-11-15' as GameDate, null)).toBeNull();
	});

	it('open', () => {
		expect(status('2026-07-01')?.kind).toBe('open');
		expect(status('2026-11-15')).toEqual({
			kind: 'open',
			deadline: '2027-03-01',
			deadlineTimeText: '3 p.m. ET'
		});
		expect(text('2026-11-15')).toBe('Trade window open · closes Mon, Mar 1, 3 p.m. ET');
	});

	it('freezeAhead', () => {
		expect(status('2026-12-12')?.kind).toBe('freezeAhead');
		expect(status('2026-12-18')?.kind).toBe('freezeAhead');
		expect(text('2026-12-12')).toBe('Trade window open · holiday roster freeze after Dec 19');
		expect(status('2026-12-11')?.kind).toBe('open');
	});

	it('frozen from the last trading day', () => {
		expect(status('2026-12-19')?.kind).toBe('frozen');
		expect(status('2026-12-27')?.kind).toBe('frozen');
		expect(text('2026-12-19')).toBe('Holiday roster freeze · trades allowed again Dec 28');
		expect(status('2026-12-28')?.kind).toBe('open');
	});

	it('closed on deadline day and after', () => {
		expect(status('2027-02-28')?.kind).toBe('open');
		expect(status('2027-03-01')?.kind).toBe('closed');
		expect(status('2027-06-15')?.kind).toBe('closed');
		expect(text('2027-03-01')).toBe('Trade window closed since Mar 1 · reopens after the season');
	});

	it('no freeze configured', () => {
		const season = { ...NHL_TRADE_SEASON, freeze: null };
		expect(tradeWindowStatus('2026-12-20' as GameDate, season)?.kind).toBe('open');
		expect(tradeWindowStatus('2026-12-15' as GameDate, season)?.kind).toBe('open');
	});
});
