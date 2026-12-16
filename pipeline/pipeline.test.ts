import { describe, expect, it, vi } from 'vitest';
import type { ScheduleFile } from '../src/lib/core/data-files';
import { addDays, type GameDate } from '../src/lib/core/game-date';
import type { Article, NewsIndex } from '../src/lib/news/types';
import { NHL_TEAM_COUNT } from './transform/nhl-standings';
import { hasUsableOutput } from './output-guard';
import { NHL_TRADE_SEASON } from '../src/lib/leagues/nhl-trades';
import type { TradesFile } from '../src/lib/trades/types';
import { runPipeline, type PipelineDeps } from './pipeline';

vi.mock('./transform/to-article', async (importOriginal) => {
	const actual = await importOriginal<typeof import('./transform/to-article')>();
	return {
		...actual,
		toArticle: (
			...args: Parameters<typeof actual.toArticle>
		): ReturnType<typeof actual.toArticle> => {
			if (args[1].id === 'yahoo') throw new Error('conversion exploded');
			return actual.toArticle(...args);
		}
	};
});

const LONG = 'Lorem ipsum dolor sit amet. '.repeat(15);

function rss(title: string): string {
	return `<?xml version="1.0"?><rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/"><channel><item>
<title>${title}</title><link>https://www.dailyfaceoff.com/a/1</link><guid>g-1</guid>
<pubDate>Wed, 02 Dec 2026 15:00:00 GMT</pubDate><category>NHL</category>
<description>short</description><content:encoded><![CDATA[<p>${LONG}</p>]]></content:encoded></item></channel></rss>`;
}
const ONE_ITEM_RSS = rss('Original title');
const SAME_ITEM_EDITED_RSS = rss('Edited title');

const PREV_SCHEDULE_JSON = JSON.stringify({
	generatedAt: '2026-12-03T09:00:00.000Z',
	coverage: { from: '2026-11-03', to: '2026-12-10' },
	gameDays: [{ gameDate: '2026-12-01', firstStartUTC: '2026-12-01T23:00:00Z' }]
});
const PREV_ARTICLE: Article = {
	id: 'prev-1',
	sourceId: 'dailyfaceoff',
	title: 'Previous title',
	link: 'https://www.dailyfaceoff.com/a/prev',
	summary: 's',
	contentHtml: null,
	published: '2026-12-02T15:00:00.000Z',
	updated: null,
	firstSeen: '2026-12-02T16:00:00.000Z'
};

type Mode = boolean | 'one-week-fails';

interface Opts {
	feeds: Record<string, string | Error>;
	scheduleOk: Mode;
	previousSchedule?: string;
	previousFiles?: Record<string, string>;
	tradesHtml?: string;
}

function weekJson(start: string, days: number): string {
	const gameWeek = [];
	for (let i = 0; i < days; i++) {
		const date = addDays(start as GameDate, i);
		gameWeek.push({
			date,
			games: i % 2 === 0 ? [{ startTimeUTC: `${date}T23:00:00Z` }] : []
		});
	}
	return JSON.stringify({ gameWeek });
}

function fakeDeps(opts: Opts): PipelineDeps & { logged: string[] } {
	const logged: string[] = [];
	const previous: Record<string, string> = { ...opts.previousFiles };
	if (opts.previousSchedule) previous['nhl/schedule.json'] = opts.previousSchedule;
	return {
		logged,
		now: () => new Date('2026-12-03T10:00:00Z'),
		log: (m) => void logged.push(m),
		readPrevious: (path) => Promise.resolve(previous[path] ?? null),
		fetchText: (url) => {
			if (url === NHL_TRADE_SEASON.url) {
				return opts.tradesHtml === undefined
					? Promise.reject(new Error('no trades page'))
					: Promise.resolve(opts.tradesHtml);
			}
			if (url.startsWith('https://api-web.nhle.com/v1/schedule/')) {
				const start = url.split('/').pop()!;
				const mode = opts.scheduleOk;
				if (mode === false || (mode === 'one-week-fails' && start === '2026-11-10'))
					return Promise.reject(new Error('boom'));
				return Promise.resolve(weekJson(start, 7));
			}
			for (const [id, value] of Object.entries(opts.feeds)) {
				if (url.includes(id)) {
					return value instanceof Error ? Promise.reject(value) : Promise.resolve(value);
				}
			}
			return Promise.reject(new Error('no feed'));
		}
	};
}

