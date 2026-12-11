import type { ScheduleFile } from '../leagues/types';
import { computeCutoff, type Cutoff, type GameDay } from './cutoff';
import { isGameDate, type GameDate } from './game-date';

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null;
}

/**
 * Checks everything about a schedule loaded from untrusted JSON. Returns the
 * coverage and game days only if all of it is well-formed; any problem
 * rejects the whole schedule (dropping a single bad entry could widen the
 * visible window).
 */
function validSchedule(
	schedule: unknown
): { from: GameDate; to: GameDate; gameDays: GameDay[] } | null {
	if (!isRecord(schedule)) return null;
	const { coverage, gameDays } = schedule;
	if (!isRecord(coverage)) return null;
	const { from, to } = coverage;
	if (!isGameDate(from) || !isGameDate(to) || from >= to) return null;
	if (!Array.isArray(gameDays)) return null;
	for (const entry of gameDays as unknown[]) {
		if (
			!isRecord(entry) ||
			!isGameDate(entry.gameDate) ||
			typeof entry.firstStartUTC !== 'string'
		) {
			return null;
		}
	}
	return { from, to, gameDays: gameDays as GameDay[] };
}

/** The game days of an untrusted schedule, or null unless the whole schedule is well-formed. */
export function validGameDays(schedule: unknown): GameDay[] | null {
	return validSchedule(schedule)?.gameDays ?? null;
}

/**
 * Cutoff ({ instant, nextGameDate }) for game date D using a stored schedule. The schedule is used
 * only when it is fully well-formed and D lies inside its coverage
 * (from <= D < to), and only game days inside the coverage are considered: a
 * game day beyond the covered range could hide unfetched dates in between and
 * widen the visible window. Anything else (no or malformed schedule, D outside
 * coverage) falls back to D+1 at 12:00 UTC via computeCutoff, which it delegates to.
 *
 * An invalid cutoffGameDate throws a RangeError (fails closed).
 */
export function cutoffFor(cutoffGameDate: GameDate, schedule: unknown): Cutoff {
	if (!isGameDate(cutoffGameDate)) {
		throw new RangeError(`Invalid game date: ${String(cutoffGameDate)}`);
	}
	const valid = validSchedule(schedule);
	if (valid === null || cutoffGameDate < valid.from || cutoffGameDate >= valid.to) {
		return computeCutoff(cutoffGameDate, []);
	}
	const covered = valid.gameDays.filter(
		(day) => day.gameDate >= valid.from && day.gameDate < valid.to
	);
	return computeCutoff(cutoffGameDate, covered);
}

/** The cutoff instant only; see cutoffFor. */
export function cutoffInstantFor(cutoffGameDate: GameDate, schedule: ScheduleFile | null): Date {
	return cutoffFor(cutoffGameDate, schedule).instant;
}
