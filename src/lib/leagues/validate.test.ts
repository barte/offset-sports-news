import { describe, expect, it } from 'vitest';
import type { GameDate } from '../core/game-date';
import { parseDateIndex, parseGamesFile, parseStandingsSnapshot } from './validate';

const D = '2026-12-07' as GameDate;

const finalGame = (overrides: Record<string, unknown> = {}): Record<string, unknown> => ({
	id: 1,
	gameDate: D,
	startTimeUTC: '2026-12-08T00:00:00Z',
	regularSeason: true,
	away: { abbrev: 'COL', name: 'Colorado Avalanche' },
	home: { abbrev: 'NYI', name: 'New York Islanders' },
	status: 'final',
	awayScore: 2,
	homeScore: 1,
	end: 'OT',
	...overrides
});

const row = (overrides: Record<string, unknown> = {}): Record<string, unknown> => ({
	teamAbbrev: 'COL',
	teamName: 'Colorado Avalanche',
	teamCommonName: 'Avalanche',
	conference: 'W',
	conferenceName: 'Western',
	division: 'C',
	divisionName: 'Central',
	divisionRank: 1,
	conferenceRank: 2,
	wildCardRank: 0,
	leagueRank: 3,
	gamesPlayed: 30,
	wins: 20,
	losses: 5,
	otLosses: 5,
	points: 45,
	pointPct: 0.75,
	regulationWins: 17,
	goalDiff: 22,
	l10Wins: 7,
	l10Losses: 2,
	l10OtLosses: 1,
	streakCode: 'W',
	streakCount: 3,
	...overrides
});

describe('parseGamesFile', () => {
	it('accepts a well-formed file', () => {
		expect(parseGamesFile({ gameDate: D, games: [finalGame()] }, D)?.games).toHaveLength(1);
	});

	it('rejects a file for another date', () => {
		expect(parseGamesFile({ gameDate: '2026-12-08', games: [] }, D)).toBeNull();
	});

	it('rejects a game with another gameDate', () => {
		expect(
			parseGamesFile({ gameDate: D, games: [finalGame({ gameDate: '2026-12-08' })] }, D)
		).toBeNull();
	});

	it('rejects a final game without scores and a non-final game with scores', () => {
		const noScore = finalGame({ awayScore: null });
		const leaked = finalGame({ status: 'other' });
		const leakedEnd = finalGame({ status: 'postponed', awayScore: null, homeScore: null });
		expect(parseGamesFile({ gameDate: D, games: [noScore] }, D)).toBeNull();
		expect(parseGamesFile({ gameDate: D, games: [leaked] }, D)).toBeNull();
		expect(parseGamesFile({ gameDate: D, games: [leakedEnd] }, D)).toBeNull();
	});

	it('accepts a non-final game with all nulls', () => {
		const g = finalGame({ status: 'other', awayScore: null, homeScore: null, end: null });
		expect(parseGamesFile({ gameDate: D, games: [g] }, D)).not.toBeNull();
	});

	it('rejects a file with duplicate game ids', () => {
		expect(parseGamesFile({ gameDate: D, games: [finalGame(), finalGame()] }, D)).toBeNull();
	});

	it('rejects malformed games and non-objects', () => {
		expect(parseGamesFile({ gameDate: D, games: [finalGame({ home: {} })] }, D)).toBeNull();
		expect(
			parseGamesFile({ gameDate: D, games: [finalGame({ startTimeUTC: 'x' })] }, D)
		).toBeNull();
		expect(parseGamesFile({ gameDate: D, games: [finalGame({ end: 'XX' })] }, D)).toBeNull();
		expect(parseGamesFile(null, D)).toBeNull();
	});
});

describe('parseStandingsSnapshot', () => {
	it('accepts a well-formed snapshot', () => {
		expect(parseStandingsSnapshot({ date: D, rows: [row()] }, D)?.rows).toHaveLength(1);
	});

	it('rejects another date and zero rows', () => {
		expect(parseStandingsSnapshot({ date: '2026-12-08', rows: [row()] }, D)).toBeNull();
		expect(parseStandingsSnapshot({ date: D, rows: [] }, D)).toBeNull();
	});

	it('rejects a malformed row', () => {
		expect(parseStandingsSnapshot({ date: D, rows: [row({ wins: 'x' })] }, D)).toBeNull();
	});

	it('rejects a standings row without leagueRank', () => {
		const rest = row();
		delete rest.leagueRank;
		expect(parseStandingsSnapshot({ date: D, rows: [rest] }, D)).toBeNull();
	});

	it('rejects a leagueRank that is not a positive integer', () => {
		for (const bad of [0, -1, 1.5, '3', null]) {
			expect(parseStandingsSnapshot({ date: D, rows: [row({ leagueRank: bad })] }, D)).toBeNull();
		}
	});

	it('rejects a standings row without teamCommonName', () => {
		const rest = row();
		delete rest.teamCommonName;
		expect(parseStandingsSnapshot({ date: D, rows: [rest] }, D)).toBeNull();
	});

	it('rejects an empty or non-string teamCommonName', () => {
		for (const bad of ['', null, 3]) {
			expect(
				parseStandingsSnapshot({ date: D, rows: [row({ teamCommonName: bad })] }, D)
			).toBeNull();
		}
	});
});

describe('parseDateIndex', () => {
	it('drops non-dates and sorts and de-duplicates', () => {
		expect(
			parseDateIndex({
				generatedAt: '2026-12-09T00:00:00Z',
				dates: ['2026-12-08', 'nope', '2026-12-06', '2026-12-08', 5, '2026-02-31']
			})
		).toEqual({ generatedAt: '2026-12-09T00:00:00Z', dates: ['2026-12-06', '2026-12-08'] });
	});

	it('rejects a malformed index', () => {
		expect(parseDateIndex({ dates: [] })).toBeNull();
		expect(parseDateIndex({ generatedAt: 'x', dates: 'no' })).toBeNull();
	});
});