describe('runPipeline', () => {
	it('writes schedule, index and day files from feeds and schedule', async () => {
		const out = await runPipeline(
			fakeDeps({ feeds: { dailyfaceoff: ONE_ITEM_RSS }, scheduleOk: true })
		);
		expect([...out.files.keys()].sort()).toEqual([
			'nhl/news/2026-12-03.json',
			'nhl/news/index.json',
			'nhl/schedule.json'
		]);
		expect((JSON.parse(out.files.get('nhl/schedule.json')!) as ScheduleFile).coverage).toEqual({
			from: '2026-11-03',
			to: '2026-12-10'
		});
		const index = JSON.parse(out.files.get('nhl/news/index.json')!) as NewsIndex;
		expect(index.days).toEqual(['2026-12-03']);
		expect(index.generatedAt).toBe('2026-12-03T10:00:00.000Z');
	});

	it('writes games and standings files when the fakes serve them', async () => {
		const deps = fakeDeps({ feeds: {}, scheduleOk: true });
		const base = deps.fetchText.bind(deps);
		const team = (abbrev: string, score: number): unknown => ({
			abbrev,
			placeName: { default: abbrev },
			commonName: { default: 'Team' },
			score
		});
		deps.fetchText = (url) => {
			const week = /v1\/schedule\/(.+)$/.exec(url);
			if (week) {
				const gameWeek = Array.from({ length: 7 }, (_, i) => {
					const date = addDays(week[1] as GameDate, i);
					return {
						date,
						games:
							i === 0
								? [
										{
											id: 1000 + Number(date.slice(5, 7)) * 40 + Number(date.slice(8)),
											gameType: 2,
											gameState: 'OFF',
											gameScheduleState: 'OK',
											startTimeUTC: `${date}T23:00:00Z`,
											awayTeam: team('AAA', 1),
											homeTeam: team('BBB', 2),
											gameOutcome: { lastPeriodType: 'REG' }
										}
									]
								: []
					};
				});
				return Promise.resolve(JSON.stringify({ gameWeek }));
			}
			const standings = /v1\/standings\/(.+)$/.exec(url);
			if (standings) {
				return Promise.resolve(
					JSON.stringify({
						standings: Array.from({ length: NHL_TEAM_COUNT }, (_, i) => ({
							date: standings[1],
							conferenceAbbrev: 'E',
							conferenceName: 'Eastern',
							divisionAbbrev: 'A',
							divisionName: 'Atlantic',
							divisionSequence: 1,
							conferenceSequence: 1,
							wildcardSequence: 0,
							leagueSequence: i + 1,
							teamAbbrev: { default: `T${i}` },
							teamName: { default: `Team ${i}` },
							teamCommonName: { default: 'Team' },
							gamesPlayed: 30,
							wins: 20,
							losses: 5,
							otLosses: 5,
							points: 45,
							pointPctg: 0.75,
							regulationWins: 17,
							goalDifferential: 22,
							l10Wins: 7,
							l10Losses: 2,
							l10OtLosses: 1,
							streakCode: 'W',
							streakCount: 3
						}))
					})
				);
			}
			return base(url);
		};
		const out = await runPipeline(deps);
		const keys = [...out.files.keys()];
		expect(keys).toContain('nhl/games/index.json');
		expect(keys.filter((k) => /^nhl\/games\/2026/.test(k)).length).toBeGreaterThan(0);
		expect(keys).toContain('nhl/standings/index.json');
		expect(keys).toContain('nhl/standings/2026-12-03.json');
		expect(keys.filter((k) => /^nhl\/standings\/2026/.test(k))).toHaveLength(31);
	});

	it('continues when one feed fails and logs it', async () => {
		const deps = fakeDeps({
			feeds: { dailyfaceoff: ONE_ITEM_RSS, yahoo: new Error('boom') },
			scheduleOk: true
		});
		const out = await runPipeline(deps);
		expect(out.files.has('nhl/news/2026-12-03.json')).toBe(true);
		expect(deps.logged.some((m) => m.includes('yahoo'))).toBe(true);
	});

	it('writes nhl/trades.json and counts trades as fetched', async () => {
		const body =
			'*Intro.***DECEMBER 10:** Buffalo Sabres acquire forward A from the New York Rangers for forward B. | **[Headline](https://www.nhl.com/news/a)**';
		const tradesHtml = `<script type="application/ld&#x2B;json">${JSON.stringify({
			'@type': 'NewsArticle',
			articleBody: body
		})}</script>`;
		const out = await runPipeline(
			fakeDeps({ feeds: { dailyfaceoff: new Error('down') }, scheduleOk: false, tradesHtml })
		);
		expect(out.fetched.trades).toBe(true);
		const file = JSON.parse(out.files.get('nhl/trades.json')!) as TradesFile;
		expect(file.trades.map((t) => t.id)).toEqual(['2026-12-10|https://www.nhl.com/news/a']);
		expect(hasUsableOutput(out)).toBe(true);
	});

	it('writes no trades file when the trades page fails without history', async () => {
		const out = await runPipeline(fakeDeps({ feeds: {}, scheduleOk: true }));
		expect(out.fetched.trades).toBe(false);
		expect(out.files.has('nhl/trades.json')).toBe(false);
	});

	it('counts the feeds that were fetched', async () => {
		const deps = fakeDeps({
			feeds: { dailyfaceoff: ONE_ITEM_RSS, yahoo: new Error('boom') },
			scheduleOk: true
		});
		expect((await runPipeline(deps)).fetched.feeds).toBe(1);
	});

	it('counts nothing fetched when every feed and the schedule fail, even with history', async () => {
		const out = await runPipeline(
			fakeDeps({
				feeds: { dailyfaceoff: new Error('down'), yahoo: new Error('down') },
				scheduleOk: false,
				previousSchedule: PREV_SCHEDULE_JSON,
				previousFiles: {
					'nhl/news/index.json': JSON.stringify({ generatedAt: 'x', days: ['2026-12-02'] }),
					'nhl/news/2026-12-02.json': JSON.stringify([PREV_ARTICLE])
				}
			})
		);
		expect(out.fetched).toEqual({ feeds: 0, schedule: false, standings: 0, trades: false });
		expect(out.files.has('nhl/news/2026-12-02.json')).toBe(true);
		expect(out.files.get('nhl/schedule.json')).toBe(PREV_SCHEDULE_JSON);
		expect(hasUsableOutput(out)).toBe(false);
	});

	it('continues when converting one source throws and logs it', async () => {
		const deps = fakeDeps({
			feeds: { dailyfaceoff: ONE_ITEM_RSS, yahoo: ONE_ITEM_RSS },
			scheduleOk: true
		});
		const out = await runPipeline(deps);
		const day = JSON.parse(out.files.get('nhl/news/2026-12-03.json')!) as Article[];
		expect(day.length).toBeGreaterThan(0);
		expect(day.every((a) => a.sourceId === 'dailyfaceoff')).toBe(true);
		expect(deps.logged.some((m) => m.includes('yahoo') && m.includes('conversion exploded'))).toBe(
			true
		);
		expect(deps.logged.some((m) => m.startsWith('yahoo:') && m.includes('NHL articles'))).toBe(
			false
		);
	});

	it('keeps the previous schedule when any schedule week fails', async () => {
		const out = await runPipeline(
			fakeDeps({ feeds: {}, scheduleOk: 'one-week-fails', previousSchedule: PREV_SCHEDULE_JSON })
		);
		expect(out.files.get('nhl/schedule.json')).toBe(PREV_SCHEDULE_JSON);
	});

	it('omits schedule.json when a week fails and there is no previous schedule', async () => {
		const out = await runPipeline(fakeDeps({ feeds: {}, scheduleOk: 'one-week-fails' }));
		expect(out.files.has('nhl/schedule.json')).toBe(false);
	});

	it('keeps first-seen snapshots from previous day files', async () => {
		const first = await runPipeline(
			fakeDeps({ feeds: { dailyfaceoff: ONE_ITEM_RSS }, scheduleOk: true })
		);
		const fresh = JSON.parse(first.files.get('nhl/news/2026-12-03.json')!) as Article[];
		const stored = { ...fresh[0], firstSeen: '2026-12-02T16:00:00.000Z' };
		const out = await runPipeline(
			fakeDeps({
				feeds: { dailyfaceoff: SAME_ITEM_EDITED_RSS },
				scheduleOk: true,
				previousFiles: {
					'nhl/news/index.json': JSON.stringify({ generatedAt: 'x', days: ['2026-12-02'] }),
					'nhl/news/2026-12-02.json': JSON.stringify([stored])
				}
			})
		);
		expect(out.files.has('nhl/news/2026-12-03.json')).toBe(false);
		const day = JSON.parse(out.files.get('nhl/news/2026-12-02.json')!) as Article[];
		expect(day[0].title).toBe('Original title');
	});

	it('skips unsafe day keys, drops invalid articles and tolerates bad JSON', async () => {
		const deps = fakeDeps({
			feeds: {},
			scheduleOk: true,
			previousFiles: {
				'nhl/news/index.json': JSON.stringify({
					generatedAt: 'x',
					days: ['../../etc/passwd', '2026-12-02', '2026-12-01']
				}),
				'nhl/news/2026-12-02.json': JSON.stringify([
					{ ...PREV_ARTICLE, contentHtml: '<p>ok</p><script>alert(1)</script>' },
					{ id: 1 }
				]),
				'nhl/news/2026-12-01.json': 'not json'
			}
		});
		const out = await runPipeline(deps);
		const day = JSON.parse(out.files.get('nhl/news/2026-12-02.json')!) as Article[];
		expect(day).toHaveLength(1);
		expect(day[0].contentHtml).not.toContain('script');
		expect(deps.logged.some((m) => m.includes('../../etc/passwd'))).toBe(true);
	});

	it('drops previous articles from unlisted sources and logs how many', async () => {
		const deps = fakeDeps({
			feeds: {},
			scheduleOk: true,
			previousFiles: {
				'nhl/news/index.json': JSON.stringify({ generatedAt: 'x', days: ['2026-12-02'] }),
				'nhl/news/2026-12-02.json': JSON.stringify([
					PREV_ARTICLE,
					{ ...PREV_ARTICLE, id: 'gone-1', sourceId: 'retired-source' }
				])
			}
		});
		const out = await runPipeline(deps);
		const day = JSON.parse(out.files.get('nhl/news/2026-12-02.json')!) as Article[];
		expect(day).toEqual([PREV_ARTICLE]);
		expect(deps.logged).toContain('dropped 1 previous article(s) from unlisted sources');
	});

	it('removes a day whose previous articles all came from unlisted sources', async () => {
		const out = await runPipeline(
			fakeDeps({
				feeds: {},
				scheduleOk: true,
				previousFiles: {
					'nhl/news/index.json': JSON.stringify({
						generatedAt: 'x',
						days: ['2026-12-01', '2026-12-02']
					}),
					'nhl/news/2026-12-01.json': JSON.stringify([
						{
							...PREV_ARTICLE,
							id: 'gone-2',
							sourceId: 'retired-source',
							published: '2026-12-01T15:00:00.000Z',
							firstSeen: '2026-12-01T16:00:00.000Z'
						}
					]),
					'nhl/news/2026-12-02.json': JSON.stringify([PREV_ARTICLE])
				}
			})
		);
		expect(out.files.has('nhl/news/2026-12-01.json')).toBe(false);
		const index = JSON.parse(out.files.get('nhl/news/index.json')!) as NewsIndex;
		expect(index.days).toEqual(['2026-12-02']);
	});

	it('logs nothing about unlisted sources when every previous article is listed', async () => {
		const deps = fakeDeps({
			feeds: {},
			scheduleOk: true,
			previousFiles: {
				'nhl/news/index.json': JSON.stringify({ generatedAt: 'x', days: ['2026-12-02'] }),
				'nhl/news/2026-12-02.json': JSON.stringify([PREV_ARTICLE])
			}
		});
		await runPipeline(deps);
		expect(deps.logged.some((m) => m.includes('unlisted'))).toBe(false);
	});

	it('rejects when reading the previous index throws', async () => {
		const deps = fakeDeps({ feeds: { dailyfaceoff: ONE_ITEM_RSS }, scheduleOk: true });
		deps.readPrevious = (path) => Promise.reject(new Error(`network down reading ${path}`));
		await expect(runPipeline(deps)).rejects.toThrow('nhl/news/index.json');
	});

	it('runs normally with a missing (null) previous index and stamps firstSeen = now', async () => {
		const out = await runPipeline(
			fakeDeps({ feeds: { dailyfaceoff: ONE_ITEM_RSS }, scheduleOk: true })
		);
		const day = JSON.parse(out.files.get('nhl/news/2026-12-03.json')!) as Article[];
		expect(day[0].firstSeen).toBe('2026-12-03T10:00:00.000Z');
	});

	it('logs a missing previous index', async () => {
		const deps = fakeDeps({ feeds: {}, scheduleOk: true });
		await runPipeline(deps);
		expect(deps.logged).toContain('previous news index not found, starting with empty history');
	});

	it('logs a listed previous day file that is missing', async () => {
		const deps = fakeDeps({
			feeds: {},
			scheduleOk: true,
			previousFiles: {
				'nhl/news/index.json': JSON.stringify({ generatedAt: 'x', days: ['2026-12-02'] })
			}
		});
		await runPipeline(deps);
		expect(deps.logged).toContain('previous day file 2026-12-02 not found');
	});

	it('stamps firstSeen from a now() read after the fetch', async () => {
		const deps = fakeDeps({ feeds: { dailyfaceoff: ONE_ITEM_RSS }, scheduleOk: true });
		let calls = 0;
		deps.now = () => new Date(Date.UTC(2026, 11, 3, 10, 5 * calls++));
		const out = await runPipeline(deps);
		const day = JSON.parse(out.files.get('nhl/news/2026-12-03.json')!) as Article[];
		expect(day[0].firstSeen).toBe('2026-12-03T10:05:00.000Z');
		expect((JSON.parse(out.files.get('nhl/news/index.json')!) as NewsIndex).generatedAt).toBe(
			'2026-12-03T10:00:00.000Z'
		);
	});

	it('treats an invalid previous index as empty', async () => {
		const out = await runPipeline(
			fakeDeps({
				feeds: {},
				scheduleOk: true,
				previousFiles: { 'nhl/news/index.json': 'garbage' }
			})
		);
		expect((JSON.parse(out.files.get('nhl/news/index.json')!) as NewsIndex).days).toEqual([]);
	});
});
