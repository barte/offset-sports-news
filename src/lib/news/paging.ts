import type { GameDate } from '../core/game-date';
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
 * A page outside 1..pageCount shows the nearest page, and a non-integer page shows page 1.
 * A game day cut by a page break appears on both pages under its own gameDate. No articles
 * gives one empty page. pageSize must be a positive integer.
 */
export function pageOfGroups(
	groups: readonly NewsGroup[],
	page: number,
	pageSize: number
): NewsPage {
	if (!Number.isInteger(pageSize) || pageSize < 1) {
		throw new Error(`pageSize must be a positive integer, got ${pageSize}`);
	}
	const total = groups.reduce((sum, group) => sum + group.articles.length, 0);
	const pageCount = Math.max(1, Math.ceil(total / pageSize));
	const shown = Number.isInteger(page) ? Math.min(Math.max(1, page), pageCount) : 1;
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

/**
 * Whether a cutoff change should send the News page back to page 1. `seen` is undefined
 * before the first run, which only records the cutoff, so arriving with ?page=N keeps it.
 */
export function shouldResetPage(
	seen: GameDate | null | undefined,
	current: GameDate | null,
	hasPageParam: boolean
): boolean {
	return seen !== undefined && current !== seen && hasPageParam;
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
 * where the reader was; with a different one, go to page 1 (if not already there) and keep
 * the top. An unreadable saved value does nothing.
 */
export function restoreAction(
	saved: unknown,
	current: GameDate | null,
	hasPageParam: boolean
): RestoreAction {
	if (!isPageMemory(saved)) return { kind: 'none' };
	if (saved.cutoff === current) return { kind: 'scroll', y: saved.scrollY };
	return hasPageParam ? { kind: 'reset' } : { kind: 'none' };
}
