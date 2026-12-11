import { articleDayKey } from './day-key';
import type { Article } from './types';

/**
 * The article page's query: the day file (UTC date of the effective timestamp) and the id,
 * plus the News page it was opened from when that is above 1, so "Back to news" returns there.
 */
export function articleQuery(article: Article, newsPage: number): string {
	const query = new URLSearchParams({ day: articleDayKey(article) ?? '', id: article.id });
	if (newsPage > 1) query.set('page', String(newsPage));
	return query.toString();
}
