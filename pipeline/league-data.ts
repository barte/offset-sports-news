import type { GameDay } from '../src/lib/core/cutoff';
import { DATA_WINDOW_DAYS, UPCOMING_DAYS } from '../src/lib/core/games';
import { addDays, isGameDate, todayInTimeZone, type GameDate } from '../src/lib/core/game-date';
import { isTeamAbbrev, logoPath, type LogoVariant } from '../src/lib/leagues/logos';
import type { DateIndex, Game, GamesFile, ScheduleFile } from '../src/lib/leagues/types';
import {
	parseDateIndex,
	parseGamesFile,
	parseStandingsSnapshot
} from '../src/lib/leagues/validate';
import type { LeagueAdapter } from './adapters/league';
import type { PipelineDeps } from './pipeline';
import { parseInstant } from '../src/lib/core/instant';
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

function tryParse(text: string): unknown {
	try {
		return JSON.parse(text) as unknown;
	} catch {
		return undefined;
	}
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Game days of a previous schedule.json, or null unless every entry is well-formed. */
function parseGameDays(value: unknown): GameDay[] | null {
	if (!isRecord(value) || !Array.isArray(value.gameDays)) return null;
	const days: GameDay[] = [];
	for (const entry of value.gameDays as unknown[]) {
		if (
			!isRecord(entry) ||
			!isGameDate(entry.gameDate) ||
			typeof entry.firstStartUTC !== 'string'
		) {
			return null;
		}
		days.push({ gameDate: entry.gameDate, firstStartUTC: entry.firstStartUTC });
	}
	return days;
}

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
		return { written: true, gameDays: schedule.gameDays, games: schedule.games };
	}
	const text = await deps.readPrevious(path);
	if (text === null) {
		deps.log('schedule: no previous schedule, omitting schedule.json');
		return { written: false, gameDays: null, games: null };
	}
	const previous = tryParse(text);
	if (!isRecord(previous)) {
		deps.log('schedule: previous schedule.json is invalid, omitting it');
		return { written: false, gameDays: null, games: null };
	}
	if (!isFresh(previous.generatedAt, now, MAX_REUSE_AGE_MS)) {
		deps.log('schedule: previous schedule.json is older than 24 hours, omitting it');
		return { written: false, gameDays: null, games: null };
	}
	deps.log('schedule: keeping the previous schedule.json');
	files.set(path, text);
	return { written: true, gameDays: parseGameDays(previous), games: null };
}

async function writeGames(
	adapter: LeagueAdapter,
	deps: LeagueDeps,
	files: Map<string, string>,
	games: readonly Game[] | null,
	from: GameDate,
	to: GameDate,
	now: Date
): Promise<void> {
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
		return;
	}
	const indexText = await deps.readPrevious(`${prefix}/index.json`);
	if (indexText === null) return;
	const index = parseDateIndex(tryParse(indexText));
	if (index === null || !isFresh(index.generatedAt, now, MAX_REUSE_AGE_MS)) {
		deps.log('games: previous games data is missing, invalid or older than 24 hours, omitting it');
		return;
	}
	const kept: GameDate[] = [];
	for (const date of index.dates) {
		if (!inRange(date, from, to)) continue;
		const text = await deps.readPrevious(`${prefix}/${date}.json`);
		if (text === null || parseGamesFile(tryParse(text), date) === null) {
			deps.log(`games: previous file for ${date} is missing or invalid, dropping it`);
			continue;
		}
		files.set(`${prefix}/${date}.json`, text);
		kept.push(date);
	}
	if (kept.length > 0) {
		// Keep the old generatedAt so reuse cannot extend the 24-hour window.
		const reused: DateIndex = { generatedAt: index.generatedAt, dates: kept };
		files.set(`${prefix}/index.json`, JSON.stringify(reused));
	}
}

async function writeStandings(
	adapter: LeagueAdapter,
	deps: LeagueDeps,
	files: Map<string, string>,
	gameDays: readonly GameDay[] | null,
	today: GameDate,
	now: Date
): Promise<void> {
	const prefix = `${adapter.league.id}/standings`;
	const from = addDays(today, -DAYS_BACK);
	const previousText = new Map<GameDate, { text: string; fetchedAt: Date | null }>();
	const indexText = await deps.readPrevious(`${prefix}/index.json`);
	const index = indexText === null ? null : parseDateIndex(tryParse(indexText));
	if (index !== null) {
		for (const date of index.dates) {
			if (!inRange(date, from, today)) continue;
			const text = await deps.readPrevious(`${prefix}/${date}.json`);
			const raw = text === null ? undefined : tryParse(text);
			if (text !== null && parseStandingsSnapshot(raw, date) !== null) {
				const stamp = isRecord(raw) ? raw.fetchedAt : undefined;
				const fetchedAt = typeof stamp === 'string' ? parseInstant(stamp) : null;
				previousText.set(date, { text, fetchedAt });
			} else deps.log(`standings: previous file for ${date} is missing or invalid, ignoring it`);
		}
	}
	const kept: GameDate[] = [];
	let fetched = 0;
	let failures = 0;
	let gaveUp = false;
	for (let date = from; date <= today; date = addDays(date, 1)) {
		const previous = previousText.get(date);
		if (previous !== undefined && isStandingsFinal(date, gameDays, previous.fetchedAt)) {
			files.set(`${prefix}/${date}.json`, previous.text);
			kept.push(date);
			continue;
		}
		const snapshot = gaveUp ? null : await adapter.fetchStandings(date);
		if (!gaveUp) {
			fetched++;
			failures = snapshot === null ? failures + 1 : 0;
			if (failures >= MAX_CONSECUTIVE_FAILURES) {
				gaveUp = true;
				deps.log(
					`standings: ${MAX_CONSECUTIVE_FAILURES} consecutive fetch failures, skipping remaining fetches this run`
				);
			}
		}
		if (snapshot !== null) {
			// fetchedAt lets a later run tell whether this was taken after the day's games ended.
			files.set(
				`${prefix}/${date}.json`,
				JSON.stringify({ ...snapshot, fetchedAt: now.toISOString() })
			);
			kept.push(date);
		} else if (previous !== undefined) {
			// Keep the original fetchedAt: a failed re-fetch must not make an old snapshot look final.
			files.set(`${prefix}/${date}.json`, previous.text);
			kept.push(date);
		}
	}
	deps.log(`standings: fetched ${fetched} dates, kept ${kept.length}`);
	if (kept.length > 0) {
		const out: DateIndex = { generatedAt: now.toISOString(), dates: kept };
		files.set(`${prefix}/index.json`, JSON.stringify(out));
	}
}

