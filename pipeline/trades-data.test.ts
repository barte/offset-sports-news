import { describe, expect, it } from 'vitest';
import type { GameDate } from '../src/lib/core/game-date';
import { nhl } from '../src/lib/leagues/nhl';
import type { ParsedTrade, Trade, TradesFile } from '../src/lib/trades/types';
import type { LeagueAdapter } from './adapters/league';
import { buildTradesFile } from './trades-data';

const NOW = new Date('2026-12-16T10:00:00.000Z');
const EARLIER = '2026-12-10T10:00:00.000Z';
const PATH = 'nhl/trades.json';

function parsed(id: string): ParsedTrade {
	return { id, date: '2026-12-10' as GameDate, text: id, sides: null, playerCount: null };
}

function stored(id: string): Trade {
	return { ...parsed(id), firstSeen: EARLIER };
}

function adapter(trades: ParsedTrade[] | null): LeagueAdapter {
	return {
		league: nhl,
		fetchSchedule: () => Promise.resolve(null),
		fetchStandings: () => Promise.resolve(null),
		fetchLogo: () => Promise.resolve(null),
		fetchTrades: () => Promise.resolve(trades)
	};
}

function deps(previous: Record<string, string> = {}): {
	readPrevious: (path: string) => Promise<string | null>;
	log: (m: string) => void;
	logged: string[];
} {
	const logged: string[] = [];
	return {
		logged,
		log: (m) => void logged.push(m),
		readPrevious: (path) => Promise.resolve(previous[path] ?? null)
	};
}

const previousFile = (trades: Trade[]): string =>
	JSON.stringify({ generatedAt: EARLIER, trades } satisfies TradesFile);

describe('buildTradesFile', () => {
	it('writes merged file when fetched', async () => {
		const d = deps({ [PATH]: previousFile([stored('a')]) });
		const result = await buildTradesFile(adapter([parsed('b'), parsed('a')]), d, NOW);
		expect(result.fetched).toBe(true);
		expect(JSON.parse(result.text!)).toEqual({
			generatedAt: NOW.toISOString(),
			trades: [
				{ ...parsed('b'), firstSeen: NOW.toISOString() },
				{ ...parsed('a'), firstSeen: EARLIER }
			]
		});
	});

	it('logs removed trades by id', async () => {
		const d = deps({ [PATH]: previousFile([stored('x'), stored('a'), stored('y')]) });
		await buildTradesFile(adapter([parsed('a')]), d, NOW);
		expect(d.logged).toContain('trades: removed 2 no longer on the page: x, y');
	});

	it('no removed line when nothing was removed', async () => {
		const d = deps({ [PATH]: previousFile([stored('a')]) });
		await buildTradesFile(adapter([parsed('a')]), d, NOW);
		expect(d.logged.some((m) => m.includes('removed'))).toBe(false);
	});

	it('no removed line when the fetch failed', async () => {
		const d = deps({ [PATH]: previousFile([stored('a')]) });
		await buildTradesFile(adapter(null), d, NOW);
		expect(d.logged.some((m) => m.includes('removed'))).toBe(false);
	});

	it('failed fetch republishes previous', async () => {
		const d = deps({ [PATH]: previousFile([stored('a')]) });
		const result = await buildTradesFile(adapter(null), d, NOW);
		expect(result.fetched).toBe(false);
		expect(JSON.parse(result.text!)).toEqual({ generatedAt: EARLIER, trades: [stored('a')] });
	});

	it('invalid previous and failed fetch', async () => {
		const d = deps({ [PATH]: '{bad' });
		expect(await buildTradesFile(adapter(null), d, NOW)).toEqual({ text: null, fetched: false });
		expect(d.logged.join('\n')).toMatch(/trades/);
	});

	it('no previous and failed fetch', async () => {
		const d = deps();
		expect(await buildTradesFile(adapter(null), d, NOW)).toEqual({ text: null, fetched: false });
	});

	it('no previous and fetched', async () => {
		const result = await buildTradesFile(adapter([parsed('a'), parsed('b')]), deps(), NOW);
		const file = JSON.parse(result.text!) as TradesFile;
		expect(file.trades.map((t) => t.firstSeen)).toEqual([NOW.toISOString(), NOW.toISOString()]);
	});

	it('drops invalid previous trades but keeps valid ones', async () => {
		const bad = { ...stored('x'), date: 'nope' };
		const d = deps({
			[PATH]: JSON.stringify({ generatedAt: EARLIER, trades: [bad, stored('a')] })
		});
		const result = await buildTradesFile(adapter(null), d, NOW);
		expect((JSON.parse(result.text!) as TradesFile).trades).toEqual([stored('a')]);
	});

	it('read error propagates', async () => {
		const d = {
			log: () => {},
			readPrevious: () => Promise.reject(new Error('network down'))
		};
		await expect(buildTradesFile(adapter([parsed('a')]), d, NOW)).rejects.toThrow('network down');
	});
});
