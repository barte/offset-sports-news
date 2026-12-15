import type { GameDay } from '../src/lib/core/cutoff';
import type { DateIndex, Game, GamesFile, ScheduleFile } from '../src/lib/core/data-files';
import { DATA_WINDOW_DAYS, UPCOMING_DAYS } from '../src/lib/core/games';
import { addDays, todayInTimeZone, type GameDate } from '../src/lib/core/game-date';
import { isRecord } from '../src/lib/core/is-record';
import { isTeamAbbrev, logoPath, type LogoVariant } from '../src/lib/leagues/logos';
import type { StandingsSnapshot } from '../src/lib/leagues/types';
import {
	parseDateIndex,
	parseGamesFile,
	parseStandingsSnapshot
} from '../src/lib/leagues/validate';
import type { LeagueAdapter } from './adapters/league';
import { createFailureLimit } from './failure-limit';
import { tryParse } from './helpers';
import type { PipelineDeps } from './pipeline';
import { parseInstant } from '../src/lib/core/instant';
import { validGameDays } from '../src/lib/core/schedule-cutoff';
import { isFresh, isStandingsFinal } from './transform/freshness';
import { isSvgLogo, parseLogoIndex, type LogoIndex } from './transform/logo';
import { cropLogo } from './transform/svg-bounds';

/** A reused schedule or games set older than this is dropped. */
export const MAX_REUSE_AGE_MS = 24 * 3600 * 1000;
const DAYS_BACK = DATA_WINDOW_DAYS;
/** Upcoming correctness depends on this being at least UPCOMING_DAYS; Watch's isBeyondGamesData assumes it equals it. */
const DAYS_AHEAD = UPCOMING_DAYS;
/** Stop fetching standings or logos for the rest of a run after this many failures in a row. */
const MAX_CONSECUTIVE_FAILURES = 3;

type LeagueDeps = Pick<PipelineDeps, 'readPrevious' | 'log'>;

function groupByDate(games: readonly Game[]): Map<GameDate, Game[]> {
	const byDate = new Map<GameDate, Game[]>();
	for (const game of games) {
		const list = byDate.get(game.gameDate);
		if (list === undefined) byDate.set(game.gameDate, [game]);
		else list.push(game);
	}
	return byDate;
}

function inRange(date: GameDate, from: GameDate, to: GameDate): boolean {
	return date >= from && date <= to;
}

interface ScheduleResult {
	/** True when a schedule.json is written this run (new or reused). */
	written: boolean;
	/** True only when the schedule was fetched this run, not reused. */
	fetched: boolean;
	/** Game days to use for standings finality, or null when unknown. */
	gameDays: GameDay[] | null;
	games: Game[] | null;
}

async function writeSchedule(
	adapter: LeagueAdapter,
	deps: LeagueDeps,
	files: Map<string, string>,
	from: GameDate,
	to: GameDate,
	now: Date
): Promise<ScheduleResult> {
	const prefix = adapter.league.id;
	const path = `${prefix}/schedule.json`;
	const schedule = await adapter.fetchSchedule(from, to);
	if (schedule !== null) {
		const file: ScheduleFile = {
			generatedAt: now.toISOString(),
			coverage: { from, to },
			gameDays: schedule.gameDays
		};
		files.set(path, JSON.stringify(file));
		return { written: true, fetched: true, gameDays: schedule.gameDays, games: schedule.games };
	}
	const text = await deps.readPrevious(path);
	if (text === null) {
		deps.log('schedule: no previous schedule, omitting schedule.json');
		return { written: false, fetched: false, gameDays: null, games: null };
	}
	const previous = tryParse(text);
	if (!isRecord(previous)) {
		deps.log('schedule: previous schedule.json is invalid, omitting it');
		return { written: false, fetched: false, gameDays: null, games: null };
	}
	if (!isFresh(previous.generatedAt, now, MAX_REUSE_AGE_MS)) {
		deps.log('schedule: previous schedule.json is older than 24 hours, omitting it');
		return { written: false, fetched: false, gameDays: null, games: null };
	}
	deps.log('schedule: keeping the previous schedule.json');
	files.set(path, text);
	return { written: true, fetched: false, gameDays: validGameDays(previous), games: null };
}

interface PreviousIndex {
	/** False when there is no previous index file at all. */
	exists: boolean;
	/** Null when the file is missing or invalid. */
	index: DateIndex | null;
}

async function readPreviousIndex(deps: LeagueDeps, prefix: string): Promise<PreviousIndex> {
	const text = await deps.readPrevious(`${prefix}/index.json`);
	return { exists: text !== null, index: text === null ? null : parseDateIndex(tryParse(text)) };
}

interface PreviousDay<T> {
	text: string;
	raw: unknown;
	parsed: T;
}

