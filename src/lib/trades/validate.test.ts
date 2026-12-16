import { describe, expect, it } from 'vitest';
import { parseTradesFile } from './validate';

const split = {
	id: '2026-12-10|https://www.nhl.com/news/a',
	date: '2026-12-10',
	text: 'Buffalo Sabres acquire defenseman A from the New York Rangers for forward B.',
	sides: [
		{ team: 'BUF', gets: [{ text: 'defenseman A', player: true }] },
		{ team: 'NYR', gets: [{ text: 'forward B', player: true }] }
	],
	playerCount: 2,
	firstSeen: '2026-12-10T20:00:00.000Z'
};

const unsplit = {
	id: '2026-12-09|#0',
	date: '2026-12-09',
	text: 'Three teams trade things.',
	sides: null,
	playerCount: null,
	firstSeen: '2026-12-09T20:00:00.000Z'
};

describe('parseTradesFile', () => {
	it('accepts a split and an unsplit trade', () => {
		const file = { generatedAt: '2026-12-10T21:00:00.000Z', trades: [split, unsplit] };
		expect(parseTradesFile(file)).toEqual(file);
	});

	it('rejects a non-object or missing trades array', () => {
		expect(parseTradesFile(null)).toBeNull();
		expect(parseTradesFile([])).toBeNull();
		expect(parseTradesFile({ generatedAt: 'x' })).toBeNull();
	});

	it('drops invalid trades, keeps valid ones', () => {
		const bad = [
			{ ...split, id: 'a', date: '2026-13-01' },
			{ ...split, id: 'b', firstSeen: 'yesterday' },
			{ ...split, id: 'c', sides: [...split.sides, split.sides[0]] },
			{ ...split, id: 'd', playerCount: null },
			{ ...split, id: 'e', playerCount: -1 },
			{ ...split, id: '' },
			{ ...unsplit, id: 'f', playerCount: 2 },
			{ ...split, id: 'g', sides: [{ team: 'BUF', gets: [{ text: 'x' }] }, split.sides[1]] }
		];
		const file = { generatedAt: '2026-12-10T21:00:00.000Z', trades: [...bad, split] };
		expect(parseTradesFile(file)?.trades).toEqual([split]);
	});
});
