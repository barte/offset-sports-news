import { addDays, type GameDate } from './game-date';

export interface GameDay {
	gameDate: GameDate;
	firstStartUTC: string;
}

export const FALLBACK_HOUR_UTC = 12;

/**
 * Cutoff instant for "watched through game date D": the first game start of
 * the next game date after D. Content is visible only strictly before it.
 *
 * Caller contract: pass every known game date after D (dates without games are
 * simply absent). Only the earliest later entry is used. If its start time is
 * invalid, or there is no later entry, the result is D+1 at 12:00 UTC. The
 * function never skips past an invalid next entry, since that would widen the
 * visible window.
 */
export function computeCutoffInstant(cutoffGameDate: GameDate, gameDays: readonly GameDay[]): Date {
	let next: GameDay | undefined;
	for (const day of gameDays) {
		if (day.gameDate > cutoffGameDate && (next === undefined || day.gameDate < next.gameDate)) {
			next = day;
		}
	}
	if (next !== undefined) {
		const start = new Date(next.firstStartUTC);
		if (!Number.isNaN(start.getTime())) return start;
	}
	const hour = String(FALLBACK_HOUR_UTC).padStart(2, '0');
	return new Date(`${addDays(cutoffGameDate, 1)}T${hour}:00:00Z`);
}

export function isVisible(timestamp: Date | null, cutoffInstant: Date): boolean {
	if (timestamp === null) return false;
	const t = timestamp.getTime();
	return !Number.isNaN(t) && t < cutoffInstant.getTime();
}
