import { isGameDate, type GameDate } from '../core/game-date';
import { articleDayKey } from './day-key';
import type { Article } from './types';

/**
 * The article page's query: the day file (UTC date of the effective timestamp), the id,
 * and the News game day it was opened from, so "Back to news" returns to that day.
 */
export function articleQuery(article: Article, newsDay: GameDate): string {
	return new URLSearchParams({
		day: articleDayKey(article) ?? '',
		id: article.id,
		date: newsDay
	}).toString();
}

/** The News path "Back to news" leads to: the given day, or plain News when it isn't a valid date. */
export function newsBackPath(date: string | null): '/' | `/?date=${string}` {
	return isGameDate(date) ? `/?date=${date}` : '/';
}
