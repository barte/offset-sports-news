import { isGameDate, type GameDate } from '../core/game-date';
import type { NewsGroup } from './group';

/** The game day News shows, with the nearest older and newer days that have articles. */
export interface NewsDay {
	group: NewsGroup;
	earlier: GameDate | null;
	later: GameDate | null;
}

/**
 * Picks the day to show from the grouped visible articles (newest first): the requested
 * day when it is a valid game date with a group, otherwise the newest day. Only visible
 * articles are grouped, so a requested date can never reveal anything past the cutoff.
 * No groups gives null.
 */
export function pickNewsDay(
	groups: readonly NewsGroup[],
	requested: string | null
): NewsDay | null {
	if (groups.length === 0) return null;
	const found = isGameDate(requested) ? groups.findIndex((g) => g.gameDate === requested) : -1;
	const index = Math.max(found, 0);
	return {
		group: groups[index],
		earlier: groups[index + 1]?.gameDate ?? null,
		later: index > 0 ? groups[index - 1].gameDate : null
	};
}
