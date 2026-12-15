import type { GamesFile } from '../core/data-files';
import type { GameDate } from '../core/game-date';
import { upcomingDates, watchFileDates } from '../core/games';
import type { StandingsSnapshot } from './types';
import { parseDateIndex, parseGamesFile, parseStandingsSnapshot } from './validate';

/** Loads a data file by its path under the data root (e.g. `nhl/games/index.json`); null on any failure. */
export type LoadJson = (path: string) => Promise<unknown>;

export interface WatchData {
	cutoff: GameDate;
	nextGameDate: GameDate | null;
	/** The next game day's file; null when it is unknown, missing or invalid. */
	nextFile: GamesFile | null;
	standings: StandingsSnapshot | null;
	upcomingFiles: GamesFile[];
	upcomingOk: boolean;
}

async function loadGamesFile(
	leagueId: string,
	date: GameDate,
	loadJson: LoadJson
): Promise<GamesFile | null> {
	return parseGamesFile(await loadJson(`${leagueId}/games/${date}.json`), date);
}

/** Loads the Watch page's files for a cutoff; null once isCurrent says a newer load has started. */
export async function loadWatchData(
	leagueId: string,
	cutoff: GameDate,
	next: GameDate | null,
	loadJson: LoadJson,
	isCurrent: () => boolean
): Promise<WatchData | null> {
	const [indexValue, standingsValue] = await Promise.all([
		loadJson(`${leagueId}/games/index.json`),
		loadJson(`${leagueId}/standings/${cutoff}.json`)
	]);
	if (!isCurrent()) return null;
	const index = parseDateIndex(indexValue);
	const dates = watchFileDates(index, cutoff, next);
	const files = await Promise.all(dates.map((date) => loadGamesFile(leagueId, date, loadJson)));
	if (!isCurrent()) return null;
	const byDate = new Map(dates.map((date, i) => [date, files[i]]));
	const inRange = upcomingDates(index, cutoff).map((date) => byDate.get(date) ?? null);
	return {
		cutoff,
		nextGameDate: next,
		nextFile: next === null ? null : (byDate.get(next) ?? null),
		standings: parseStandingsSnapshot(standingsValue, cutoff),
		upcomingFiles: inRange.filter((file): file is GamesFile => file !== null),
		upcomingOk: index !== null && inRange.every((file) => file !== null)
	};
}

/** The loaded data only if it was loaded for the current cutoff and next game day, once the schedule is known. */
export function watchDataFor(
	loaded: WatchData | null,
	cutoff: GameDate | null,
	next: GameDate | null,
	scheduleDone: boolean
): WatchData | null {
	if (loaded === null || !scheduleDone) return null;
	return loaded.cutoff === cutoff && loaded.nextGameDate === next ? loaded : null;
}
