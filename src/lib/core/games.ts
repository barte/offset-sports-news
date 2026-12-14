import type { DateIndex, Game, GameEnd, GamesFile, Team } from '../leagues/types';
import type { Cutoff } from './cutoff';
import { addDays, isGameDate, type GameDate } from './game-date';
import { parseInstant } from './instant';

export const DATA_WINDOW_DAYS = 30;
export const UPCOMING_DAYS = 7;
/** Minimum time between two step-forward actions, so a double click cannot skip a game day. */
export const STEP_COOLDOWN_MS = 1000;

export type ResultOutcome =
	| { kind: 'final'; awayScore: number; homeScore: number; end: GameEnd }
	| { kind: 'postponed' }
	| { kind: 'notFinal' };

/** True when this side of a final game scored fewer goals; never for a tie, postponed or unfinished game. */
export function isLoser(outcome: ResultOutcome, side: 'away' | 'home'): boolean {
	if (outcome.kind !== 'final') return false;
	return side === 'away'
		? outcome.awayScore < outcome.homeScore
		: outcome.homeScore < outcome.awayScore;
}

export interface ResultGame {
	id: number;
	away: Team;
	home: Team;
	outcome: ResultOutcome;
}

/** Nothing but id, start time and teams, ever: the data files hold real scores for these games. */
export interface UpcomingGame {
	id: number;
	startTimeUTC: string;
	away: Team;
	home: Team;
}

export interface UpcomingDay {
	gameDate: GameDate;
	games: UpcomingGame[];
}

function copyTeam(team: Team): Team {
	return { abbrev: team.abbrev, name: team.name };
}

/** Game dates are YYYY-MM-DD strings, so string comparison is date comparison. */
function compareStrings(a: string, b: string): number {
	return a < b ? -1 : a > b ? 1 : 0;
}

export function resultsDates(index: DateIndex | null, cutoff: GameDate): GameDate[] {
	if (index === null) return [];
	return index.dates.filter((d) => d <= cutoff).sort(compareStrings);
}

export function pickResultsDate(
	requested: string | null,
	available: readonly GameDate[]
): GameDate | null {
	if (available.length === 0) return null;
	if (requested !== null && isGameDate(requested)) {
		const match = available.find((d) => d === requested);
		if (match !== undefined) return match;
	}
	return available[available.length - 1];
}

function toOutcome(game: Game): ResultOutcome {
	if (game.status === 'postponed') return { kind: 'postponed' };
	if (
		game.status === 'final' &&
		game.awayScore !== null &&
		game.homeScore !== null &&
		game.end !== null
	) {
		return { kind: 'final', awayScore: game.awayScore, homeScore: game.homeScore, end: game.end };
	}
	return { kind: 'notFinal' };
}

function startMs(game: Game): number | null {
	const start = parseInstant(game.startTimeUTC);
	return start === null ? null : start.getTime();
}

export function selectResults(file: GamesFile, cutoff: GameDate): ResultGame[] | null {
	if (file.gameDate > cutoff) return null;
	return file.games
		.filter((g) => g.gameDate === file.gameDate)
		.map((g) => ({ game: g, start: startMs(g) ?? Number.POSITIVE_INFINITY }))
		.sort((a, b) => a.start - b.start || a.game.id - b.game.id)
		.map(({ game }) => ({
			id: game.id,
			away: copyTeam(game.away),
			home: copyTeam(game.home),
			outcome: toOutcome(game)
		}));
}

function inUpcomingRange(date: GameDate, cutoff: GameDate): boolean {
	return date > cutoff && date <= addDays(cutoff, UPCOMING_DAYS);
}

export function upcomingDates(index: DateIndex | null, cutoff: GameDate): GameDate[] {
	if (index === null) return [];
	return index.dates.filter((d) => inUpcomingRange(d, cutoff)).sort(compareStrings);
}

/** Regular-season, not postponed, with a valid start, sorted by start then id; teams and start only. */
function eligibleGames(file: GamesFile): UpcomingGame[] {
	return file.games
		.filter((g) => g.gameDate === file.gameDate && g.regularSeason && g.status !== 'postponed')
		.flatMap((g) => {
			const start = startMs(g);
			return start === null ? [] : [{ game: g, start }];
		})
		.sort((a, b) => a.start - b.start || a.game.id - b.game.id)
		.map(({ game }): UpcomingGame => ({
			id: game.id,
			startTimeUTC: game.startTimeUTC,
			away: copyTeam(game.away),
			home: copyTeam(game.home)
		}));
}

export function selectUpcoming(files: readonly GamesFile[], cutoff: GameDate): UpcomingDay[] {
	const days: UpcomingDay[] = [];
	const sortedFiles = files
		.filter((f) => inUpcomingRange(f.gameDate, cutoff))
		.sort((a, b) => compareStrings(a.gameDate, b.gameDate));
	for (const file of sortedFiles) {
		const games = eligibleGames(file);
		if (games.length > 0) days.push({ gameDate: file.gameDate, games });
	}
	return days;
}

export type GameDayPick = { kind: 'regular'; games: UpcomingGame[] } | { kind: 'notRegularSeason' };

/** One game day for Games to watch: the same games Upcoming would list, never a score. */
export function selectGameDay(file: GamesFile): GameDayPick {
	const games = eligibleGames(file);
	const offSeason = file.games.some((g) => g.gameDate === file.gameDate && !g.regularSeason);
	return games.length === 0 && offSeason
		? { kind: 'notRegularSeason' }
		: { kind: 'regular', games };
}

/** The games files the Watch page needs: the upcoming range, plus the next game day if it lies beyond it. */
export function watchFileDates(
	index: DateIndex | null,
	cutoff: GameDate,
	nextGameDate: GameDate | null
): GameDate[] {
	if (index === null) return [];
	const dates = new Set(upcomingDates(index, cutoff));
	if (nextGameDate !== null && index.dates.includes(nextGameDate)) dates.add(nextGameDate);
	return [...dates].sort(compareStrings);
}

export function stepForwardTarget(cutoff: Cutoff | null, today: GameDate): GameDate | null {
	if (cutoff === null || cutoff.nextGameDate === null) return null;
	return cutoff.nextGameDate <= today ? cutoff.nextGameDate : null;
}

/** True when the pipeline hasn't written games for this date yet (pipeline DAYS_AHEAD = UPCOMING_DAYS). */
export function isBeyondGamesData(date: GameDate, today: GameDate): boolean {
	return date > addDays(today, UPCOMING_DAYS);
}

export type NextDayPick = GameDayPick | { kind: 'notYetPublished' };

/**
 * The next game day for Games to watch: its games when the file exists; notYetPublished when the
 * day lies beyond the games data (a long break), so the file can't exist yet; otherwise null
 * (unknown day, or a file that is missing or invalid).
 */
export function pickNextDay(
	file: GamesFile | null,
	nextGameDate: GameDate | null,
	today: GameDate
): NextDayPick | null {
	if (file !== null) return selectGameDay(file);
	return nextGameDate !== null && isBeyondGamesData(nextGameDate, today)
		? { kind: 'notYetPublished' }
		: null;
}

export function isOlderThanWindow(cutoff: GameDate, today: GameDate): boolean {
	return cutoff < addDays(today, -DATA_WINDOW_DAYS);
}

/** True when a step forward is allowed: no earlier step, or the cooldown has passed. */
export function canStepForward(lastStepAtMs: number | null, nowMs: number): boolean {
	if (lastStepAtMs === null) return true;
	return nowMs - lastStepAtMs >= STEP_COOLDOWN_MS;
}
