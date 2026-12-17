import { describe, expect, it } from 'vitest';
import type { GameDate } from '../../src/lib/core/game-date';
import { NHL_TEAM_COUNT } from '../transform/nhl-standings';
import { NHL_TRADE_SEASON } from '../../src/lib/leagues/nhl-trades';
import { createNhlAdapter } from './nhl';

const FROM = '2026-12-01' as GameDate;
const TO = '2026-12-14' as GameDate;
const SCHED = 'https://api-web.nhle.com/v1/schedule/';
const STAND = 'https://api-web.nhle.com/v1/standings/';

function game(id: number, start: string, overrides: Record<string, unknown> = {}): unknown {
	return {
		id,
		gameType: 2,
		gameState: 'OFF',
		gameScheduleState: 'OK',
		startTimeUTC: start,
		awayTeam: {
			abbrev: 'COL',
			placeName: { default: 'Colorado' },
			commonName: { default: 'Avalanche' },
			score: 2
		},
		homeTeam: {
			abbrev: 'NYI',
			placeName: { default: 'New York' },
			commonName: { default: 'Islanders' },
			score: 1
		},
		gameOutcome: { lastPeriodType: 'REG' },
		...overrides
	};
}

/** A week of 7 days from `start`; games only on the first day. */
function week(start: string, games: unknown[]): string {
	const base = Date.parse(`${start}T00:00:00Z`);
	const gameWeek = Array.from({ length: 7 }, (_, i) => ({
		date: new Date(base + i * 86_400_000).toISOString().slice(0, 10),
		games: i === 0 ? games : []
	}));
	return JSON.stringify({ gameWeek });
}

function setup(responses: Record<string, string | Error>): {
	adapter: ReturnType<typeof createNhlAdapter>;
	logs: string[];
	urls: string[];
} {
	const logs: string[] = [];
	const urls: string[] = [];
	const adapter = createNhlAdapter({
		fetchText(url) {
			urls.push(url);
			const r = responses[url];
			if (r === undefined) return Promise.reject(new Error('404'));
			if (r instanceof Error) return Promise.reject(r);
			return Promise.resolve(r);
		},
		log: (m) => logs.push(m)
	});
	return { adapter, logs, urls };
}

const okWeeks = (): Record<string, string> => ({
	[`${SCHED}2026-12-01`]: week('2026-12-01', [game(1, '2026-12-02T00:00:00Z')]),
	[`${SCHED}2026-12-08`]: week('2026-12-08', [game(2, '2026-12-09T00:00:00Z')])
});