/** Reads the previous day files listed in an index within from..to, in order; drops any that fail to parse. */
async function readPreviousDays<T>(
	deps: LeagueDeps,
	prefix: string,
	dates: readonly GameDate[],
	from: GameDate,
	to: GameDate,
	parse: (raw: unknown, date: GameDate) => T | null,
	onDrop: (date: GameDate) => void
): Promise<Map<GameDate, PreviousDay<T>>> {
	const days = new Map<GameDate, PreviousDay<T>>();
	for (const date of dates) {
		if (!inRange(date, from, to)) continue;
		const text = await deps.readPrevious(`${prefix}/${date}.json`);
		const raw = text === null ? undefined : tryParse(text);
		const parsed = text === null ? null : parse(raw, date);
		if (text === null || parsed === null) {
			onDrop(date);
			continue;
		}
		days.set(date, { text, raw, parsed });
	}
	return days;
}

/** Writes the games files and returns the games written (fresh, or reused from the previous run). */
async function writeGames(
	adapter: LeagueAdapter,
	deps: LeagueDeps,
	files: Map<string, string>,
	games: readonly Game[] | null,
	from: GameDate,
	to: GameDate,
	now: Date
): Promise<Game[]> {
	const prefix = `${adapter.league.id}/games`;
	if (games !== null) {
		const byDate = groupByDate(games);
		const dates = [...byDate.keys()].filter((d) => inRange(d, from, to)).sort();
		for (const date of dates) {
			const file: GamesFile = { gameDate: date, games: byDate.get(date)! };
			files.set(`${prefix}/${date}.json`, JSON.stringify(file));
		}
		if (dates.length > 0) {
			const index: DateIndex = { generatedAt: now.toISOString(), dates };
			files.set(`${prefix}/index.json`, JSON.stringify(index));
		}
		return dates.flatMap((date) => byDate.get(date)!);
	}
	const { exists, index } = await readPreviousIndex(deps, prefix);
	if (!exists) return [];
	if (index === null || !isFresh(index.generatedAt, now, MAX_REUSE_AGE_MS)) {
		deps.log('games: previous games data is missing, invalid or older than 24 hours, omitting it');
		return [];
	}
	const kept = await readPreviousDays(deps, prefix, index.dates, from, to, parseGamesFile, (date) =>
		deps.log(`games: previous file for ${date} is missing or invalid, dropping it`)
	);
	for (const [date, { text }] of kept) files.set(`${prefix}/${date}.json`, text);
	if (kept.size > 0) {
		// Keep the old generatedAt so reuse cannot extend the 24-hour window.
		const reused: DateIndex = { generatedAt: index.generatedAt, dates: [...kept.keys()] };
		files.set(`${prefix}/index.json`, JSON.stringify(reused));
	}
	return [...kept.values()].flatMap(({ parsed }) => parsed.games);
}

interface StandingsResult {
	/** The newest snapshot written, or null when none was. */
	newest: StandingsSnapshot | null;
	/** Dates fetched successfully this run. */
	fetched: number;
}

/** Writes the standings files, fetching what isn't final yet. */
async function writeStandings(
	adapter: LeagueAdapter,
	deps: LeagueDeps,
	files: Map<string, string>,
	gameDays: readonly GameDay[] | null,
	today: GameDate,
	now: Date
): Promise<StandingsResult> {
	const prefix = `${adapter.league.id}/standings`;
	const from = addDays(today, -DAYS_BACK);
	const { index } = await readPreviousIndex(deps, prefix);
	const previousDays =
		index === null
			? new Map<GameDate, PreviousDay<StandingsSnapshot>>()
			: await readPreviousDays(
					deps,
					prefix,
					index.dates,
					from,
					today,
					parseStandingsSnapshot,
					(date) =>
						deps.log(`standings: previous file for ${date} is missing or invalid, ignoring it`)
				);
	const kept: GameDate[] = [];
	let newest: StandingsSnapshot | null = null;
	let attempted = 0;
	let succeeded = 0;
	const limit = createFailureLimit(MAX_CONSECUTIVE_FAILURES, () =>
		deps.log(
			`standings: ${MAX_CONSECUTIVE_FAILURES} consecutive fetch failures, skipping remaining fetches this run`
		)
	);
	for (let date = from; date <= today; date = addDays(date, 1)) {
		const previous = previousDays.get(date);
		if (previous !== undefined && isStandingsFinal(date, gameDays, fetchedAtOf(previous.raw))) {
			files.set(`${prefix}/${date}.json`, previous.text);
			kept.push(date);
			newest = previous.parsed;
			continue;
		}
		let snapshot: StandingsSnapshot | null = null;
		if (!limit.stopped) {
			snapshot = await adapter.fetchStandings(date);
			attempted++;
			if (snapshot !== null) succeeded++;
			limit.record(snapshot !== null);
		}
		if (snapshot !== null) {
			// fetchedAt lets a later run tell whether this was taken after the day's games ended.
			files.set(
				`${prefix}/${date}.json`,
				JSON.stringify({ ...snapshot, fetchedAt: now.toISOString() })
			);
			kept.push(date);
			newest = snapshot;
		} else if (previous !== undefined) {
			// Keep the original fetchedAt: a failed re-fetch must not make an old snapshot look final.
			files.set(`${prefix}/${date}.json`, previous.text);
			kept.push(date);
			newest = previous.parsed;
		}
	}
	deps.log(`standings: fetched ${attempted} dates, kept ${kept.length}`);
	if (kept.length > 0) {
		const out: DateIndex = { generatedAt: now.toISOString(), dates: kept };
		files.set(`${prefix}/index.json`, JSON.stringify(out));
	}
	return { newest, fetched: succeeded };
}

