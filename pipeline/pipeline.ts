import { todayInTimeZone, type GameDate, addDays } from '../src/lib/core/game-date';
import { nhl } from '../src/lib/leagues/nhl';
import { NHL_SOURCES } from '../src/lib/news/sources';
import type { ScheduleFile } from '../src/lib/leagues/types';
import type { Article, NewsSource } from '../src/lib/news/types';
import { isArticle, isDayKey, parseNewsIndex } from '../src/lib/news/validate';
import { parseFeed, type FeedItem } from './transform/parse-feed';
import { groupByDay, mergeArticles } from './transform/merge';
import { sanitizeArticleHtml } from './transform/sanitize';
import { buildGameDays, scheduleWeekStarts } from './transform/schedule';
import { toArticle } from './transform/to-article';

export interface PipelineDeps {
	fetchText(url: string): Promise<string>;
	/** Path relative to the data root. Null only when the item does not exist; any other failure throws. */
	readPrevious(path: string): Promise<string | null>;
	now(): Date;
	log(message: string): void;
}

export interface PipelineOutput {
	files: Map<string, string>;
}

const WINDOW_DAYS = 30;
const DAYS_BACK = 30;
const DAYS_AHEAD = 7;
const SCHEDULE_URL = 'https://api-web.nhle.com/v1/schedule/';
const SCHEDULE_PATH = 'nhl/schedule.json';
const INDEX_PATH = 'nhl/news/index.json';

function tryParse(text: string): unknown {
	try {
		return JSON.parse(text) as unknown;
	} catch {
		return undefined;
	}
}

function errorMessage(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}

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

/** Returns the schedule file text, or null on any failure (logged). */
async function buildSchedule(
	deps: PipelineDeps,
	today: GameDate,
	nowIso: string
): Promise<string | null> {
	const from = addDays(today, -DAYS_BACK);
	const to = addDays(today, DAYS_AHEAD);
	const responses: unknown[] = [];
	for (const start of scheduleWeekStarts(today, DAYS_BACK, DAYS_AHEAD)) {
		let text: string;
		try {
			text = await deps.fetchText(`${SCHEDULE_URL}${start}`);
		} catch (error) {
			deps.log(`schedule: week ${start} fetch failed (${errorMessage(error)})`);
			return null;
		}
		const json = tryParse(text);
		if (json === undefined) {
			deps.log(`schedule: week ${start} is not valid JSON`);
			return null;
		}
		responses.push(json);
	}
	const gameDays = buildGameDays(responses);
	if (gameDays === null) {
		deps.log('schedule: malformed or empty response');
		return null;
	}
	const present = new Set<string>();
	for (const response of responses) {
		for (const day of (response as { gameWeek: { date: string }[] }).gameWeek) {
			present.add(day.date);
		}
	}
	for (let d = from; d <= to; d = addDays(d, 1)) {
		if (!present.has(d)) {
			deps.log(`schedule: gap check failed, ${d} is missing`);
			return null;
		}
	}
	const file: ScheduleFile = { generatedAt: nowIso, coverage: { from, to }, gameDays };
	return JSON.stringify(file);
}

export async function runPipeline(deps: PipelineDeps): Promise<PipelineOutput> {
	const now = deps.now();
	const nowIso = now.toISOString();
	const today = todayInTimeZone(now, nhl.timeZone);
	const files = new Map<string, string>();

	const previous = await readPreviousArticles(deps);
	const feeds = await fetchFeeds(deps);
	const fetchedIso = deps.now().toISOString();
	const incoming = toArticles(deps, feeds, fetchedIso);
	const merged = mergeArticles(previous, incoming, fetchedIso, WINDOW_DAYS);
	const byDay = groupByDay(merged);
	const days = [...byDay.keys()].sort();
	for (const day of days) files.set(`nhl/news/${day}.json`, JSON.stringify(byDay.get(day)));
	files.set(INDEX_PATH, JSON.stringify({ generatedAt: nowIso, days }));

	const schedule = await buildSchedule(deps, today, nowIso);
	if (schedule !== null) files.set(SCHEDULE_PATH, schedule);
	else {
		const prev = await deps.readPrevious(SCHEDULE_PATH);
		if (prev !== null) {
			deps.log('schedule: keeping the previous schedule.json');
			files.set(SCHEDULE_PATH, prev);
		} else deps.log('schedule: no previous schedule, omitting schedule.json');
	}
	return { files };
}
