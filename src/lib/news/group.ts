import { effectiveTimestamp } from '../core/article-time';
import { compareStrings } from '../core/compare';
import type { GameDay } from '../core/cutoff';
import { todayInTimeZone, type GameDate } from '../core/game-date';
import { parseInstant } from '../core/instant';
import type { Article } from './types';

export interface NewsGroup {
	gameDate: GameDate;
	articles: Article[];
}

/**
 * Sections articles under the game day they belong to: the latest game day whose
 * first start is at or before the article's timestamp. Without a known game day
 * before it (or without a schedule) the US Eastern date is used. Groups are
 * newest first; articles keep their input order. Articles without an effective
 * timestamp are dropped, as they are never visible anyway.
 */
export function groupByGameDay(
	articles: readonly Article[],
	gameDays: readonly GameDay[] | null,
	timeZone: string
): NewsGroup[] {
	const starts: { ms: number; gameDate: GameDate }[] = [];
	for (const day of gameDays ?? []) {
		const start = parseInstant(day.firstStartUTC);
		if (start !== null) starts.push({ ms: start.getTime(), gameDate: day.gameDate });
	}
	starts.sort((a, b) => a.ms - b.ms);

	const groups = new Map<GameDate, Article[]>();
	for (const article of articles) {
		const time = effectiveTimestamp(article);
		if (time === null) continue;
		const ms = time.getTime();
		let gameDate: GameDate | undefined;
		for (const start of starts) {
			if (start.ms > ms) break;
			gameDate = start.gameDate;
		}
		const key = gameDate ?? todayInTimeZone(time, timeZone);
		const list = groups.get(key);
		if (list === undefined) groups.set(key, [article]);
		else list.push(article);
	}
	return [...groups.entries()]
		.sort(([a], [b]) => compareStrings(b, a))
		.map(([gameDate, list]) => ({ gameDate, articles: list }));
}
