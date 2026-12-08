import { effectiveTimestamp } from '../core/article-time';
import type { Article } from './types';

/** UTC date (YYYY-MM-DD) of the article's effective timestamp, or null when it has none. */
export function articleDayKey(article: Article): string | null {
	const timestamp = effectiveTimestamp(article);
	return timestamp === null ? null : timestamp.toISOString().slice(0, 10);
}
