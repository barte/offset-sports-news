import { describe, expect, it } from 'vitest';
import type { GameDate } from '../../src/lib/core/game-date';
import type { ParsedTrade, Trade } from '../../src/lib/trades/types';
import { parseTradeEntries } from './nhl-trades';
import { mergeTrades } from './trades-merge';

const NOW = '2026-12-16T10:00:00.000Z';
const EARLIER = '2026-12-10T10:00:00.000Z';

function parsed(id: string, text = id): ParsedTrade {
	return { id, date: '2026-12-10' as GameDate, text, sides: null, playerCount: null };
}

function stored(id: string, text = id): Trade {
	return { ...parsed(id, text), firstSeen: EARLIER };
}

describe('mergeTrades', () => {
	it('new trades get firstSeen', () => {
		expect(mergeTrades([], [parsed('a')], NOW)).toEqual([{ ...parsed('a'), firstSeen: NOW }]);
	});

	it('keeps the first version', () => {
		const previous = stored('a', 'Original sentence.');
		const edited: ParsedTrade = {
			...parsed('a', 'Edited sentence, the pick became a 1st-rounder.'),
			sides: [
				{ team: 'BUF', gets: [{ text: 'x', player: true }] },
				{ team: 'NYR', gets: [{ text: 'y', player: true }] }
			],
			playerCount: 2
		};
		expect(mergeTrades([previous], [edited], NOW)).toEqual([previous]);
	});

	it('drops trades no longer listed', () => {
		expect(mergeTrades([stored('gone'), stored('a')], [parsed('a')], NOW)).toEqual([stored('a')]);
	});

	it('incoming order', () => {
		const result = mergeTrades([stored('b')], [parsed('a'), parsed('b'), parsed('c')], NOW);
		expect(result.map((t) => t.id)).toEqual(['a', 'b', 'c']);
		expect(result.map((t) => t.firstSeen)).toEqual([NOW, EARLIER, NOW]);
	});
});

describe('mergeTrades across runs', () => {
	const ODD_X = 'Something odd happened with X.';
	const ODD_Y = 'Something odd happened with Y.';
	const entry = (sentence: string): string => `**DECEMBER 10:** ${sentence}`;

	it('a new unlinked, unsplit trade above an old one on the same date keeps both', () => {
		const run1 = parseTradeEntries(`*Intro.*${entry(ODD_X)}`, 2026).trades;
		const stored1 = mergeTrades([], run1, EARLIER);
		const run2 = parseTradeEntries(`*Intro.*${entry(ODD_Y)}${entry(ODD_X)}`, 2026).trades;
		const stored2 = mergeTrades(stored1, run2, NOW);
		expect(stored2.map((t) => [t.text, t.firstSeen])).toEqual([
			[ODD_Y, NOW],
			[ODD_X, EARLIER]
		]);
	});

	it('keeps the first version when a trade gains a link', () => {
		const sides: Trade['sides'] = [
			{ team: 'BUF', gets: [{ text: 'forward A', player: true }] },
			{ team: 'NYR', gets: [{ text: 'forward B', player: true }] }
		];
		const previous: Trade = {
			id: '2026-12-10|BUF-NYR',
			date: '2026-12-10' as GameDate,
			text: 'Original sentence.',
			sides,
			playerCount: 2,
			firstSeen: EARLIER
		};
		const linked: ParsedTrade = {
			...previous,
			id: '2026-12-10|https://www.nhl.com/news/a',
			text: 'Edited sentence, the pick became a 1st-rounder.'
		};
		delete (linked as Partial<Trade>).firstSeen;
		expect(mergeTrades([previous], [linked], NOW)).toEqual([
			{ ...previous, id: '2026-12-10|https://www.nhl.com/news/a' }
		]);
	});

	it('a second trade between the same teams on the same date is new', () => {
		const sides: Trade['sides'] = [
			{ team: 'BUF', gets: [{ text: 'forward A', player: true }] },
			{ team: 'NYR', gets: [{ text: 'forward B', player: true }] }
		];
		const first: Trade = {
			id: '2026-12-10|https://www.nhl.com/news/a',
			date: '2026-12-10' as GameDate,
			text: 'First trade.',
			sides,
			playerCount: 2,
			firstSeen: EARLIER
		};
		const { firstSeen: _unused, ...firstParsed } = first;
		void _unused;
		const second: ParsedTrade = {
			...firstParsed,
			id: '2026-12-10|https://www.nhl.com/news/b',
			text: 'Second trade.'
		};
		expect(mergeTrades([first], [second, firstParsed], NOW)).toEqual([
			{ ...second, firstSeen: NOW },
			first
		]);
	});
});
