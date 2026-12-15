import { describe, expect, it } from 'vitest';
import type { Game, GamesFile } from '../core/data-files';
import type { GameDate } from '../core/game-date';
import {
	loadResultsData,
	loadWatchData,
	resultsDataFor,
	watchDataFor,
	type LoadJson,
	type ResultsData,
	type WatchData
} from './page-data';

const gd = (s: string): GameDate => s as GameDate;

function game(id: number, date: string): Game {
	return {
		id,
		gameDate: gd(date),
		startTimeUTC: `${date}T23:00:00Z`,
		regularSeason: true,
		away: { abbrev: 'AAA', name: 'Alpha Aces' },
		home: { abbrev: 'BBB', name: 'Beta Bears' },
		status: 'final',
		awayScore: 3,
		homeScore: 2,
		end: 'REG'
	};
}

function gamesFile(date: string, id: number): GamesFile {
	return { gameDate: gd(date), games: [game(id, date)] };
}

function index(dates: string[]): unknown {
	return { generatedAt: '2026-12-10T00:00:00Z', dates };
}

/** A LoadJson over fixed files that records every requested path; unknown paths load as null. */
function fakeLoad(files: Record<string, unknown>): { loadJson: LoadJson; paths: string[] } {
	const paths: string[] = [];
	const loadJson: LoadJson = (path) => {
		paths.push(path);
		return Promise.resolve(files[path] ?? null);
	};
	return { loadJson, paths };
}

/** isCurrent answers from the list in order, then true. */
function currentAnswers(...answers: boolean[]): () => boolean {
	return () => answers.shift() ?? true;
}

const always = (): boolean => true;
const CUTOFF = gd('2026-12-10');
const NEXT = gd('2026-12-11');

const watchFiles = {
	'nhl/games/index.json': index(['2026-12-09', '2026-12-11', '2026-12-12']),
	'nhl/games/2026-12-09.json': gamesFile('2026-12-09', 9),
	'nhl/games/2026-12-11.json': gamesFile('2026-12-11', 11),
	'nhl/games/2026-12-12.json': gamesFile('2026-12-12', 12)
};

/** One valid standings row; parseStandingsSnapshot needs at least one. */
const standingsRow = {
	teamAbbrev: 'AAA',
	teamName: 'Alpha Aces',
	teamCommonName: 'Aces',
	conference: 'W',
	conferenceName: 'Western',
	division: 'C',
	divisionName: 'Central',
	divisionRank: 1,
	conferenceRank: 1,
	wildCardRank: 0,
	leagueRank: 1,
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
	streakCount: 3
};

