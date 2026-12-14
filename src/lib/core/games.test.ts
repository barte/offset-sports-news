import { describe, expect, it } from 'vitest';
import type { Game, GamesFile, DateIndex } from '../leagues/types';
import type { GameDate } from './game-date';
import {
	DATA_WINDOW_DAYS,
	STEP_COOLDOWN_MS,
	canStepForward,
	UPCOMING_DAYS,
	isBeyondGamesData,
	isLoser,
	isOlderThanWindow,
	pickNextDay,
	pickResultsDate,
	resultsDates,
	selectGameDay,
	selectResults,
	selectUpcoming,
	stepForwardTarget,
	upcomingDates,
	watchFileDates
} from './games';

const gd = (s: string): GameDate => s as GameDate;
const D = gd('2026-12-07');

function index(dates: string[]): DateIndex {
	return { generatedAt: '2026-12-09T00:00:00Z', dates: dates.map(gd) };
}

function game(over: Partial<Game> & { id: number }): Game {
	return {
		gameDate: D,
		startTimeUTC: '2026-12-08T00:00:00Z',
		regularSeason: true,
		away: { abbrev: 'AAA', name: 'Alpha Aces' },
		home: { abbrev: 'BBB', name: 'Beta Bears' },
		status: 'final',
		awayScore: 3,
		homeScore: 2,
		end: 'REG',
		...over
	};
}

function file(date: string, games: Game[]): GamesFile {
	return { gameDate: gd(date), games };
}

const finalGame = game({ id: 1 });
const ppdGame = game({ id: 2, status: 'postponed', awayScore: null, homeScore: null, end: null });
const liveGame = game({ id: 3, status: 'other', awayScore: null, homeScore: null, end: null });

describe('results dates', () => {
	it('lists results dates up to and including D', () =>
		expect(resultsDates(index(['2026-12-05', '2026-12-07', '2026-12-08']), D)).toEqual([
			'2026-12-05',
			'2026-12-07'
		]));
	it('sorts ascending', () =>
		expect(resultsDates(index(['2026-12-07', '2026-12-05']), D)).toEqual([
			'2026-12-05',
			'2026-12-07'
		]));
	it('returns nothing for a missing or empty index', () => {
		expect(resultsDates(null, D)).toEqual([]);
		expect(resultsDates(index([]), D)).toEqual([]);
	});
	it('never picks a requested date after D', () =>
		expect(pickResultsDate('2026-12-08', ['2026-12-05', '2026-12-07'].map(gd))).toBe('2026-12-07'));
	it('picks a listed requested date', () =>
		expect(pickResultsDate('2026-12-05', ['2026-12-05', '2026-12-07'].map(gd))).toBe('2026-12-05'));
	it('picks the latest date <= D when D has no games', () =>
		expect(
			pickResultsDate(null, resultsDates(index(['2026-12-05', '2026-12-08']), gd('2026-12-06')))
		).toBe('2026-12-05'));
	it('returns null for no available dates', () =>
		expect(pickResultsDate('2026-12-05', [])).toBeNull());
	it('ignores an invalid requested date', () =>
		expect(pickResultsDate('garbage', ['2026-12-05', '2026-12-07'].map(gd))).toBe('2026-12-07'));
});

