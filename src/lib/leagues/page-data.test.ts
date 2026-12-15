import { describe, expect, it } from 'vitest';
import type { Game, GamesFile } from '../core/data-files';
import type { GameDate } from '../core/game-date';
import { loadWatchData, watchDataFor, type LoadJson, type WatchData } from './page-data';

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
