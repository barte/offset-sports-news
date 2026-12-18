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
		expect(mergeTrades([], [parsed('a')], NOW).trades).toEqual([
			{ ...parsed('a'), firstSeen: NOW }
		]);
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
		expect(mergeTrades([previous], [edited], NOW).trades).toEqual([previous]);
	});

	it('returns trades no longer listed as removed', () => {
		const result = mergeTrades([stored('gone'), stored('a')], [parsed('a')], NOW);
		expect(result.trades).toEqual([stored('a')]);
		expect(result.removed).toEqual([stored('gone')]);
	});

	it('nothing removed when every previous trade is listed', () => {
		expect(mergeTrades([stored('a')], [parsed('b'), parsed('a')], NOW).removed).toEqual([]);
	});

	it('incoming order', () => {
		const result = mergeTrades([stored('b')], [parsed('a'), parsed('b'), parsed('c')], NOW).trades;
		expect(result.map((t) => t.id)).toEqual(['a', 'b', 'c']);
		expect(result.map((t) => t.firstSeen)).toEqual([NOW, EARLIER, NOW]);
	});
});

describe('mergeTrades across runs', () => {
	const ODD_X = 'Something odd happened with X.';
	const ODD_Y = 'Something odd happened with Y.';
	const entry = (sentence: string): string => `**DECEMBER 10:** ${sentence}`;
	// A linked final entry, so the unlinked ones above it aren't the body's last.
	const LAST =
		'**DECEMBER 9:** Buffalo Sabres acquire forward Bo Smith from the New York Rangers for forward Al Jones. | **[H](https://www.nhl.com/news/z)**';

	it('a new unlinked, unsplit trade above an old one on the same date keeps both', () => {
		const run1 = parseTradeEntries(`*Intro.*${entry(ODD_X)}${LAST}`, 2026).trades;
		const stored1 = mergeTrades([], run1, EARLIER).trades;
		const run2 = parseTradeEntries(`*Intro.*${entry(ODD_Y)}${entry(ODD_X)}${LAST}`, 2026).trades;
		const stored2 = mergeTrades(stored1, run2, NOW).trades;
		expect(stored2.map((t) => [t.text, t.firstSeen])).toEqual([
			[ODD_Y, NOW],
			[ODD_X, EARLIER],
			[
				'Buffalo Sabres acquire forward Bo Smith from the New York Rangers for forward Al Jones.',
				EARLIER
			]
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
		const result = mergeTrades([previous], [linked], NOW);
		expect(result.trades).toEqual([{ ...previous, id: '2026-12-10|https://www.nhl.com/news/a' }]);
		expect(result.removed).toEqual([]);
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
		expect(mergeTrades([first], [second, firstParsed], NOW).trades).toEqual([
			{ ...second, firstSeen: NOW },
			first
		]);
	});
});