const LOGO_VARIANTS: readonly LogoVariant[] = ['light', 'dark'];

/** Valid, deduplicated, sorted abbreviations from the newest standings file and all games files. */
function collectAbbrevs(prefix: string, files: ReadonlyMap<string, string>): string[] {
	const found = new Set<string>();
	const standingsRe = new RegExp(`^${prefix}/standings/(\\d{4}-\\d{2}-\\d{2})\\.json$`);
	const gamesRe = new RegExp(`^${prefix}/games/(\\d{4}-\\d{2}-\\d{2})\\.json$`);
	let newest: GameDate | null = null;
	for (const [path, text] of files) {
		const standingsDate = standingsRe.exec(path)?.[1];
		if (isGameDate(standingsDate) && (newest === null || standingsDate > newest))
			newest = standingsDate;
		const gamesDate = gamesRe.exec(path)?.[1];
		if (isGameDate(gamesDate)) {
			const parsed = parseGamesFile(tryParse(text), gamesDate);
			for (const game of parsed?.games ?? []) {
				found.add(game.away.abbrev);
				found.add(game.home.abbrev);
			}
		}
	}
	if (newest !== null) {
		const parsed = parseStandingsSnapshot(
			tryParse(files.get(`${prefix}/standings/${newest}.json`)!),
			newest
		);
		for (const row of parsed?.rows ?? []) found.add(row.teamAbbrev);
	}
	return [...found].filter(isTeamAbbrev).sort();
}

/** A logo is never refetched while a valid previous copy exists. Logos are cropped to their artwork. */
async function writeLogos(
	adapter: LeagueAdapter,
	deps: LeagueDeps,
	files: Map<string, string>,
	now: Date
): Promise<void> {
	const leagueId = adapter.league.id;
	const indexPath = `${leagueId}/logos/index.json`;
	let abbrevs = collectAbbrevs(leagueId, files);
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
	let failures = 0;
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
			// After repeated failures the logo host is likely down: stop fetching, keep reusing.
			if (failures >= MAX_CONSECUTIVE_FAILURES) {
				missing++;
				continue;
			}
			const logo = await adapter.fetchLogo(abbrev, variant);
			if (logo === null) {
				deps.log(`logos: ${abbrev} ${variant} unavailable, skipping`);
				missing++;
				failures++;
				if (failures === MAX_CONSECUTIVE_FAILURES)
					deps.log(
						`logos: ${MAX_CONSECUTIVE_FAILURES} consecutive fetch failures, skipping remaining fetches this run`
					);
			} else {
				files.set(path, cropLogo(logo));
				written.add(abbrev);
				fetched++;
				failures = 0;
			}
		}
	}
	deps.log(`logos: reused ${reused}, fetched ${fetched}, missing ${missing}`);
	if (written.size > 0) {
		const index: LogoIndex = { generatedAt: now.toISOString(), abbrevs: [...written].sort() };
		files.set(indexPath, JSON.stringify(index));
	}
}

/**
 * Schedule, games and standings files for one league, keyed by path relative
 * to the data root. Read errors from deps.readPrevious propagate on purpose.
 */
export async function buildLeagueFiles(
	adapter: LeagueAdapter,
	deps: LeagueDeps,
	now: Date
): Promise<Map<string, string>> {
	const files = new Map<string, string>();
	const today = todayInTimeZone(now, adapter.league.timeZone);
	const from = addDays(today, -DAYS_BACK);
	const to = addDays(today, DAYS_AHEAD);
	const { written, gameDays, games } = await writeSchedule(adapter, deps, files, from, to, now);
	// Games are only served alongside a schedule: without schedule.json the cutoff falls back and no results show.
	if (written) await writeGames(adapter, deps, files, games, from, to, now);
	await writeStandings(adapter, deps, files, gameDays, today, now);
	await writeLogos(adapter, deps, files, now);
	return files;
}
