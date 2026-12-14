import { describe, expect, it } from 'vitest';
import type { GameDate } from '../core/game-date';
import type { GameDayPick, UpcomingGame } from '../core/games';
import {
	gamesToWatch,
	isInRace,
	raceStatuses,
	raceWindow,
	type GamesToWatch,
	type GamesToWatchInput,
	type RaceStatus
} from './nhl-race';
import type { StandingsRow, StandingsSnapshot } from './types';

const SEASON = 84;

function row(overrides: Partial<StandingsRow>): StandingsRow {
	return {
		teamAbbrev: 'AAA',
		teamName: 'Team',
		teamCommonName: 'Team',
		conference: 'E',
		conferenceName: 'Eastern',
		division: 'A',
		divisionName: 'Atlantic',
		divisionRank: 1,
		conferenceRank: 1,
		wildCardRank: 0,
		leagueRank: 1,
		gamesPlayed: 74,
		wins: 10,
		losses: 8,
		otLosses: 2,
		points: 22,
		pointPct: 0.55,
		regulationWins: 8,
		goalDiff: 0,
		l10Wins: 5,
		l10Losses: 4,
		l10OtLosses: 1,
		streakCode: 'W',
		streakCount: 1,
		...overrides
	};
}

/**
 * Synthetic conference: divisions "Metropolitan" (xM1..xM8) and "Atlantic" (xA1..xA8).
 * Wild-card order: xM4 (WC1), xM5 (WC2), xM6 (first team out), xM7, xM8, xA4..xA8.
 * Late season (74 of 84 played, window 6). Points: division top 3 100, WC1 83, WC2 80,
 * xM6 78, xM7 75, everyone else 50. So in the race: xM4 (5), xM5 (2), xM6 (2), xM7 (5).
 */
function conference(conf: string): StandingsRow[] {
	const rows: StandingsRow[] = [];
	const divisions = [
		{ abbrev: 'M', name: 'Metropolitan' },
		{ abbrev: 'A', name: 'Atlantic' }
	];
	const points: Record<string, number> = { M4: 83, M5: 80, M6: 78, M7: 75 };
	let wc = 1;
	for (const d of divisions) {
		for (let i = 1; i <= 8; i++) {
			const top = i <= 3;
			const key = `${d.abbrev}${i}`;
			rows.push(
				row({
					teamAbbrev: `${conf}${key}`,
					teamName: `${d.name} ${i}`,
					conference: conf,
					conferenceName: conf === 'E' ? 'Eastern' : 'Western',
					division: `${conf}${d.abbrev}`,
					divisionName: d.name,
					divisionRank: i,
					wildCardRank: top ? 0 : wc++,
					points: top ? 100 : (points[key] ?? 50)
				})
			);
		}
	}
	return rows;
}

/** Both conferences; overrides are keyed by the original abbreviation (e.g. EM4). */
function league(overrides: Record<string, Partial<StandingsRow>> = {}): StandingsSnapshot {
	const rows = [...conference('E'), ...conference('W')].map((r) =>
		overrides[r.teamAbbrev] ? { ...r, ...overrides[r.teamAbbrev] } : r
	);
	return { date: '2027-03-20' as GameDate, rows };
}

function g(id: number, away: string, home: string, start = '2027-03-21T23:00:00Z'): UpcomingGame {
	return {
		id,
		startTimeUTC: start,
		away: { abbrev: away, name: away },
		home: { abbrev: home, name: home }
	};
}

function day(...games: UpcomingGame[]): GameDayPick {
	return { kind: 'regular', games };
}

function input(over: Partial<GamesToWatchInput>): GamesToWatchInput {
	return {
		day: day(),
		standings: league(),
		followedTeams: [],
		racePicks: true,
		seasonGames: SEASON,
		...over
	};
}

function ready(result: GamesToWatch): Extract<GamesToWatch, { kind: 'ready' }> {
	if (result.kind !== 'ready') throw new Error(`expected ready, got ${result.kind}`);
	return result;
}

