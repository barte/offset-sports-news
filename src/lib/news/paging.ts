import type { NewsGroup } from './group';

/** Articles per News page. */
export const NEWS_PAGE_SIZE = 25;

/** One page of the grouped News list. `page` is the page actually shown, within 1..pageCount. */
export interface NewsPage {
	groups: NewsGroup[];
	page: number;
	pageCount: number;
}

/** The page number from the address: plain digits without a leading zero, else page 1. */
export function parsePageParam(value: string | null): number {
	if (value === null || !/^[1-9]\d*$/.test(value)) return 1;
	const page = Number(value);
	return Number.isSafeInteger(page) ? page : 1;
}

/**
 * Cuts the grouped list into pages of pageSize articles, in order, and returns one page.
 * A page outside 1..pageCount shows the nearest page. A game day cut by a page break
 * appears on both pages under its own gameDate. No articles gives one empty page.
 */
export function pageOfGroups(
	groups: readonly NewsGroup[],
	page: number,
	pageSize: number
): NewsPage {
	const total = groups.reduce((sum, group) => sum + group.articles.length, 0);
	const pageCount = Math.max(1, Math.ceil(total / pageSize));
	const shown = Math.min(Math.max(1, page), pageCount);
	const start = (shown - 1) * pageSize;
	const end = start + pageSize;

	const pageGroups: NewsGroup[] = [];
	let offset = 0;
	for (const group of groups) {
		const from = Math.max(start - offset, 0);
		const to = Math.min(end - offset, group.articles.length);
		if (from < to)
			pageGroups.push({ gameDate: group.gameDate, articles: group.articles.slice(from, to) });
		offset += group.articles.length;
		if (offset >= end) break;
	}
	return { groups: pageGroups, page: shown, pageCount };
}
