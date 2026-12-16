import { DATA_WINDOW_DAYS } from '../src/lib/core/games';
import { NHL_SOURCE_IDS, NHL_SOURCES } from '../src/lib/news/sources';
import type { Article, NewsSource } from '../src/lib/news/types';
import { isArticle, isDayKey, parseNewsIndex } from '../src/lib/news/validate';
import { createNhlAdapter } from './adapters/nhl';
import { buildLeagueFiles } from './league-data';
import { buildTradesFile } from './trades-data';
import { errorMessage, tryParse } from './helpers';
import { keepListedSources } from './transform/listed-sources';
import { parseFeed, type FeedItem } from './transform/parse-feed';
import { groupByDay, mergeArticles } from './transform/merge';
import { sanitizeArticleHtml } from './transform/sanitize';
import { toArticle } from './transform/to-article';

export interface PipelineDeps {
	fetchText(url: string): Promise<string>;
	/** Path relative to the data root. Null only when the item does not exist; any other failure throws. */
	readPrevious(path: string): Promise<string | null>;
	now(): Date;
	log(message: string): void;
}

/** What this run fetched fresh; reused previous data doesn't count. */
export interface FetchCounts {
	/** News sources whose feed was fetched and parsed. */
	feeds: number;
	/** The schedule fetch succeeded. */
	schedule: boolean;
	/** Standings dates fetched successfully. */
	standings: number;
	/** The trade list was fetched and parsed. */
	trades: boolean;
}

export interface PipelineOutput {
	files: Map<string, string>;
	fetched: FetchCounts;
}

const INDEX_PATH = 'nhl/news/index.json';

/** Read errors from deps.readPrevious propagate on purpose: never deploy without history. */
async function readPreviousArticles(deps: PipelineDeps): Promise<Article[]> {
	const indexText = await deps.readPrevious(INDEX_PATH);
	if (indexText === null) {
		deps.log('previous news index not found, starting with empty history');
		return [];
	}
	const index = parseNewsIndex(tryParse(indexText));
	if (index === null) {
		deps.log('previous news index is invalid, treating as empty');
		return [];
	}
	const rawDays = (tryParse(indexText) as { days: unknown[] }).days;
	for (const day of rawDays) {
		if (!isDayKey(day)) deps.log(`skipping unsafe day key in previous index: ${String(day)}`);
	}
	const articles: Article[] = [];
	for (const day of index.days) {
		const text = await deps.readPrevious(`nhl/news/${day}.json`);
		if (text === null) {
			deps.log(`previous day file ${day} not found`);
			continue;
		}
		const parsed = tryParse(text);
		if (!Array.isArray(parsed)) {
			deps.log(`previous day file ${day} is invalid, treating as empty`);
			continue;
		}
		let dropped = 0;
		for (const item of parsed as unknown[]) {
			if (isArticle(item)) {
				articles.push({
					...item,
					contentHtml: item.contentHtml === null ? null : sanitizeArticleHtml(item.contentHtml)
				});
			} else dropped++;
		}
		if (dropped > 0) deps.log(`dropped ${dropped} invalid previous article(s) from ${day}`);
	}
	return articles;
}

interface FetchedFeed {
	source: NewsSource;
	items: FeedItem[];
}

/** Fetches and parses every feed. Articles are built later, so firstSeen is stamped after the fetch. */
async function fetchFeeds(deps: PipelineDeps): Promise<FetchedFeed[]> {
	const results = await Promise.all(
		NHL_SOURCES.map(async (source): Promise<FetchedFeed | null> => {
			try {
				return { source, items: parseFeed(await deps.fetchText(source.url)) };
			} catch (error) {
				deps.log(`${source.id}: failed (${errorMessage(error)})`);
				return null;
			}
		})
	);
	return results.filter((feed): feed is FetchedFeed => feed !== null);
}

function toArticles(deps: PipelineDeps, feeds: readonly FetchedFeed[], nowIso: string): Article[] {
	const articles: Article[] = [];
	for (const { source, items } of feeds) {
		try {
			const kept: Article[] = [];
			for (const item of items) {
				const article = toArticle(item, source, nowIso);
				if (article !== null) kept.push(article);
			}
			deps.log(`${source.id}: ${items.length} items, ${kept.length} NHL articles`);
			articles.push(...kept);
		} catch (error) {
			deps.log(`${source.id}: failed (${errorMessage(error)})`);
		}
	}
	return articles;
}

export async function runPipeline(deps: PipelineDeps): Promise<PipelineOutput> {
	const now = deps.now();
	const nowIso = now.toISOString();
	const files = new Map<string, string>();

	const { kept: previous, dropped } = keepListedSources(
		await readPreviousArticles(deps),
		NHL_SOURCE_IDS
	);
	if (dropped > 0) deps.log(`dropped ${dropped} previous article(s) from unlisted sources`);
	const feeds = await fetchFeeds(deps);
	const fetchedIso = deps.now().toISOString();
	const incoming = toArticles(deps, feeds, fetchedIso);
	const merged = mergeArticles(previous, incoming, fetchedIso, DATA_WINDOW_DAYS);
	const byDay = groupByDay(merged);
	const days = [...byDay.keys()].sort();
	for (const day of days) files.set(`nhl/news/${day}.json`, JSON.stringify(byDay.get(day)));
	files.set(INDEX_PATH, JSON.stringify({ generatedAt: nowIso, days }));

	const adapter = createNhlAdapter(deps);
	const league = await buildLeagueFiles(adapter, deps, now);
	for (const [path, text] of league.files) files.set(path, text);
	const trades = await buildTradesFile(adapter, deps, now);
	if (trades.text !== null) files.set(`${adapter.league.id}/trades.json`, trades.text);
	return {
		files,
		fetched: {
			feeds: feeds.length,
			schedule: league.scheduleFetched,
			standings: league.standingsFetched,
			trades: trades.fetched
		}
	};
}