function raceIds(result: GamesToWatch): number[] {
	const { race } = ready(result);
	if (race.kind !== 'ready') throw new Error(`expected race ready, got ${race.kind}`);
	return race.games.map((game) => game.id);
}

function raceReasons(result: GamesToWatch): (string | null)[] {
	const { race } = ready(result);
	if (race.kind !== 'ready') throw new Error(`expected race ready, got ${race.kind}`);
	return race.games.map((game) => game.reason);
}

describe('raceWindow', () => {
	it.each([
		[50, 22],
		[20, 10],
		[10, 6],
		[3, 4],
		[1, 2],
		[0, 0]
	])('%i games left → %i points', (left, expected) => expect(raceWindow(left)).toBe(expected));
});

describe('raceStatuses', () => {
	const statuses = raceStatuses(
		league({ EM5: { points: 81 }, EM3: { points: 74 }, EM6: { gamesPlayed: 72 } })
	)!;

	it('measures an in team against the first team out', () =>
		expect(statuses.get('EM5')).toMatchObject({
			spot: 'WC2',
			inPlayoffSpot: true,
			distance: 3,
			behindOnPoints: false
		}));
	it('measures an out team against WC2', () =>
		expect(statuses.get('EM7')).toMatchObject({ spot: '', inPlayoffSpot: false, distance: 6 }));
	it('clamps a division team with fewer points than the first team out', () =>
		expect(statuses.get('EM3')).toMatchObject({
			spot: '3rd Metropolitan',
			inPlayoffSpot: true,
			distance: 0,
			behindOnPoints: true
		}));
	it('counts games in hand against the reference team', () => {
		expect(statuses.get('EM6')?.gamesInHand).toBe(2);
		expect(statuses.get('EM5')?.gamesInHand).toBe(-2);
	});
	it('returns null when either conference has no valid wild-card view', () =>
		expect(
			raceStatuses({
				date: '2027-03-20' as GameDate,
				rows: league().rows.filter((r) => r.teamAbbrev !== 'WA2')
			})
		).toBeNull());
});

describe('isInRace', () => {
	const status = (distance: number, gamesPlayed: number): RaceStatus => ({
		abbrev: 'AAA',
		conference: 'E',
		inPlayoffSpot: false,
		spot: '',
		distance,
		behindOnPoints: false,
		gamesPlayed,
		gamesInHand: 0
	});
	it('includes a team exactly at the window', () =>
		expect(isInRace(status(6, 74), SEASON)).toBe(true));
	it('excludes a team one point past the window', () =>
		expect(isInRace(status(7, 74), SEASON)).toBe(false));
	it.each([84, 85])('excludes a team with %i games played', (played) =>
		expect(isInRace(status(0, played), SEASON)).toBe(false)
	);
});

describe('gamesToWatch states', () => {
	it('asks the user to choose when nothing is chosen, even without a day', () =>
		expect(gamesToWatch(input({ racePicks: false, day: null }))).toEqual({
			kind: 'nothingChosen'
		}));
	it('is unavailable without the day file', () =>
		expect(gamesToWatch(input({ day: null }))).toEqual({ kind: 'unavailable' }));
	it('says when the day is too far ahead for its games to be published yet', () =>
		expect(gamesToWatch(input({ day: { kind: 'notYetPublished' } }))).toEqual({
			kind: 'notYetPublished'
		}));
	it('still asks the user to choose before a not-yet-published day', () =>
		expect(gamesToWatch(input({ racePicks: false, day: { kind: 'notYetPublished' } })).kind).toBe(
			'nothingChosen'
		));
	it('passes a non-regular-season day through', () =>
		expect(gamesToWatch(input({ day: { kind: 'notRegularSeason' } }))).toEqual({
			kind: 'notRegularSeason'
		}));
});