describe('loadWatchData', () => {
	it('loads the next day, the upcoming days and the standings', async () => {
		const { loadJson, paths } = fakeLoad(watchFiles);
		const data = await loadWatchData('nhl', CUTOFF, NEXT, loadJson, always);
		expect(data?.cutoff).toBe(CUTOFF);
		expect(data?.nextGameDate).toBe(NEXT);
		expect(data?.nextFile?.gameDate).toBe('2026-12-11');
		expect(data?.upcomingFiles.map((f) => f.gameDate)).toEqual(['2026-12-11', '2026-12-12']);
		expect(data?.upcomingOk).toBe(true);
		expect(data?.standings).toBeNull();
		expect(paths).toContain('nhl/standings/2026-12-10.json');
		expect(paths).not.toContain('nhl/games/2026-12-09.json');
	});

	it('parses the standings for the cutoff day', async () => {
		const { loadJson } = fakeLoad({
			...watchFiles,
			'nhl/standings/2026-12-10.json': { date: '2026-12-10', rows: [standingsRow] }
		});
		const data = await loadWatchData('nhl', CUTOFF, NEXT, loadJson, always);
		expect(data?.standings?.date).toBe('2026-12-10');
		expect(data?.standings?.rows.map((r) => r.teamAbbrev)).toEqual(['AAA']);
	});

	it('drops standings dated for another day', async () => {
		const { loadJson } = fakeLoad({
			...watchFiles,
			'nhl/standings/2026-12-10.json': { date: '2026-12-11', rows: [standingsRow] }
		});
		const data = await loadWatchData('nhl', CUTOFF, NEXT, loadJson, always);
		expect(data?.standings).toBeNull();
	});

	it('reports upcoming as unavailable without an index', async () => {
		const { loadJson, paths } = fakeLoad({});
		const data = await loadWatchData('nhl', CUTOFF, NEXT, loadJson, always);
		expect(data?.upcomingOk).toBe(false);
		expect(data?.upcomingFiles).toEqual([]);
		expect(data?.nextFile).toBeNull();
		expect(paths.filter((p) => p.startsWith('nhl/games/2026-'))).toEqual([]);
	});

	it('drops an invalid upcoming file and reports it', async () => {
		const { loadJson } = fakeLoad({
			...watchFiles,
			'nhl/games/2026-12-12.json': gamesFile('2026-12-13', 12)
		});
		const data = await loadWatchData('nhl', CUTOFF, NEXT, loadJson, always);
		expect(data?.upcomingFiles.map((f) => f.gameDate)).toEqual(['2026-12-11']);
		expect(data?.upcomingOk).toBe(false);
	});

	it('has no next file when the next day is unknown', async () => {
		const { loadJson } = fakeLoad(watchFiles);
		const data = await loadWatchData('nhl', CUTOFF, null, loadJson, always);
		expect(data?.nextFile).toBeNull();
		expect(data?.nextGameDate).toBeNull();
	});

	it('returns null when no longer current after the index', async () => {
		const { loadJson, paths } = fakeLoad(watchFiles);
		const data = await loadWatchData('nhl', CUTOFF, NEXT, loadJson, currentAnswers(false));
		expect(data).toBeNull();
		expect(paths.filter((p) => p.startsWith('nhl/games/2026-'))).toEqual([]);
	});

	it('returns null when no longer current after the files', async () => {
		const { loadJson } = fakeLoad(watchFiles);
		const data = await loadWatchData('nhl', CUTOFF, NEXT, loadJson, currentAnswers(true, false));
		expect(data).toBeNull();
	});
});

describe('watchDataFor', () => {
	const loaded: WatchData = {
		cutoff: CUTOFF,
		nextGameDate: NEXT,
		nextFile: null,
		standings: null,
		upcomingFiles: [],
		upcomingOk: true
	};

	it('returns the loaded data when it matches', () => {
		expect(watchDataFor(loaded, CUTOFF, NEXT, true)).toBe(loaded);
	});

	it.each([
		['nothing loaded', null, CUTOFF, NEXT, true],
		['schedule not done', loaded, CUTOFF, NEXT, false],
		['another cutoff', loaded, gd('2026-12-09'), NEXT, true],
		['no cutoff', loaded, null, NEXT, true],
		['another next day', loaded, CUTOFF, gd('2026-12-12'), true],
		['next day now unknown', loaded, CUTOFF, null, true]
	])('returns null for %s', (_name, data, cutoff, next, done) => {
		expect(watchDataFor(data, cutoff, next, done)).toBeNull();
	});

	it('matches an unknown next day to an unknown next day', () => {
		const noNext = { ...loaded, nextGameDate: null };
		expect(watchDataFor(noNext, CUTOFF, null, true)).toBe(noNext);
		expect(watchDataFor(noNext, CUTOFF, NEXT, true)).toBeNull();
	});
});

const resultsFiles = {
	'nhl/games/index.json': index(['2026-12-08', '2026-12-09', '2026-12-11']),
	'nhl/games/2026-12-08.json': gamesFile('2026-12-08', 8),
	'nhl/games/2026-12-09.json': gamesFile('2026-12-09', 9),
	'nhl/games/2026-12-11.json': gamesFile('2026-12-11', 11)
};