/** The fetchedAt a previous standings file was stamped with, or null when it has none. */
function fetchedAtOf(raw: unknown): Date | null {
	const stamp = isRecord(raw) ? raw.fetchedAt : undefined;
	return typeof stamp === 'string' ? parseInstant(stamp) : null;
}

const LOGO_VARIANTS: readonly LogoVariant[] = ['light', 'dark'];

/** Valid, deduplicated, sorted abbreviations from this run's games and newest standings. */
function collectAbbrevs(games: readonly Game[], newest: StandingsSnapshot | null): string[] {
	const found = new Set<string>();
	for (const game of games) {
		found.add(game.away.abbrev);
		found.add(game.home.abbrev);
	}
	for (const row of newest?.rows ?? []) found.add(row.teamAbbrev);
	return [...found].filter(isTeamAbbrev).sort();
}

/** A logo is never refetched while a valid previous copy exists. Logos are cropped to their artwork. */
async function writeLogos(
	adapter: LeagueAdapter,
	deps: LeagueDeps,
	files: Map<string, string>,
	teams: readonly string[],
	now: Date
): Promise<void> {
	const leagueId = adapter.league.id;
	const indexPath = `${leagueId}/logos/index.json`;
	let abbrevs = [...teams];
	if (abbrevs.length === 0) {
		// No games or standings this run: keep the teams the previous run had logos for.
		const previousIndex = await deps.readPrevious(indexPath);
		abbrevs = (previousIndex === null ? null : parseLogoIndex(tryParse(previousIndex))) ?? [];
		if (abbrevs.length > 0)
			deps.log(`logos: no teams this run, using ${abbrevs.length} from the previous logo index`);
	}
	let reused = 0;
	let fetched = 0;
	let missing = 0;
	// After repeated failures the logo host is likely down: stop fetching, keep reusing.
	const limit = createFailureLimit(MAX_CONSECUTIVE_FAILURES, () =>
		deps.log(
			`logos: ${MAX_CONSECUTIVE_FAILURES} consecutive fetch failures, skipping remaining fetches this run`
		)
	);
	const written = new Set<string>();
	for (const abbrev of abbrevs) {
		for (const variant of LOGO_VARIANTS) {
			const path = logoPath(leagueId, abbrev, variant)!;
			const previous = await deps.readPrevious(path);
			if (previous !== null && isSvgLogo(previous)) {
				// Cropping is idempotent, so copies saved before cropping existed get cropped too.
				files.set(path, cropLogo(previous));
				written.add(abbrev);
				reused++;
				continue;
			}
			if (limit.stopped) {
				missing++;
				continue;
			}
			const logo = await adapter.fetchLogo(abbrev, variant);
			if (logo === null) {
				deps.log(`logos: ${abbrev} ${variant} unavailable, skipping`);
				missing++;
			} else {
				files.set(path, cropLogo(logo));
				written.add(abbrev);
				fetched++;
			}
			limit.record(logo !== null);
		}
	}
	deps.log(`logos: reused ${reused}, fetched ${fetched}, missing ${missing}`);
	if (written.size > 0) {
		const index: LogoIndex = { generatedAt: now.toISOString(), abbrevs: [...written].sort() };
		files.set(indexPath, JSON.stringify(index));
	}
}

export interface LeagueFiles {
	/** Keyed by path relative to the data root. */
	files: Map<string, string>;
	/** True only when the schedule was fetched this run, not reused. */
	scheduleFetched: boolean;
	/** Standings dates fetched successfully this run. */
	standingsFetched: number;
}

/**
 * Schedule, games, standings and logo files for one league, plus what was fetched fresh this
 * run. Read errors from deps.readPrevious propagate on purpose.
 */
export async function buildLeagueFiles(
	adapter: LeagueAdapter,
	deps: LeagueDeps,
	now: Date
): Promise<LeagueFiles> {
	const files = new Map<string, string>();
	const today = todayInTimeZone(now, adapter.league.timeZone);
	const from = addDays(today, -DAYS_BACK);
	const to = addDays(today, DAYS_AHEAD);
	const schedule = await writeSchedule(adapter, deps, files, from, to, now);
	// Games are only served alongside a schedule: without schedule.json the cutoff falls back and no results show.
	const writtenGames = schedule.written
		? await writeGames(adapter, deps, files, schedule.games, from, to, now)
		: [];
	const standings = await writeStandings(adapter, deps, files, schedule.gameDays, today, now);
	await writeLogos(adapter, deps, files, collectAbbrevs(writtenGames, standings.newest), now);
	return { files, scheduleFetched: schedule.fetched, standingsFetched: standings.fetched };
}