describe('selectResults', () => {
	it('returns null results for a file after D', () =>
		expect(selectResults(file('2026-12-08', [finalGame]), D)).toBeNull());
	it('shows scores only for final games', () =>
		expect(
			selectResults(file(D, [finalGame, ppdGame, liveGame]), D)!.map((g) => g.outcome.kind)
		).toEqual(['final', 'postponed', 'notFinal']));
	it('carries the score and end of a final game', () =>
		expect(selectResults(file(D, [game({ id: 1, end: 'SO' })]), D)![0].outcome).toEqual({
			kind: 'final',
			awayScore: 3,
			homeScore: 2,
			end: 'SO'
		}));
	it('keeps a late-night game on its NA game date', () => {
		const late = game({ id: 9, startTimeUTC: '2026-12-08T03:00:00Z' });
		expect(selectResults(file('2026-12-07', [late]), D)!.map((g) => g.id)).toEqual([9]);
	});
	it('drops a game whose own gameDate is not the file date', () => {
		const stray = game({ id: 5, gameDate: gd('2026-12-08') });
		expect(selectResults(file(D, [finalGame, stray]), D)!.map((g) => g.id)).toEqual([1]);
	});
	it('sorts by start time, then id', () => {
		const a = game({ id: 10, startTimeUTC: '2026-12-08T02:00:00Z' });
		const b = game({ id: 12, startTimeUTC: '2026-12-08T00:00:00Z' });
		const c = game({ id: 11, startTimeUTC: '2026-12-08T00:00:00Z' });
		expect(selectResults(file(D, [a, b, c]), D)!.map((g) => g.id)).toEqual([11, 12, 10]);
	});
	it('treats a final game without scores as not final', () => {
		const broken = game({ id: 7, awayScore: null });
		expect(selectResults(file(D, [broken]), D)![0].outcome).toEqual({ kind: 'notFinal' });
	});
	it('exposes no score keys on postponed or not-final outcomes', () => {
		const r = selectResults(file(D, [ppdGame, liveGame]), D)!;
		expect(Object.keys(r[0].outcome)).toEqual(['kind']);
		expect(Object.keys(r[1].outcome)).toEqual(['kind']);
	});
});

describe('upcoming', () => {
	it('upcoming covers D+1..D+7 only', () =>
		expect(
			upcomingDates(index(['2026-12-07', '2026-12-08', '2026-12-14', '2026-12-15']), D)
		).toEqual(['2026-12-08', '2026-12-14']));
	it('handles a null index', () => expect(upcomingDates(null, D)).toEqual([]));
	it('upcoming games carry only id, start and teams, even when the data has scores', () => {
		const [day] = selectUpcoming(
			[file('2026-12-08', [game({ id: 1, gameDate: gd('2026-12-08') })])],
			D
		);
		expect(Object.keys(day.games[0]).sort()).toEqual(['away', 'home', 'id', 'startTimeUTC']);
		expect(Object.keys(day.games[0].away).sort()).toEqual(['abbrev', 'name']);
		expect(Object.keys(day.games[0].home).sort()).toEqual(['abbrev', 'name']);
	});
	it('does not reuse the original team objects', () => {
		const g = game({ id: 1, gameDate: gd('2026-12-08') });
		const [day] = selectUpcoming([file('2026-12-08', [g])], D);
		expect(day.games[0].away).not.toBe(g.away);
	});
	it('upcoming excludes playoff and postponed games', () => {
		const po = game({ id: 1, gameDate: gd('2026-12-08'), regularSeason: false });
		const pp = game({ id: 2, gameDate: gd('2026-12-08'), status: 'postponed' });
		expect(selectUpcoming([file('2026-12-08', [po, pp])], D)).toEqual([]);
	});
	it('upcoming ignores a file dated D or earlier', () =>
		expect(
			selectUpcoming(
				[
					file('2026-12-07', [finalGame]),
					file('2026-12-06', [game({ id: 4, gameDate: gd('2026-12-06') })])
				],
				D
			)
		).toEqual([]));
	it('ignores files beyond D+7 and games whose own date is out of range', () => {
		const far = game({ id: 1, gameDate: gd('2026-12-15') });
		const stray = game({ id: 2, gameDate: gd('2026-12-07') });
		expect(selectUpcoming([file('2026-12-15', [far]), file('2026-12-08', [stray])], D)).toEqual([]);
	});
	it('includes D+7', () => {
		const g = game({ id: 1, gameDate: gd('2026-12-14') });
		expect(selectUpcoming([file('2026-12-14', [g])], D).map((d) => d.gameDate)).toEqual([
			'2026-12-14'
		]);
	});
	it('drops games with an unparseable start time', () => {
		const g = game({ id: 1, gameDate: gd('2026-12-08'), startTimeUTC: 'soon' });
		expect(selectUpcoming([file('2026-12-08', [g])], D)).toEqual([]);
	});
	it('sorts by date, then start, then id', () => {
		const mk = (id: number, date: string, start: string): Game =>
			game({ id, gameDate: gd(date), startTimeUTC: start });
		const days = selectUpcoming(
			[
				file('2026-12-09', [mk(5, '2026-12-09', '2026-12-10T00:00:00Z')]),
				file('2026-12-08', [
					mk(3, '2026-12-08', '2026-12-09T01:00:00Z'),
					mk(2, '2026-12-08', '2026-12-09T00:00:00Z'),
					mk(1, '2026-12-08', '2026-12-09T00:00:00Z')
				])
			],
			D
		);
		expect(days.map((d) => d.gameDate)).toEqual(['2026-12-08', '2026-12-09']);
		expect(days[0].games.map((g) => g.id)).toEqual([1, 2, 3]);
	});
});

