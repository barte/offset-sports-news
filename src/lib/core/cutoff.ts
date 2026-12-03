import { addDays, type GameDate } from './game-date';

export interface GameDay {
	gameDate: GameDate;
	firstStartUTC: string;
}

export const FALLBACK_HOUR_UTC = 12;

const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

function parseInstant(value: string): Date | null {
	if (!ISO_INSTANT.test(value)) return null;
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Cutoff instant for "watched through game date D": the first game start of
 * the next game date after D. Content is visible only strictly before it.
 *
 * Caller contract: pass every known game date after D (dates without games are
 * simply absent). Only entries for the earliest later game date are used. If
 * several entries share that date, the earliest start wins, independent of
 * input order. If any of them has an invalid start, or there is no later
 * entry, the result is D+1 at 12:00 UTC. A start is valid only as an ISO-8601
 * instant with an explicit Z or +-hh:mm offset; zone-less or loose formats are
 * invalid, since they would be parsed as local time. The function never skips
 * past an invalid next entry, since that would widen the visible window.
 */
export function computeCutoffInstant(cutoffGameDate: GameDate, gameDays: readonly GameDay[]): Date {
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
		if (allValid && earliest !== undefined) return earliest;
	}
	const hour = String(FALLBACK_HOUR_UTC).padStart(2, '0');
	return new Date(`${addDays(cutoffGameDate, 1)}T${hour}:00:00Z`);
}

export function isVisible(timestamp: Date | null, cutoffInstant: Date): boolean {
	if (timestamp === null) return false;
	const t = timestamp.getTime();
	return !Number.isNaN(t) && t < cutoffInstant.getTime();
}