function standingsJson(date: string): string {
	return JSON.stringify({
		standings: Array.from({ length: NHL_TEAM_COUNT }, (_, i) => ({
			date,
			conferenceAbbrev: 'W',
			conferenceName: 'Western',
			divisionAbbrev: 'C',
			divisionName: 'Central',
			divisionSequence: 1,
			conferenceSequence: 2,
			wildcardSequence: 0,
			leagueSequence: 1,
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
	});
}

describe('createNhlAdapter.fetchSchedule', () => {
	it('returns gameDays and games for a complete range, fetching 7-day week starts', async () => {
		const { adapter, urls } = setup(okWeeks());
		const result = await adapter.fetchSchedule(FROM, TO);
		expect(urls).toEqual([`${SCHED}2026-12-01`, `${SCHED}2026-12-08`]);
		expect(result!.gameDays.map((d) => d.gameDate)).toEqual(['2026-12-01', '2026-12-08']);
		expect(result!.games!.map((g) => g.id)).toEqual([1, 2]);
	});

	it('returns null when a week fetch throws', async () => {
		const { adapter, logs } = setup({
			...okWeeks(),
			[`${SCHED}2026-12-08`]: new Error('boom')
		});
		expect(await adapter.fetchSchedule(FROM, TO)).toBeNull();
		expect(logs).toEqual(['schedule: week 2026-12-08 fetch failed (boom)']);
	});

	it('returns null on invalid JSON', async () => {
		const { adapter, logs } = setup({ ...okWeeks(), [`${SCHED}2026-12-01`]: '<html>' });
		expect(await adapter.fetchSchedule(FROM, TO)).toBeNull();
		expect(logs).toEqual(['schedule: week 2026-12-01 is not valid JSON']);
	});

	it('returns null on a malformed response', async () => {
		const { adapter, logs } = setup({ ...okWeeks(), [`${SCHED}2026-12-01`]: '{"gameWeek":[]}' });
		expect(await adapter.fetchSchedule(FROM, TO)).toBeNull();
		expect(logs).toEqual(['schedule: malformed or empty response']);
	});

	it('returns null when a date in range is missing (gap check)', async () => {
		const { adapter, logs } = setup({
			[`${SCHED}2026-12-01`]: week('2026-12-01', []),
			[`${SCHED}2026-12-08`]: JSON.stringify({
				gameWeek: [{ date: '2026-12-08', games: [game(2, '2026-12-09T00:00:00Z')] }]
			})
		});
		expect(await adapter.fetchSchedule(FROM, TO)).toBeNull();
		expect(logs).toEqual(['schedule: gap check failed, 2026-12-09 is missing']);
	});

	it('returns gameDays with games null when a game is malformed but startTimeUTC is valid', async () => {
		const bad = game(3, '2026-12-02T01:00:00Z', { awayTeam: { abbrev: 'COL', score: 2 } });
		const { adapter, logs } = setup({
			...okWeeks(),
			[`${SCHED}2026-12-01`]: week('2026-12-01', [game(1, '2026-12-02T00:00:00Z'), bad])
		});
		const result = await adapter.fetchSchedule(FROM, TO);
		expect(result!.gameDays).toHaveLength(2);
		expect(result!.games).toBeNull();
		expect(logs).toHaveLength(1);
	});
});

describe('createNhlAdapter.fetchStandings', () => {
	it('returns a snapshot for the requested date', async () => {
		const { adapter, urls } = setup({ [`${STAND}2026-12-07`]: standingsJson('2026-12-07') });
		const snap = await adapter.fetchStandings('2026-12-07' as GameDate);
		expect(urls).toEqual([`${STAND}2026-12-07`]);
		expect(snap!.date).toBe('2026-12-07');
		expect(snap!.rows).toHaveLength(NHL_TEAM_COUNT);
	});

	it('returns null on a fetch error', async () => {
		const { adapter, logs } = setup({ [`${STAND}2026-12-07`]: new Error('boom') });
		expect(await adapter.fetchStandings('2026-12-07' as GameDate)).toBeNull();
		expect(logs).toEqual(['standings: 2026-12-07 fetch failed (boom)']);
	});

	it('returns null for invalid JSON', async () => {
		const { adapter } = setup({ [`${STAND}2026-12-07`]: 'nope' });
		expect(await adapter.fetchStandings('2026-12-07' as GameDate)).toBeNull();
	});

	it('returns null for an empty standings list', async () => {
		const { adapter } = setup({ [`${STAND}2026-12-07`]: '{"standings":[]}' });
		expect(await adapter.fetchStandings('2026-12-07' as GameDate)).toBeNull();
	});

	it('returns null when the rows carry another date', async () => {
		const { adapter } = setup({ [`${STAND}2026-12-07`]: standingsJson('2026-12-08') });
		expect(await adapter.fetchStandings('2026-12-07' as GameDate)).toBeNull();
	});
});

describe('createNhlAdapter never rejects', () => {
	it('resolves to null when fetchText throws synchronously', async () => {
		const adapter = createNhlAdapter({
			fetchText: () => {
				throw new Error('sync');
			},
			log: () => {}
		});
		await expect(adapter.fetchSchedule(FROM, TO)).resolves.toBeNull();
		await expect(adapter.fetchStandings(FROM)).resolves.toBeNull();
		await expect(adapter.fetchTrades()).resolves.toBeNull();
	});
});

describe('fetchTrades', () => {
	const URL = NHL_TRADE_SEASON.url;
	const page = (body: string): string =>
		`<script type="application/ld&#x2B;json">${JSON.stringify({ '@type': 'NewsArticle', articleBody: body })}</script>`;
	const LINE =
		'**DECEMBER 10:** Buffalo Sabres acquire forward A from the New York Rangers for forward B.';

	it("parses the season's trade list", async () => {
		const { adapter, urls } = setup({ [URL]: page(`*Intro.*${LINE}**SMARCH 1:** odd`) });
		const trades = await adapter.fetchTrades();
		expect(urls).toEqual([URL]);
		expect(trades?.map((t) => t.id)).toEqual(['2026-12-10|BUF-NYR']);
	});

	it('logs dropped entries', async () => {
		const { adapter, logs } = setup({ [URL]: page(`*Intro.*${LINE}**SMARCH 1:** odd`) });
		await adapter.fetchTrades();
		expect(logs.join('\n')).toMatch(/dropped 1/);
	});

	it('logs when the last entry is dropped for having no link', async () => {
		const { adapter, logs } = setup({
			[URL]: page(
				`*Intro.*${LINE} | **[H](https://www.nhl.com/news/a)****JULY 1:** Odd deal. More later.`
			)
		});
		const trades = await adapter.fetchTrades();
		expect(trades?.map((t) => t.date)).toEqual(['2026-12-10']);
		expect(logs).toContain('trades: dropped the last entry, it has no headline link yet');
	});

	it('returns null when the only entry has no link', async () => {
		const { adapter, logs } = setup({ [URL]: page(`*Intro.*${LINE}`) });
		expect(await adapter.fetchTrades()).toBeNull();
		expect(logs).toContain('trades: dropped the last entry, it has no headline link yet');
	});

	it('returns null and logs when the fetch fails', async () => {
		const { adapter, logs } = setup({ [URL]: new Error('boom') });
		expect(await adapter.fetchTrades()).toBeNull();
		expect(logs.join('\n')).toMatch(/trades.*boom/);
	});

	it('returns null without an article body', async () => {
		const { adapter, logs } = setup({ [URL]: '<p>changed layout</p>' });
		expect(await adapter.fetchTrades()).toBeNull();
		expect(logs.join('\n')).toMatch(/trades/);
	});

	it('returns null when no trades parse', async () => {
		const { adapter } = setup({ [URL]: page('*Intro, no trades yet.*') });
		expect(await adapter.fetchTrades()).toBeNull();
	});
});

describe('fetchLogo', () => {
	const SVG =
		'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 640"><path d="M0 0h1"/></svg>';
	const URL = 'https://assets.nhle.com/logos/nhl/svg/EDM_light.svg';

	it('requests the NHL asset and returns the SVG', async () => {
		const { adapter, urls } = setup({ [URL]: SVG });
		expect(await adapter.fetchLogo('EDM', 'light')).toBe(SVG);
		expect(urls).toEqual([URL]);
	});

	it('returns null and logs when the fetch throws', async () => {
		const { adapter, logs } = setup({ [URL]: new Error('boom') });
		expect(await adapter.fetchLogo('EDM', 'light')).toBeNull();
		expect(logs.join('\n')).toContain('EDM');
	});

	it('returns null and logs when the body is not an SVG', async () => {
		const { adapter, logs } = setup({ [URL]: '<html>nope</html>' });
		expect(await adapter.fetchLogo('EDM', 'light')).toBeNull();
		expect(logs.join('\n')).toContain('EDM');
	});

	it('returns null without fetching for an invalid abbreviation', async () => {
		const { adapter, urls } = setup({});
		expect(await adapter.fetchLogo('../x', 'light')).toBeNull();
		expect(urls).toEqual([]);
	});
});