describe('selectGameDay', () => {
	const day = gd('2026-12-08');
	const on = (over: Partial<Game> & { id: number }): Game => game({ gameDate: day, ...over });
	it('returns the regular games sorted by start then id, with only id, start and teams', () => {
		const pick = selectGameDay(
			file(day, [
				on({ id: 3, startTimeUTC: '2026-12-09T01:00:00Z' }),
				on({ id: 2, startTimeUTC: '2026-12-09T00:00:00Z' }),
				on({ id: 1, startTimeUTC: '2026-12-09T00:00:00Z' })
			])
		);
		expect(pick.kind).toBe('regular');
		if (pick.kind !== 'regular') return;
		expect(pick.games.map((g) => g.id)).toEqual([1, 2, 3]);
		expect(Object.keys(pick.games[0]).sort()).toEqual(['away', 'home', 'id', 'startTimeUTC']);
	});
	it('drops postponed games, invalid starts and games of another date', () =>
		expect(
			selectGameDay(
				file(day, [
					on({ id: 1, status: 'postponed' }),
					on({ id: 2, startTimeUTC: 'soon' }),
					game({ id: 3, gameDate: gd('2026-12-09') }),
					on({ id: 4 })
				])
			)
		).toEqual({ kind: 'regular', games: [expect.objectContaining({ id: 4 })] }));
	it('reports a day of only non-regular-season games', () =>
		expect(selectGameDay(file(day, [on({ id: 1, regularSeason: false })]))).toEqual({
			kind: 'notRegularSeason'
		}));
	it('keeps a day of only postponed regular games as an empty regular day', () =>
		expect(selectGameDay(file(day, [on({ id: 1, status: 'postponed' })]))).toEqual({
			kind: 'regular',
			games: []
		}));
});

describe('watchFileDates', () => {
	const idx = index(['2026-12-08', '2026-12-14', '2026-12-15', '2026-12-20']);
	it('adds a next game day beyond the upcoming range when the index has it', () =>
		expect(watchFileDates(idx, D, gd('2026-12-20'))).toEqual([
			'2026-12-08',
			'2026-12-14',
			'2026-12-20'
		]));
	it('does not add a next game day missing from the index', () =>
		expect(watchFileDates(idx, D, gd('2026-12-21'))).toEqual(['2026-12-08', '2026-12-14']));
	it('does not repeat a next game day inside the range', () =>
		expect(watchFileDates(idx, D, gd('2026-12-08'))).toEqual(['2026-12-08', '2026-12-14']));
	it('returns the range when the next game day is unknown', () =>
		expect(watchFileDates(idx, D, null)).toEqual(['2026-12-08', '2026-12-14']));
	it('returns nothing for a null index', () =>
		expect(watchFileDates(null, D, gd('2026-12-08'))).toEqual([]));
});

describe('isBeyondGamesData', () => {
	const today = gd('2026-12-14');
	it('is false up to today + 7, the last day the pipeline writes games for', () =>
		expect(isBeyondGamesData(gd('2026-12-21'), today)).toBe(false));
	it('is true from today + 8', () => expect(isBeyondGamesData(gd('2026-12-22'), today)).toBe(true));
});

