import type { ScheduleFile } from '../news/types';
import { computeCutoffInstant } from './cutoff';
import { isGameDate, type GameDate } from './game-date';

/**
 * Cutoff instant for game date D using a stored schedule. The schedule is used
 * only when D lies inside its coverage (from <= D < to), and only game days
 * inside the coverage are considered: a game day beyond the covered range could
 * hide unfetched dates in between and widen the visible window. Anything else
 * (no schedule, invalid coverage, D outside coverage) falls back to D+1 at
 * 12:00 UTC via computeCutoffInstant.
 */
export function cutoffInstantFor(cutoffGameDate: GameDate, schedule: ScheduleFile | null): Date {
	if (schedule === null) return computeCutoffInstant(cutoffGameDate, []);
	const { from, to } = schedule.coverage;
	if (!isGameDate(from) || !isGameDate(to) || from >= to) {
		return computeCutoffInstant(cutoffGameDate, []);
	}
	if (cutoffGameDate < from || cutoffGameDate >= to) {
		return computeCutoffInstant(cutoffGameDate, []);
	}
	const covered = schedule.gameDays.filter((day) => day.gameDate >= from && day.gameDate < to);
	return computeCutoffInstant(cutoffGameDate, covered);
}
