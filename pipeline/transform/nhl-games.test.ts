import { describe, expect, it } from 'vitest';
import type { GameDate } from '../../src/lib/core/game-date';
import { parseNhlGames } from './nhl-games';

const D = '2026-12-07' as GameDate;
const NEXT = '2026-12-08' as GameDate;

function nhlGame(overrides: Record<string, unknown> = {}): Record<string, unknown> {
	return {
		id: 2026020500,
		gameType: 2,
		gameState: 'OFF',
		gameScheduleState: 'OK',
		startTimeUTC: '2026-12-08T00:00:00Z',
		awayTeam: {
			abbrev: 'COL',
			placeName: { default: 'Colorado' },
			commonName: { default: 'Avalanche' },
			score: 2
		},
		homeTeam: {
			abbrev: 'NYI',
			placeName: { default: 'New York' },
			commonName: { default: 'Islanders' },
			score: 1
		},
		gameOutcome: { lastPeriodType: 'SO' },
		...overrides
	};
}

function week(...days: [string, Record<string, unknown>[]][]): unknown {
	return { gameWeek: days.map(([date, games]) => ({ date, games })) };
}

describe('parseNhlGames', () => {
	it('maps a final shootout game with scores', () => {
		const game = parseNhlGames([week([D, [nhlGame()]])], D, D)![0];
		expect(game).toMatchObject({
			id: 2026020500,
			gameDate: D,
			status: 'final',
			awayScore: 2,
			homeScore: 1,
			end: 'SO',
			regularSeason: true,
			away: { abbrev: 'COL', name: 'Colorado Avalanche' },
			home: { abbrev: 'NYI', name: 'New York Islanders' }
		});
	});

	it('stores no score for an unplayed game', () => {
		const fut = nhlGame({
			gameState: 'FUT',
			gameOutcome: undefined,
			awayTeam: {
				abbrev: 'COL',
				placeName: { default: 'Colorado' },
				commonName: { default: 'Avalanche' }
			}
		});
		expect(parseNhlGames([week([D, [fut]])], D, D)![0]).toMatchObject({
			status: 'other',
			awayScore: null,
			homeScore: null,
			end: null
		});
	});

	it('drops scores of a live game', () => {
		const live = nhlGame({ gameState: 'LIVE', gameOutcome: undefined });
		expect(parseNhlGames([week([D, [live]])], D, D)![0]).toMatchObject({
			status: 'other',
			awayScore: null,
			homeScore: null,
			end: null
		});
	});

	it('marks PPD as postponed without scores', () => {
		const ppd = nhlGame({ gameState: 'FUT', gameScheduleState: 'PPD', gameOutcome: undefined });
		expect(parseNhlGames([week([D, [ppd]])], D, D)![0]).toMatchObject({
			status: 'postponed',
			awayScore: null,
			homeScore: null,
			end: null
		});
	});

	it('marks playoff games as not regular season', () => {
		expect(parseNhlGames([week([D, [nhlGame({ gameType: 3 })]])], D, D)![0].regularSeason).toBe(
			false
		);
	});

	it('keeps only games from..to', () => {
		const games = parseNhlGames(
			[
				week(
					['2026-12-06', [nhlGame({ id: 1 })]],
					[D, [nhlGame({ id: 2 })]],
					[NEXT, [nhlGame({ id: 3 })]]
				)
			],
			D,
			D
		);
		expect(games!.map((g) => g.id)).toEqual([2]);
	});

	it('returns null for a malformed game in range', () => {
		const bad = nhlGame({
			homeTeam: {
				placeName: { default: 'New York' },
				commonName: { default: 'Islanders' },
				score: 1
			}
		});
		expect(parseNhlGames([week([D, [bad]])], D, D)).toBeNull();
	});

	it('returns null for a final game without a known end', () => {
		expect(parseNhlGames([week([D, [nhlGame({ gameOutcome: {} })]])], D, D)).toBeNull();
	});

	it('returns null for a final game with a negative or fractional score', () => {
		const neg = nhlGame({
			awayTeam: {
				abbrev: 'COL',
				placeName: { default: 'C' },
				commonName: { default: 'A' },
				score: -1
			}
		});
		expect(parseNhlGames([week([D, [neg]])], D, D)).toBeNull();
	});

	it('returns null for a bad start time', () => {
		expect(parseNhlGames([week([D, [nhlGame({ startTimeUTC: 'soon' })]])], D, D)).toBeNull();
	});

	it('returns null for a malformed response', () => {
		expect(parseNhlGames([{ nope: true }], D, D)).toBeNull();
	});

	it('de-duplicates a game that appears in overlapping weeks', () => {
		const w = week([D, [nhlGame()]]);
		expect(parseNhlGames([w, w], D, D)).toHaveLength(1);
	});
	it('rejects an array response', () =>
		expect(parseNhlGames([[]], '2026-12-01' as GameDate, '2026-12-07' as GameDate)).toBeNull());
});