describe('pickNextDay', () => {
	const today = gd('2026-12-14');
	it('selects the day from its file when the file exists', () =>
		expect(
			pickNextDay(
				file('2026-12-30', [game({ id: 1, gameDate: gd('2026-12-30') })]),
				gd('2026-12-30'),
				today
			)
		).toEqual({ kind: 'regular', games: [expect.objectContaining({ id: 1 })] }));
	it('is unavailable when the file is missing within the games data', () =>
		expect(pickNextDay(null, gd('2026-12-21'), today)).toBeNull());
	it('is not yet published when the day lies beyond the games data', () =>
		expect(pickNextDay(null, gd('2026-12-22'), today)).toEqual({ kind: 'notYetPublished' }));
	it('is unavailable when the next game day is unknown', () =>
		expect(pickNextDay(null, null, today)).toBeNull());
});

describe('stepForwardTarget', () => {
	const c = (next: string | null) => ({
		instant: new Date('2026-12-09T00:00:00Z'),
		nextGameDate: next === null ? null : gd(next)
	});
	it('steps forward to the next game date when it is today or earlier', () =>
		expect(stepForwardTarget(c('2026-12-08'), gd('2026-12-08'))).toBe('2026-12-08'));
	it('steps forward when the next date is in the past', () =>
		expect(stepForwardTarget(c('2026-12-07'), gd('2026-12-08'))).toBe('2026-12-07'));
	it('no step forward when the next date is in the future', () =>
		expect(stepForwardTarget(c('2026-12-09'), gd('2026-12-08'))).toBeNull());
	it('no step forward when the schedule is unknown', () =>
		expect(stepForwardTarget(c(null), gd('2026-12-08'))).toBeNull());
	it('no step forward without a cutoff', () =>
		expect(stepForwardTarget(null, gd('2026-12-08'))).toBeNull());
});

describe('isOlderThanWindow', () => {
	const today = gd('2026-12-09');
	it('today-30 is inside', () => expect(isOlderThanWindow(gd('2026-11-09'), today)).toBe(false));
	it('today-31 is outside', () => expect(isOlderThanWindow(gd('2026-11-08'), today)).toBe(true));
	it('exposes the window constants', () => {
		expect(DATA_WINDOW_DAYS).toBe(30);
		expect(UPCOMING_DAYS).toBe(7);
	});
});

describe('canStepForward', () => {
	it('allows the first step', () => expect(canStepForward(null, 5000)).toBe(true));
	it('blocks a step within the cooldown', () =>
		expect(canStepForward(1000, 1000 + STEP_COOLDOWN_MS - 1)).toBe(false));
	it('allows a step once the cooldown has passed', () =>
		expect(canStepForward(1000, 1000 + STEP_COOLDOWN_MS)).toBe(true));
	it('blocks a step when the clock went backwards', () =>
		expect(canStepForward(5000, 4000)).toBe(false));
});

describe('isLoser', () => {
	const final = (away: number, home: number) =>
		({ kind: 'final', awayScore: away, homeScore: home, end: 'REG' }) as const;
	it('marks the away team when it scored fewer', () => {
		expect(isLoser(final(2, 3), 'away')).toBe(true);
		expect(isLoser(final(2, 3), 'home')).toBe(false);
	});
	it('marks the home team when it scored fewer', () => {
		expect(isLoser(final(4, 1), 'home')).toBe(true);
		expect(isLoser(final(4, 1), 'away')).toBe(false);
	});
	it('marks neither on a tied score', () => {
		expect(isLoser(final(2, 2), 'away')).toBe(false);
		expect(isLoser(final(2, 2), 'home')).toBe(false);
	});
	it('marks neither when the game is postponed or not final', () => {
		for (const outcome of [{ kind: 'postponed' }, { kind: 'notFinal' }] as const)
			for (const side of ['away', 'home'] as const) expect(isLoser(outcome, side)).toBe(false);
	});
});
