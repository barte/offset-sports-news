import type { Article } from '../../src/lib/news/types';

/** Keeps articles whose source is listed, in order, and counts the ones it drops. */
export function keepListedSources(
	articles: readonly Article[],
	sourceIds: readonly string[]
): { kept: Article[]; dropped: number } {
	const kept = articles.filter((article) => sourceIds.includes(article.sourceId));
	return { kept, dropped: articles.length - kept.length };
}
