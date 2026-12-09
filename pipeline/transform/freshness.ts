import { computeCutoff, type GameDay } from '../../src/lib/core/cutoff';
import type { GameDate } from '../../src/lib/core/game-date';
import { parseInstant } from '../../src/lib/core/instant';

/** True only for a strict instant with 0 <= now - generatedAt < maxAgeMs. A future timestamp is not fresh. */
export function isFresh(generatedAt: unknown, now: Date, maxAgeMs: number): boolean {
	if (typeof generatedAt !== 'string') return false;
	const parsed = parseInstant(generatedAt);
	if (parsed === null) return false;
	const age = now.getTime() - parsed.getTime();
	return age >= 0 && age < maxAgeMs;
}

/**
 * True only when the next game date after `date` is known and its first game
 * has already started, so the standings for `date` can no longer change.
 */
export function isStandingsFinal(
	date: GameDate,
	gameDays: readonly GameDay[] | null,
	now: Date
): boolean {
	if (gameDays === null) return false;
	const cutoff = computeCutoff(date, gameDays);
	return cutoff.nextGameDate !== null && cutoff.instant.getTime() <= now.getTime();
}
