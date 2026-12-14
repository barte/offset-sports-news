import { addDays, isGameDate, type GameDate } from './game-date';
import { parseInstant } from './instant';

export interface GameDay {
	gameDate: GameDate;
	firstStartUTC: string;
}

export const FALLBACK_HOUR_UTC = 12;

/** The cutoff instant only; see computeCutoff. */
export function computeCutoffInstant(cutoffGameDate: GameDate, gameDays: readonly GameDay[]): Date {
	return computeCutoff(cutoffGameDate, gameDays).instant;
}

export interface Cutoff {
	instant: Date;
	/** The game date whose first start set the instant; null whenever the D+1 fallback was used. */
	nextGameDate: GameDate | null;
}

/**
 * Cutoff for "watched through game date D": the instant is the first game
 * start of the next game date after D, and nextGameDate is that date (null
 * whenever the D+1 fallback was used). Content is visible only strictly
 * before the instant.
 *
 * Caller contract: pass every known game date after D (dates without games are
 * simply absent). Only entries for the earliest later game date are used. If
 * several entries share that date, the earliest start wins, independent of
 * input order. If any of them has an invalid start, or there is no later
 * entry, the result is D+1 at FALLBACK_HOUR_UTC:00 UTC. A start is valid only
 * as an ISO-8601 instant with an explicit Z or +-hh:mm offset and a real
 * calendar date; zone-less or loose formats are invalid, since they would be
 * parsed as local time. The function never skips past an invalid next entry,
 * since that would widen the visible window.
 *
 * Plausibility bound: the chosen start must not be later than the day after
 * the next game date at FALLBACK_HOUR_UTC:00 UTC (inclusive). A later start
 * is treated as bad data and the D+1 fallback is used instead, so a wrong
 * start time can never widen the visible window.
 *
 * An invalid cutoffGameDate throws a RangeError (fails closed).
 */
export function computeCutoff(cutoffGameDate: GameDate, gameDays: readonly GameDay[]): Cutoff {
	if (!isGameDate(cutoffGameDate)) {
		throw new RangeError(`Invalid game date: ${String(cutoffGameDate)}`);
	}
	let nextDate: GameDate | undefined;
	for (const day of gameDays) {
		if (day.gameDate > cutoffGameDate && (nextDate === undefined || day.gameDate < nextDate)) {
			nextDate = day.gameDate;
		}
	}
	if (nextDate !== undefined) {
		let earliest: Date | undefined;
		let allValid = true;
		for (const day of gameDays) {
			if (day.gameDate !== nextDate) continue;
			const start = parseInstant(day.firstStartUTC);
			if (start === null) {
				allValid = false;
				break;
			}
			if (earliest === undefined || start.getTime() < earliest.getTime()) earliest = start;
		}
		if (allValid && earliest !== undefined) {
			const bound = fallbackInstant(nextDate, 1);
			if (earliest.getTime() <= bound.getTime()) {
				return { instant: earliest, nextGameDate: nextDate };
			}
		}
	}
	return { instant: fallbackInstant(cutoffGameDate, 1), nextGameDate: null };
}

function fallbackInstant(date: GameDate, days: number): Date {
	const hour = String(FALLBACK_HOUR_UTC).padStart(2, '0');
	return new Date(`${addDays(date, days)}T${hour}:00:00Z`);
}

/** Visible strictly before the cutoff; a null or invalid timestamp means hidden. */
export function isVisible(timestamp: Date | null, cutoffInstant: Date): boolean {
	if (timestamp === null) return false;
	const t = timestamp.getTime();
	return !Number.isNaN(t) && t < cutoffInstant.getTime();
}