function dayPaths(paths: string[]): string[] {
	return paths.filter((p) => p.startsWith('nhl/games/2026-'));
}

describe('loadResultsData', () => {
	it('loads the latest day up to the cutoff by default', async () => {
		const { loadJson } = fakeLoad(resultsFiles);
		const data = await loadResultsData('nhl', CUTOFF, null, loadJson, always);
		expect(data?.cutoff).toBe(CUTOFF);
		expect(data?.requested).toBeNull();
		expect(data?.index?.dates).toEqual(['2026-12-08', '2026-12-09', '2026-12-11']);
		expect(data?.resultsFile?.gameDate).toBe('2026-12-09');
	});

	it('loads a requested day up to the cutoff', async () => {
		const { loadJson } = fakeLoad(resultsFiles);
		const data = await loadResultsData('nhl', CUTOFF, '2026-12-08', loadJson, always);
		expect(data?.requested).toBe('2026-12-08');
		expect(data?.resultsFile?.gameDate).toBe('2026-12-08');
	});

	it('never loads a requested date after the cutoff', async () => {
		const { loadJson, paths } = fakeLoad(resultsFiles);
		const data = await loadResultsData('nhl', CUTOFF, '2026-12-11', loadJson, always);
		expect(data?.resultsFile?.gameDate).toBe('2026-12-09');
		expect(paths).not.toContain('nhl/games/2026-12-11.json');
	});

	it('has no file without an index', async () => {
		const { loadJson, paths } = fakeLoad({});
		const data = await loadResultsData('nhl', CUTOFF, null, loadJson, always);
		expect(data?.index).toBeNull();
		expect(data?.resultsFile).toBeNull();
		expect(dayPaths(paths)).toEqual([]);
	});

	it('has no file without days up to the cutoff', async () => {
		const { loadJson, paths } = fakeLoad({ 'nhl/games/index.json': index(['2026-12-11']) });
		const data = await loadResultsData('nhl', CUTOFF, null, loadJson, always);
		expect(data?.index?.dates).toEqual(['2026-12-11']);
		expect(data?.resultsFile).toBeNull();
		expect(dayPaths(paths)).toEqual([]);
	});

	it('has no file when the day file is invalid', async () => {
		const { loadJson } = fakeLoad({
			...resultsFiles,
			'nhl/games/2026-12-09.json': gamesFile('2026-12-08', 9)
		});
		const data = await loadResultsData('nhl', CUTOFF, null, loadJson, always);
		expect(data?.resultsFile).toBeNull();
		expect(data?.index).not.toBeNull();
	});

	it('returns null when no longer current after the index', async () => {
		const { loadJson, paths } = fakeLoad(resultsFiles);
		const data = await loadResultsData('nhl', CUTOFF, null, loadJson, currentAnswers(false));
		expect(data).toBeNull();
		expect(dayPaths(paths)).toEqual([]);
	});

	it('returns null when no longer current after the file', async () => {
		const { loadJson } = fakeLoad(resultsFiles);
		const data = await loadResultsData('nhl', CUTOFF, null, loadJson, currentAnswers(true, false));
		expect(data).toBeNull();
	});
});

describe('resultsDataFor', () => {
	const loaded: ResultsData = { cutoff: CUTOFF, requested: null, index: null, resultsFile: null };

	it('returns the loaded data when it matches', () => {
		expect(resultsDataFor(loaded, CUTOFF, null)).toBe(loaded);
	});

	it.each([
		['nothing loaded', null, CUTOFF, null],
		['another cutoff', loaded, gd('2026-12-09'), null],
		['no cutoff', loaded, null, null],
		['another requested date', loaded, CUTOFF, '2026-12-08']
	])('returns null for %s', (_name, data, cutoff, requested) => {
		expect(resultsDataFor(data, cutoff, requested)).toBeNull();
	});
});