describe('gamesToWatch: your teams', () => {
	const games = day(
		g(2, 'EA8', 'EM5', '2027-03-22T01:00:00Z'),
		g(1, 'EA4', 'WA4', '2027-03-21T23:00:00Z'),
		g(3, 'EM6', 'WA5')
	);

	it('lists every followed game in start order', () =>
		expect(
			ready(gamesToWatch(input({ day: games, followedTeams: ['EM5', 'EA4'] }))).yourTeams.map(
				(game) => game.id
			)
		).toEqual([1, 2]));
	it('gives a reason only when a team is in the race, also with the switch off', () => {
		const result = ready(
			gamesToWatch(input({ day: games, followedTeams: ['EM5', 'EA4'], racePicks: false }))
		);
		expect(result.yourTeams.map((game) => game.reason)).toEqual([null, 'EM5: WC2, 2 pts clear']);
		expect(result.race).toEqual({ kind: 'off' });
	});
	it('keeps followed games without reasons when the standings are missing', () => {
		const on = ready(gamesToWatch(input({ day: games, followedTeams: ['EM5'], standings: null })));
		expect(on.yourTeams.map((game) => game.reason)).toEqual([null]);
		expect(on.race).toEqual({ kind: 'unavailable' });
		const off = ready(
			gamesToWatch(input({ day: games, followedTeams: ['EM5'], standings: null, racePicks: false }))
		);
		expect(off.race).toEqual({ kind: 'off' });
	});
	it('says whether any team is followed, so a day off can be mentioned', () => {
		const none = day(g(1, 'EA4', 'WA4'));
		expect(ready(gamesToWatch(input({ day: none, followedTeams: ['EM5'] }))).followsTeams).toBe(
			true
		);
		expect(ready(gamesToWatch(input({ day: none }))).followsTeams).toBe(false);
	});
	it('returns only id, start, teams and reason for every game', () => {
		const result = ready(gamesToWatch(input({ day: games, followedTeams: ['EM5'] })));
		const all = [...result.yourTeams, ...(result.race.kind === 'ready' ? result.race.games : [])];
		expect(all.length).toBeGreaterThan(1);
		for (const game of all) {
			expect(Object.keys(game).sort()).toEqual(['away', 'home', 'id', 'reason', 'startTimeUTC']);
		}
	});
});

describe('gamesToWatch: race ranking', () => {
	// Tier 1: A (EM5/EM6, 4), B (WM4/WM7, 10). Tier 2: D (WM6, 2), F (EM7, 5).
	// Tier 3: C (EM4/WM5, 7). No race team: E.
	const A = g(1, 'EM5', 'EM6');
	const B = g(2, 'WM4', 'WM7');
	const C = g(3, 'EM4', 'WM5');
	const D = g(4, 'WM6', 'EA8');
	const E = g(5, 'EA4', 'EM8');
	const F = g(6, 'EM7', 'WA5');

	it('orders tier 1, tier 2, tier 3 and drops games without a race team', () =>
		expect(raceIds(gamesToWatch(input({ day: day(E, C, D, A) })))).toEqual([1, 4, 3]));
	it('keeps only the top 3', () =>
		expect(raceIds(gamesToWatch(input({ day: day(F, E, D, C, B, A) })))).toEqual([1, 2, 4]));
	it('returns fewer when fewer qualify, and an empty list when none do', () => {
		expect(raceIds(gamesToWatch(input({ day: day(D, E) })))).toEqual([4]);
		expect(gamesToWatch(input({ day: day(E) }))).toEqual({
			kind: 'ready',
			followsTeams: false,
			yourTeams: [],
			race: { kind: 'ready', games: [] }
		});
	});
	it('ranks lower distance first, then earlier start, then lower id', () => {
		const late = g(7, 'WM6', 'EA5', '2027-03-22T02:00:00Z');
		const early = g(9, 'EM6', 'EA6', '2027-03-21T22:00:00Z');
		const sameStartHighId = g(8, 'WM5', 'EA7', '2027-03-22T02:00:00Z');
		const far = g(6, 'EM7', 'WA5', '2027-03-21T20:00:00Z');
		expect(raceIds(gamesToWatch(input({ day: day(far, late, sameStartHighId, early) })))).toEqual([
			9, 7, 8
		]);
	});
	it('never repeats a followed game in the race list', () =>
		expect(raceIds(gamesToWatch(input({ day: day(A, D), followedTeams: ['EM6'] })))).toEqual([4]));
	it('treats a team missing from the snapshot as not in the race', () =>
		expect(raceIds(gamesToWatch(input({ day: day(g(1, 'XXX', 'EA8')) })))).toEqual([]));
});

