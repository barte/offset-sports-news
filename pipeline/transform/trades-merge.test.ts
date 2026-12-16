import { describe, expect, it } from 'vitest';
import type { GameDate } from '../../src/lib/core/game-date';
import type { ParsedTrade, Trade } from '../../src/lib/trades/types';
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
