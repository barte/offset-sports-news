import { effectiveTimestamp } from '../../src/lib/core/article-time';
import { compareStrings } from '../../src/lib/core/compare';
import { parseInstant } from '../../src/lib/core/instant';
import { articleDayKey } from '../../src/lib/news/day-key';
import type { Article } from '../../src/lib/news/types';

const DAY_MS = 24 * 60 * 60 * 1000;

interface Stamped {
	article: Article;
	time: number;
}

function stamp(article: Article): Stamped | null {
	const date = effectiveTimestamp(article);
	return date === null ? null : { article, time: date.getTime() };
}

function compareNewestFirst(a: Stamped, b: Stamped): number {
	if (a.time !== b.time) return b.time - a.time;
	return compareStrings(a.article.id, b.article.id);
}

/**
 * Merges stored and freshly fetched articles. The first occurrence of an id wins
 * (previous before incoming), so later edits never replace the first-seen version.
 */
export function mergeArticles(
	previous: readonly Article[],
	incoming: readonly Article[],
	nowIso: string,
	windowDays: number
): Article[] {
	const now = parseInstant(nowIso);
	if (now === null) throw new Error(`Invalid nowIso: ${nowIso}`);
	const threshold = now.getTime() - windowDays * DAY_MS;

	const seen = new Set<string>();
	const kept: Stamped[] = [];
	for (const article of [...previous, ...incoming]) {
		if (seen.has(article.id)) continue;
		seen.add(article.id);
		const stamped = stamp(article);
		if (stamped !== null && stamped.time >= threshold) kept.push(stamped);
	}
	return kept.sort(compareNewestFirst).map((s) => s.article);
}

/** Groups articles by the UTC day (YYYY-MM-DD) of their effective timestamp, newest first. */
export function groupByDay(articles: readonly Article[]): Map<string, Article[]> {
	const stamped: Stamped[] = [];
	for (const article of articles) {
		const s = stamp(article);
		if (s !== null) stamped.push(s);
	}
	stamped.sort(compareNewestFirst);
	const days = new Map<string, Article[]>();
	for (const { article } of stamped) {
		const key = articleDayKey(article);
		if (key === null) continue;
		const list = days.get(key);
		if (list) list.push(article);
		else days.set(key, [article]);
	}
	return days;
}
