import { effectiveTimestamp } from '../core/article-time';
import { isVisible } from '../core/cutoff';
import { parseInstant } from '../core/instant';
import type { Article, NewsIndex } from './types';
import { isArticle, isDayKey } from './validate';

export const NEWS_DAYS_TO_LOAD = 7;

/** Days whose UTC start is strictly before the cutoff, newest first, at most maxDays. */
export function daysToLoad(
	index: NewsIndex | null,
	cutoffInstant: Date,
	maxDays: number
): string[] {
	if (index === null) return [];
	const cutoffMs = cutoffInstant.getTime();
	return index.days
		.filter((day) => isDayKey(day) && new Date(`${day}T00:00:00Z`).getTime() < cutoffMs)
		.sort()
		.reverse()
		.slice(0, Math.max(0, maxDays));
}

function articleVisible(article: Article, cutoffInstant: Date): boolean {
	return isVisible(effectiveTimestamp(article), cutoffInstant);
}

/**
 * Visible articles (effective timestamp strictly before the cutoff), sorted by the shown publish
 * time, newest first, ties by id ascending. An unparseable publish time sorts by the effective timestamp.
 * Elements failing isArticle are skipped; a repeated id keeps its first occurrence.
 * Articles from disabled sources, or from sources not in listedSources, are skipped.
 */
export function selectVisibleArticles(
	articles: readonly Article[],
	cutoffInstant: Date,
	disabledSources: readonly string[],
	listedSources: readonly string[]
): Article[] {
	const seen = new Set<string>();
	const entries: { article: Article; time: number }[] = [];
	for (const candidate of articles as readonly unknown[]) {
		if (!isArticle(candidate)) continue;
		if (seen.has(candidate.id)) continue;
		seen.add(candidate.id);
		if (disabledSources.includes(candidate.sourceId)) continue;
		if (!listedSources.includes(candidate.sourceId)) continue;
		const timestamp = effectiveTimestamp(candidate);
		if (!isVisible(timestamp, cutoffInstant) || timestamp === null) continue;
		const published = parseInstant(candidate.published);
		entries.push({ article: candidate, time: (published ?? timestamp).getTime() });
	}
	entries.sort((a, b) =>
		b.time !== a.time
			? b.time - a.time
			: a.article.id < b.article.id
				? -1
				: a.article.id > b.article.id
					? 1
					: 0
	);
	return entries.map((entry) => entry.article);
}

/** The article with this id, only if its source is listed and it is visible before the cutoff. */
export function findReadableArticle(
	articles: readonly Article[],
	id: string,
	cutoffInstant: Date,
	listedSources: readonly string[]
): Article | null {
	for (const candidate of articles as readonly unknown[]) {
		if (!isArticle(candidate) || candidate.id !== id) continue;
		if (!listedSources.includes(candidate.sourceId)) return null;
		return articleVisible(candidate, cutoffInstant) ? candidate : null;
	}
	return null;
}
