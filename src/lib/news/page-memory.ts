import type { GameDate } from '../core/game-date';

/**
 * Whether a cutoff change should send the News page back to the newest day. `seen` is
 * undefined before the first run, which only records the cutoff, so arriving with ?date=
 * keeps that day.
 */
export function shouldResetDay(
	seen: GameDate | null | undefined,
	current: GameDate | null,
	hasDateParam: boolean
): boolean {
	return seen !== undefined && current !== seen && hasDateParam;
}

/** What the News page saves with its history entry when it is left. */
export interface PageMemory {
	cutoff: GameDate | null;
	scrollY: number;
}

export type RestoreAction = { kind: 'reset' } | { kind: 'scroll'; y: number } | { kind: 'none' };

function isPageMemory(value: unknown): value is PageMemory {
	if (typeof value !== 'object' || value === null) return false;
	const { cutoff, scrollY } = value as Record<string, unknown>;
	return (
		(cutoff === null || typeof cutoff === 'string') &&
		typeof scrollY === 'number' &&
		Number.isFinite(scrollY) &&
		scrollY >= 0
	);
}

/**
 * What to do when returning to a News history entry: with the same cutoff, scroll back to
 * where the reader was; with a different one, go to the newest day (if ?date= picks
 * another) and keep the top. An unreadable saved value does nothing.
 */
export function restoreAction(
	saved: unknown,
	current: GameDate | null,
	hasDateParam: boolean
): RestoreAction {
	if (!isPageMemory(saved)) return { kind: 'none' };
	if (saved.cutoff === current) return { kind: 'scroll', y: saved.scrollY };
	return hasDateParam ? { kind: 'reset' } : { kind: 'none' };
}