describe('gamesToWatch: reasons', () => {
	// EM4 → NYI (WC1), EM5 → DET (WC2), EM6 → CBJ (first out); WM6 → STL (out).
	const names = {
		EM4: { teamAbbrev: 'NYI' },
		EM5: { teamAbbrev: 'DET' },
		EM6: { teamAbbrev: 'CBJ' },
		WM6: { teamAbbrev: 'STL' }
	};
	const reasons = (
		games: UpcomingGame[],
		points: Record<string, Partial<StandingsRow>>
	): (string | null)[] => {
		const overrides: Record<string, Partial<StandingsRow>> = {};
		for (const [key, value] of Object.entries(names)) overrides[key] = { ...value, ...points[key] };
		for (const [key, value] of Object.entries(points)) overrides[key] ??= value;
		return raceReasons(gamesToWatch(input({ day: day(...games), standings: league(overrides) })));
	};
	const standard = { EM4: { points: 81 }, EM5: { points: 79 }, EM6: { points: 78 } };

	it('names a four-point game', () =>
		expect(reasons([g(1, 'NYI', 'CBJ')], standard)).toEqual([
			'Four-point game: NYI (WC1, 3 pts clear) vs CBJ (1 pt out)'
		]));
	it('names an out team in tier 2', () =>
		expect(reasons([g(1, 'CBJ', 'EA8')], standard)).toEqual(['CBJ: 1 pt out of a wild-card spot']));
	it('names an in team in tier 2', () =>
		expect(reasons([g(1, 'EA8', 'DET')], standard)).toEqual(['DET: WC2, 1 pt clear']));
	it('names both race teams in tier 3', () =>
		expect(
			reasons([g(1, 'NYI', 'STL')], { ...standard, WM5: { points: 80 }, WM6: { points: 78 } })
		).toEqual(['Both in the race: NYI (WC1, 3 pts clear) · STL (2 pts out)']));
	it('says level for an in team tied with the first team out', () =>
		expect(reasons([g(1, 'EA8', 'DET')], { ...standard, EM5: { points: 78 } })).toEqual([
			'DET: WC2, level with the first team out'
		]));
	it('says level for an out team tied with WC2', () =>
		expect(reasons([g(1, 'CBJ', 'EA8')], { ...standard, EM6: { points: 79 } })).toEqual([
			'CBJ: level with WC2'
		]));
	it('says behind for a division team below the first team out', () =>
		expect(reasons([g(1, 'EM3', 'EA8')], { ...standard, EM3: { points: 74 } })).toEqual([
			'EM3: 3rd Metropolitan, behind the first team out on points'
		]));
	it('adds games in hand at 2 but not at 1', () => {
		expect(
			reasons([g(1, 'NYI', 'CBJ')], { ...standard, EM6: { points: 78, gamesPlayed: 72 } })
		).toEqual(['Four-point game: NYI (WC1, 3 pts clear) vs CBJ (1 pt out, 2 games in hand)']);
		expect(
			reasons([g(1, 'CBJ', 'EA8')], { ...standard, EM6: { points: 78, gamesPlayed: 73 } })
		).toEqual(['CBJ: 1 pt out of a wild-card spot']);
	});
});
