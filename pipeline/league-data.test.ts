import { describe, expect, it } from 'vitest';
import type { GameDay } from '../src/lib/core/cutoff';
import type { DateIndex, Game, GamesFile, ScheduleFile } from '../src/lib/core/data-files';
import type { GameDate } from '../src/lib/core/game-date';
import { nhl } from '../src/lib/leagues/nhl';
import type { StandingsRow, StandingsSnapshot } from '../src/lib/leagues/types';
import type { LeagueAdapter, LeagueSchedule } from './adapters/league';
import { buildLeagueFiles, MAX_REUSE_AGE_MS } from './league-data';

const NOW = new Date('2026-12-03T10:00:00Z');
const D = (s: string): GameDate => s as GameDate;

const GAME_DAYS: GameDay[] = [
	{ gameDate: D('2026-12-01'), firstStartUTC: '2026-12-01T23:00:00Z' },
	{ gameDate: D('2026-12-02'), firstStartUTC: '2026-12-02T18:00:00Z' },
	{ gameDate: D('2026-12-03'), firstStartUTC: '2026-12-03T23:00:00Z' }
];

function game(id: number, gameDate: string): Game {
	return {
		id,
		gameDate: D(gameDate),
		startTimeUTC: `${gameDate}T23:00:00Z`,
		regularSeason: true,
		away: { abbrev: 'AAA', name: 'Alpha Aces' },
		home: { abbrev: 'BBB', name: 'Beta Bears' },
		status: 'final',
		awayScore: 1,
		homeScore: 2,
		end: 'REG'
	};
}

const ROW: StandingsRow = {
	teamAbbrev: 'AAA',
	teamName: 'Alpha Aces',
	teamCommonName: 'Aces',
	conference: 'E',
	conferenceName: 'Eastern',
	division: 'A',
	divisionName: 'Atlantic',
	divisionRank: 1,
	conferenceRank: 1,
	wildCardRank: 0,
	leagueRank: 1,
	gamesPlayed: 10,
	wins: 6,
	losses: 3,
	otLosses: 1,
	points: 13,
	pointPct: 0.65,
	regulationWins: 5,
	goalDiff: 4,
	l10Wins: 6,
	l10Losses: 3,
	l10OtLosses: 1,
	streakCode: 'W',
	streakCount: 2
};

function snapshot(date: string): StandingsSnapshot {
	return { date: D(date), rows: [ROW] };
}

interface FakeAdapter extends LeagueAdapter {
	standingsCalls: string[];
	logoCalls: string[];
}

const SVG =
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 640"><path d="M0 0h1"/></svg>';

function fakeAdapter(opts: {
	schedule: LeagueSchedule | null;
	standings?: (date: string) => StandingsSnapshot | null;
	logo?: (abbrev: string, variant: string) => string | null;
}): FakeAdapter {
	const standingsCalls: string[] = [];
	const logoCalls: string[] = [];
	return {
		league: nhl,
		standingsCalls,
		logoCalls,
		fetchLogo: (abbrev, variant) => {
			logoCalls.push(`${abbrev}-${variant}`);
			return Promise.resolve(opts.logo ? opts.logo(abbrev, variant) : SVG);
		},
		fetchSchedule: () => Promise.resolve(opts.schedule),
		fetchTrades: () => Promise.resolve(null),
		fetchStandings: (date) => {
			standingsCalls.push(date);
			return Promise.resolve(opts.standings ? opts.standings(date) : snapshot(date));
		}
	};
}

function fakeDeps(previous: Record<string, string> = {}): {
	readPrevious: (path: string) => Promise<string | null>;
	log: (m: string) => void;
	logged: string[];
} {
	const logged: string[] = [];
	return {
		logged,
		log: (m) => void logged.push(m),
		readPrevious: (path) => Promise.resolve(previous[path] ?? null)
	};
}

const GOOD_SCHEDULE: LeagueSchedule = {
	gameDays: GAME_DAYS,
	games: [game(1, '2026-12-01'), game(2, '2026-12-01'), game(3, '2026-12-02')]
};

function scheduleText(generatedAt: string): string {
	const file: ScheduleFile = {
		generatedAt,
		coverage: { from: D('2026-11-03'), to: D('2026-12-10') },
		gameDays: GAME_DAYS
	};
	return JSON.stringify(file);
}

function gamesPrevious(generatedAt: string): Record<string, string> {
	const index: DateIndex = { generatedAt, dates: [D('2026-12-01')] };
	const file: GamesFile = { gameDate: D('2026-12-01'), games: [game(1, '2026-12-01')] };
	return {
		'nhl/games/index.json': JSON.stringify(index),
		'nhl/games/2026-12-01.json': JSON.stringify(file)
	};
}

function standingsPrevious(
	dates: string[],
	fetchedAt: string | null = '2026-12-03T09:00:00.000Z'
): Record<string, string> {
	const out: Record<string, string> = {
		'nhl/standings/index.json': JSON.stringify({
			generatedAt: '2026-12-03T09:00:00.000Z',
			dates
		})
	};
	for (const date of dates) {
		out[`nhl/standings/${date}.json`] = JSON.stringify(
			fetchedAt === null ? snapshot(date) : { ...snapshot(date), fetchedAt }
		);
	}
	return out;
}

function allDates(from: string, to: string): string[] {
	const dates: string[] = [];
	for (let t = Date.parse(from); t <= Date.parse(to); t += 86400000) {
		dates.push(new Date(t).toISOString().slice(0, 10));
	}
	return dates;
}

describe('buildLeagueFiles', () => {
	it('writes one games file per game date with games plus an index', async () => {
		const { files } = await buildLeagueFiles(
			fakeAdapter({ schedule: GOOD_SCHEDULE }),
			fakeDeps(),
			NOW
		);
		expect(files.has('nhl/schedule.json')).toBe(true);
		const day1 = JSON.parse(files.get('nhl/games/2026-12-01.json')!) as GamesFile;
		expect(day1.games.map((g) => g.id)).toEqual([1, 2]);
		expect(files.has('nhl/games/2026-12-02.json')).toBe(true);
		expect(files.has('nhl/games/2026-12-03.json')).toBe(false);
		const index = JSON.parse(files.get('nhl/games/index.json')!) as DateIndex;
		expect(index.dates).toEqual(['2026-12-01', '2026-12-02']);
		expect(index.generatedAt).toBe(NOW.toISOString());
	});

	it('writes no games index when there are no games', async () => {
		const { files } = await buildLeagueFiles(
			fakeAdapter({ schedule: { gameDays: GAME_DAYS, games: [] } }),
			fakeDeps(),
			NOW
		);
		expect(files.has('nhl/games/index.json')).toBe(false);
	});

	it('reuses a fresh previous schedule and games when the schedule fails', async () => {
		const generatedAt = '2026-12-02T12:00:00.000Z';
		const prevSchedule = scheduleText(generatedAt);
		const prev: Record<string, string> = {
			'nhl/schedule.json': prevSchedule,
			...gamesPrevious(generatedAt)
		};
		const { files } = await buildLeagueFiles(fakeAdapter({ schedule: null }), fakeDeps(prev), NOW);
		expect(files.get('nhl/schedule.json')).toBe(prevSchedule);
		expect(files.get('nhl/games/2026-12-01.json')).toBe(prev['nhl/games/2026-12-01.json']);
		const index = JSON.parse(files.get('nhl/games/index.json')!) as DateIndex;
		expect(index).toEqual({ generatedAt, dates: ['2026-12-01'] });
	});

	it('writes reused games and standings files back exactly as read', async () => {
		const generatedAt = '2026-12-02T12:00:00.000Z';
		const gamesDay: GamesFile = { gameDate: D('2026-12-01'), games: [game(1, '2026-12-01')] };
		const standingsDay = { ...snapshot('2026-11-10'), fetchedAt: '2026-12-03T09:00:00.000Z' };
		const prev: Record<string, string> = {
			'nhl/schedule.json': scheduleText(generatedAt),
			'nhl/games/index.json': JSON.stringify({ generatedAt, dates: ['2026-12-01'] }),
			'nhl/games/2026-12-01.json': JSON.stringify(gamesDay, null, 2),
			'nhl/standings/index.json': JSON.stringify({ generatedAt, dates: ['2026-11-10'] }),
			'nhl/standings/2026-11-10.json': JSON.stringify(standingsDay, null, '\t')
		};
		const adapter = fakeAdapter({ schedule: null });
		const { files } = await buildLeagueFiles(adapter, fakeDeps(prev), NOW);
		expect(adapter.standingsCalls).not.toContain('2026-11-10');
		expect(files.get('nhl/games/2026-12-01.json')).toBe(prev['nhl/games/2026-12-01.json']);
		expect(files.get('nhl/standings/2026-11-10.json')).toBe(prev['nhl/standings/2026-11-10.json']);
	});

	it('reports a reused schedule as not fetched', async () => {
		const prev = { 'nhl/schedule.json': scheduleText('2026-12-02T12:00:00.000Z') };
		const out = await buildLeagueFiles(fakeAdapter({ schedule: null }), fakeDeps(prev), NOW);
		expect(out.files.has('nhl/schedule.json')).toBe(true);
		expect(out.scheduleFetched).toBe(false);
	});

	it('reports a fetched schedule as fetched', async () => {
		const out = await buildLeagueFiles(fakeAdapter({ schedule: GOOD_SCHEDULE }), fakeDeps(), NOW);
		expect(out.scheduleFetched).toBe(true);
	});

	it('counts successful standings fetches', async () => {
		const ok = await buildLeagueFiles(fakeAdapter({ schedule: GOOD_SCHEDULE }), fakeDeps(), NOW);
		expect(ok.standingsFetched).toBe(31);
		const failing = fakeAdapter({ schedule: GOOD_SCHEDULE, standings: () => null });
		const none = await buildLeagueFiles(failing, fakeDeps(), NOW);
		expect(failing.standingsCalls).toHaveLength(3);
		expect(none.standingsFetched).toBe(0);
	});

	it('drops a previous schedule and games older than 24 hours when the schedule fails', async () => {
		const generatedAt = new Date(NOW.getTime() - MAX_REUSE_AGE_MS).toISOString();
		const prev = { 'nhl/schedule.json': scheduleText(generatedAt), ...gamesPrevious(generatedAt) };
		const deps = fakeDeps(prev);
		const { files } = await buildLeagueFiles(fakeAdapter({ schedule: null }), deps, NOW);
		expect(files.has('nhl/schedule.json')).toBe(false);
		expect(files.has('nhl/games/index.json')).toBe(false);
		expect(files.has('nhl/games/2026-12-01.json')).toBe(false);
		expect(deps.logged).toContain(
			'schedule: previous schedule.json is older than 24 hours, omitting it'
		);
	});

	it('drops a reused games file that no longer validates', async () => {
		const generatedAt = '2026-12-02T12:00:00.000Z';
		const prev = {
			'nhl/schedule.json': scheduleText(generatedAt),
			...gamesPrevious(generatedAt),
			'nhl/games/2026-12-01.json': '{"gameDate":"2026-12-01","games":[{"id":"x"}]}'
		};
		const { files } = await buildLeagueFiles(fakeAdapter({ schedule: null }), fakeDeps(prev), NOW);
		expect(files.has('nhl/games/2026-12-01.json')).toBe(false);
		expect(files.has('nhl/games/index.json')).toBe(false);
	});

	it('omits a previous schedule with unparseable JSON and logs why', async () => {
		const deps = fakeDeps({ 'nhl/schedule.json': 'garbage' });
		const { files } = await buildLeagueFiles(fakeAdapter({ schedule: null }), deps, NOW);
		expect(files.has('nhl/schedule.json')).toBe(false);
		expect(deps.logged).toContain('schedule: previous schedule.json is invalid, omitting it');
	});

	it('trusts the game days of a reused previous schedule for standings', async () => {
		const adapter = fakeAdapter({ schedule: null });
		const prev = {
			'nhl/schedule.json': scheduleText('2026-12-02T12:00:00.000Z'),
			...standingsPrevious(allDates('2026-11-03', '2026-12-03'))
		};
		await buildLeagueFiles(adapter, fakeDeps(prev), NOW);
		expect(adapter.standingsCalls).toEqual(['2026-12-02', '2026-12-03']);
	});

	it('keeps a reused schedule without coverage but does not trust its game days', async () => {
		const adapter = fakeAdapter({ schedule: null });
		const noCoverage = JSON.stringify({
			generatedAt: '2026-12-02T12:00:00.000Z',
			gameDays: GAME_DAYS
		});
		const prev = {
			'nhl/schedule.json': noCoverage,
			...standingsPrevious(allDates('2026-11-03', '2026-12-03'))
		};
		const { files } = await buildLeagueFiles(adapter, fakeDeps(prev), NOW);
		expect(files.get('nhl/schedule.json')).toBe(noCoverage);
		expect(adapter.standingsCalls).toHaveLength(31);
	});

	it('fetches all 31 standings dates on a first run', async () => {
		const adapter = fakeAdapter({ schedule: GOOD_SCHEDULE });
		const { files } = await buildLeagueFiles(adapter, fakeDeps(), NOW);
		expect(adapter.standingsCalls).toHaveLength(31);
		expect(adapter.standingsCalls[0]).toBe('2026-11-03');
		expect(adapter.standingsCalls[30]).toBe('2026-12-03');
		const index = JSON.parse(files.get('nhl/standings/index.json')!) as DateIndex;
		expect(index.dates).toHaveLength(31);
		expect(files.has('nhl/standings/2026-12-03.json')).toBe(true);
	});

	it('re-fetches only non-final dates when previous snapshots exist', async () => {
		const adapter = fakeAdapter({ schedule: GOOD_SCHEDULE });
		const prev = standingsPrevious(allDates('2026-11-03', '2026-12-03'));
		const { files } = await buildLeagueFiles(adapter, fakeDeps(prev), NOW);
		expect(adapter.standingsCalls).toEqual(['2026-12-02', '2026-12-03']);
		const index = JSON.parse(files.get('nhl/standings/index.json')!) as DateIndex;
		expect(index.dates).toHaveLength(31);
		expect(files.get('nhl/standings/2026-11-10.json')).toBe(prev['nhl/standings/2026-11-10.json']);
	});

	it('re-fetches previous standings files that lack leagueRank', async () => {
		const adapter = fakeAdapter({ schedule: GOOD_SCHEDULE });
		const dates = allDates('2026-11-03', '2026-12-03');
		const prev = standingsPrevious(dates);
		for (const date of dates) {
			const oldRow: Partial<StandingsRow> = { ...ROW };
			delete oldRow.leagueRank;
			prev[`nhl/standings/${date}.json`] = JSON.stringify({
				date,
				rows: [oldRow],
				fetchedAt: '2026-12-03T09:00:00.000Z'
			});
		}
		const deps = fakeDeps(prev);
		await buildLeagueFiles(adapter, deps, NOW);
		expect(adapter.standingsCalls).toHaveLength(31);
		expect(deps.logged).toContain(
			'standings: previous file for 2026-11-10 is missing or invalid, ignoring it'
		);
	});

	it('drops previous dates outside the window', async () => {
		const adapter = fakeAdapter({ schedule: GOOD_SCHEDULE });
		const prev = standingsPrevious([
			'2026-11-02',
			'2026-12-04',
			...allDates('2026-11-03', '2026-12-03')
		]);
		const { files } = await buildLeagueFiles(adapter, fakeDeps(prev), NOW);
		const index = JSON.parse(files.get('nhl/standings/index.json')!) as DateIndex;
		expect(index.dates).toHaveLength(31);
		expect(files.has('nhl/standings/2026-11-02.json')).toBe(false);
		expect(files.has('nhl/standings/2026-12-04.json')).toBe(false);
	});

	it('re-fetches everything when no schedule is known', async () => {
		const adapter = fakeAdapter({ schedule: null });
		await buildLeagueFiles(
			adapter,
			fakeDeps(standingsPrevious(allDates('2026-11-03', '2026-12-03'))),
			NOW
		);
		expect(adapter.standingsCalls).toHaveLength(31);
	});

	it('stops fetching standings after 3 consecutive failures and keeps previous snapshots', async () => {
		const adapter = fakeAdapter({ schedule: GOOD_SCHEDULE, standings: () => null });
		const prev = standingsPrevious(['2026-11-10', '2026-12-02']);
		const deps = fakeDeps(prev);
		const { files } = await buildLeagueFiles(adapter, deps, NOW);
		expect(adapter.standingsCalls).toEqual(['2026-11-03', '2026-11-04', '2026-11-05']);
		expect(files.get('nhl/standings/2026-11-10.json')).toBe(prev['nhl/standings/2026-11-10.json']);
		expect(files.get('nhl/standings/2026-12-02.json')).toBe(prev['nhl/standings/2026-12-02.json']);
		const index = JSON.parse(files.get('nhl/standings/index.json')!) as DateIndex;
		expect(index.dates).toEqual(['2026-11-10', '2026-12-02']);
		expect(
			deps.logged.filter((m) => m.includes('3 consecutive fetch failures, skipping remaining'))
		).toHaveLength(1);
	});

	it('keeps the previous snapshot when a re-fetch fails', async () => {
		const adapter = fakeAdapter({ schedule: GOOD_SCHEDULE, standings: () => null });
		const prev = standingsPrevious(['2026-12-02']);
		const { files } = await buildLeagueFiles(adapter, fakeDeps(prev), NOW);
		expect(files.get('nhl/standings/2026-12-02.json')).toBe(prev['nhl/standings/2026-12-02.json']);
		const index = JSON.parse(files.get('nhl/standings/index.json')!) as DateIndex;
		expect(index.dates).toEqual(['2026-12-02']);
	});

	it('omits a date whose fetch fails with no previous snapshot, and omits an empty index', async () => {
		const some = fakeAdapter({
			schedule: GOOD_SCHEDULE,
			standings: (d) => (d === '2026-12-03' ? null : snapshot(d))
		});
		const { files } = await buildLeagueFiles(some, fakeDeps(), NOW);
		expect(files.has('nhl/standings/2026-12-03.json')).toBe(false);
		expect((JSON.parse(files.get('nhl/standings/index.json')!) as DateIndex).dates).toHaveLength(
			30
		);

		const none = fakeAdapter({ schedule: GOOD_SCHEDULE, standings: () => null });
		const { files: empty } = await buildLeagueFiles(none, fakeDeps(), NOW);
		expect(empty.has('nhl/standings/index.json')).toBe(false);
	});

	it('drops a previous snapshot whose date does not match its file name', async () => {
		const adapter = fakeAdapter({ schedule: GOOD_SCHEDULE, standings: () => null });
		const prev = standingsPrevious(['2026-11-10']);
		prev['nhl/standings/2026-11-10.json'] = JSON.stringify(snapshot('2026-11-11'));
		const deps = fakeDeps(prev);
		const { files } = await buildLeagueFiles(adapter, deps, NOW);
		expect(files.has('nhl/standings/2026-11-10.json')).toBe(false);
		expect(files.has('nhl/standings/index.json')).toBe(false);
		expect(deps.logged.some((m) => m.includes('2026-11-10'))).toBe(true);
	});

	it('propagates readPrevious errors', async () => {
		const deps = fakeDeps();
		deps.readPrevious = () => Promise.reject(new Error('network down'));
		await expect(
			buildLeagueFiles(fakeAdapter({ schedule: GOOD_SCHEDULE }), deps, NOW)
		).rejects.toThrow('network down');
	});
	it('stamps fetchedAt = now into each written standings file', async () => {
		const { files } = await buildLeagueFiles(
			fakeAdapter({ schedule: GOOD_SCHEDULE }),
			fakeDeps(),
			NOW
		);
		const file = JSON.parse(files.get('nhl/standings/2026-12-02.json')!) as Record<string, unknown>;
		expect(file.fetchedAt).toBe(NOW.toISOString());
		expect(file.date).toBe('2026-12-02');
	});

	it('re-fetches a snapshot fetched before the next game day started, even though now is after', async () => {
		// The next game day (12-03) starts at 08:00 UTC, before the 10:00 run.
		const days: GameDay[] = [
			{ gameDate: D('2026-12-02'), firstStartUTC: '2026-12-02T18:00:00Z' },
			{ gameDate: D('2026-12-03'), firstStartUTC: '2026-12-03T08:00:00Z' }
		];
		const midGame = standingsPrevious(['2026-12-02'], '2026-12-03T07:00:00.000Z');
		const adapter2 = fakeAdapter({ schedule: { gameDays: days, games: [] } });
		await buildLeagueFiles(adapter2, fakeDeps(midGame), NOW);
		expect(adapter2.standingsCalls).toContain('2026-12-02');
		const after = standingsPrevious(['2026-12-02'], '2026-12-03T08:30:00.000Z');
		const adapter3 = fakeAdapter({ schedule: { gameDays: days, games: [] } });
		await buildLeagueFiles(adapter3, fakeDeps(after), NOW);
		expect(adapter3.standingsCalls).not.toContain('2026-12-02');
	});

	it('re-fetches a previous snapshot without a valid fetchedAt', async () => {
		for (const stamp of [null, 'garbage']) {
			const adapter = fakeAdapter({ schedule: GOOD_SCHEDULE });
			await buildLeagueFiles(adapter, fakeDeps(standingsPrevious(['2026-11-10'], stamp)), NOW);
			expect(adapter.standingsCalls).toContain('2026-11-10');
		}
	});

	it('keeps the original fetchedAt on a fallback snapshot', async () => {
		const adapter = fakeAdapter({ schedule: GOOD_SCHEDULE, standings: () => null });
		const prev = standingsPrevious(['2026-12-02'], '2026-12-02T20:00:00.000Z');
		const { files } = await buildLeagueFiles(adapter, fakeDeps(prev), NOW);
		const file = JSON.parse(files.get('nhl/standings/2026-12-02.json')!) as Record<string, unknown>;
		expect(file.fetchedAt).toBe('2026-12-02T20:00:00.000Z');
	});

	it('does not read previous standings files outside the window', async () => {
		const prev = standingsPrevious(['2026-11-02', '2026-12-03']);
		const deps = fakeDeps(prev);
		const read = deps.readPrevious;
		const paths: string[] = [];
		deps.readPrevious = (path) => {
			paths.push(path);
			return read(path);
		};
		await buildLeagueFiles(fakeAdapter({ schedule: GOOD_SCHEDULE }), deps, NOW);
		expect(paths).not.toContain('nhl/standings/2026-11-02.json');
	});

	it('reuses fresh previous games when the schedule is fetched but games are null', async () => {
		const generatedAt = '2026-12-02T12:00:00.000Z';
		const { files } = await buildLeagueFiles(
			fakeAdapter({ schedule: { gameDays: GAME_DAYS, games: null } }),
			fakeDeps(gamesPrevious(generatedAt)),
			NOW
		);
		expect(files.has('nhl/schedule.json')).toBe(true);
		expect(files.has('nhl/games/2026-12-01.json')).toBe(true);
	});

	it('omits games when the schedule is omitted, even if the games index is fresh', async () => {
		const { files } = await buildLeagueFiles(
			fakeAdapter({ schedule: null }),
			fakeDeps(gamesPrevious('2026-12-03T09:00:00.000Z')),
			NOW
		);
		expect(files.has('nhl/schedule.json')).toBe(false);
		expect(files.has('nhl/games/index.json')).toBe(false);
		expect(files.has('nhl/games/2026-12-01.json')).toBe(false);
	});
});

describe('buildLeagueFiles logos', () => {
	const logoKeys = (files: Map<string, string>): string[] =>
		[...files.keys()].filter((k) => k.startsWith('nhl/logos/') && k.endsWith('.svg')).sort();
	const allLogoKeys = (files: Map<string, string>): string[] =>
		[...files.keys()].filter((k) => k.startsWith('nhl/logos/')).sort();
	const PREV = '<svg viewBox="0 0 1 1"></svg>';
	const noTeams = () => fakeAdapter({ schedule: null, standings: () => null });
	const logoIndex = (abbrevs: unknown) =>
		JSON.stringify({ generatedAt: '2026-12-13T12:00:00.000Z', abbrevs });

	it('writes a logo index listing the teams it wrote logos for', async () => {
		const { files } = await buildLeagueFiles(
			fakeAdapter({ schedule: GOOD_SCHEDULE }),
			fakeDeps(),
			NOW
		);
		expect(JSON.parse(files.get('nhl/logos/index.json')!)).toEqual({
			generatedAt: NOW.toISOString(),
			abbrevs: ['AAA', 'BBB']
		});
	});

	it('reuses the previous logos when a run finds no teams', async () => {
		const adapter = noTeams();
		const deps = fakeDeps({
			'nhl/logos/index.json': logoIndex(['AAA']),
			'nhl/logos/AAA-light.svg': PREV,
			'nhl/logos/AAA-dark.svg': PREV
		});
		const { files } = await buildLeagueFiles(adapter, deps, NOW);
		expect(logoKeys(files)).toEqual(['nhl/logos/AAA-dark.svg', 'nhl/logos/AAA-light.svg']);
		expect(JSON.parse(files.get('nhl/logos/index.json')!)).toEqual({
			generatedAt: NOW.toISOString(),
			abbrevs: ['AAA']
		});
		expect(adapter.logoCalls).toEqual([]);
		expect(deps.logged).toContain('logos: no teams this run, using 1 from the previous logo index');
	});

	it('fetches a listed logo whose previous copy is missing when a run finds no teams', async () => {
		const adapter = noTeams();
		const { files } = await buildLeagueFiles(
			adapter,
			fakeDeps({ 'nhl/logos/index.json': logoIndex(['AAA']), 'nhl/logos/AAA-light.svg': PREV }),
			NOW
		);
		expect(adapter.logoCalls).toEqual(['AAA-dark']);
		expect(files.get('nhl/logos/AAA-dark.svg')).toBe(SVG);
	});

	it('writes no logos and no index when a run finds no teams and has no previous index', async () => {
		const adapter = noTeams();
		const deps = fakeDeps();
		const { files } = await buildLeagueFiles(adapter, deps, NOW);
		expect(allLogoKeys(files)).toEqual([]);
		expect(adapter.logoCalls).toEqual([]);
		expect(deps.logged).toContain('logos: reused 0, fetched 0, missing 0');
		expect(deps.logged.some((m) => m.includes('previous logo index'))).toBe(false);
	});

	it('fetches a listed logo whose previous copy is invalid when a run finds no teams', async () => {
		const adapter = noTeams();
		const { files } = await buildLeagueFiles(
			adapter,
			fakeDeps({
				'nhl/logos/index.json': logoIndex(['AAA']),
				'nhl/logos/AAA-light.svg': PREV,
				'nhl/logos/AAA-dark.svg': '<html>404</html>'
			}),
			NOW
		);
		expect(adapter.logoCalls).toEqual(['AAA-dark']);
		expect(files.get('nhl/logos/AAA-dark.svg')).toBe(SVG);
	});

	it('ignores an invalid previous logo index', async () => {
		const adapter = noTeams();
		const { files } = await buildLeagueFiles(
			adapter,
			fakeDeps({ 'nhl/logos/index.json': logoIndex(['../x']) }),
			NOW
		);
		expect(allLogoKeys(files)).toEqual([]);
		expect(adapter.logoCalls).toEqual([]);
	});

	it('writes no index when no logo could be written', async () => {
		const { files } = await buildLeagueFiles(
			fakeAdapter({ schedule: GOOD_SCHEDULE, logo: () => null }),
			fakeDeps(),
			NOW
		);
		expect(allLogoKeys(files)).toEqual([]);
	});

	it('writes light and dark logos for every team in the newest standings and the games', async () => {
		const { files } = await buildLeagueFiles(
			fakeAdapter({
				schedule: GOOD_SCHEDULE,
				standings: (date) => ({
					date: D(date),
					rows: [ROW, { ...ROW, teamAbbrev: 'CCC' }]
				})
			}),
			fakeDeps(),
			NOW
		);
		expect(logoKeys(files)).toEqual(
			['AAA', 'BBB', 'CCC'].flatMap((a) => [`nhl/logos/${a}-dark.svg`, `nhl/logos/${a}-light.svg`])
		);
		expect(files.get('nhl/logos/AAA-light.svg')).toBe(SVG);
	});

	it('crops fetched and reused logos to their artwork', async () => {
		const wide = (viewBox: string): string =>
			`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}"><path d="M100 100h200v100h-200z"/></svg>`;
		const adapter = fakeAdapter({ schedule: GOOD_SCHEDULE, logo: () => wide('0 0 960 640') });
		const deps = fakeDeps({ 'nhl/logos/AAA-light.svg': wide('0 0 960 640') });
		const { files } = await buildLeagueFiles(adapter, deps, NOW);
		expect(files.get('nhl/logos/AAA-light.svg')).toBe(wide('94 94 212 112'));
		expect(files.get('nhl/logos/AAA-dark.svg')).toBe(wide('94 94 212 112'));
	});

	it('reuses a valid previous logo without fetching it', async () => {
		const prev = '<svg viewBox="0 0 1 1"></svg>';
		const adapter = fakeAdapter({ schedule: GOOD_SCHEDULE });
		const deps = fakeDeps({ 'nhl/logos/AAA-light.svg': prev });
		const { files } = await buildLeagueFiles(adapter, deps, NOW);
		expect(files.get('nhl/logos/AAA-light.svg')).toBe(prev);
		expect(adapter.logoCalls).not.toContain('AAA-light');
		expect(adapter.logoCalls).toContain('AAA-dark');
		expect(deps.logged).toContain('logos: reused 1, fetched 3, missing 0');
	});

	it('fetches when the previous logo is missing or invalid', async () => {
		const adapter = fakeAdapter({ schedule: GOOD_SCHEDULE });
		const { files } = await buildLeagueFiles(
			adapter,
			fakeDeps({ 'nhl/logos/AAA-light.svg': '<html>404</html>' }),
			NOW
		);
		expect(adapter.logoCalls).toContain('AAA-light');
		expect(files.get('nhl/logos/AAA-light.svg')).toBe(SVG);
	});

	it('fetches when the previous logo has an attribute outside the allowlist', async () => {
		const adapter = fakeAdapter({ schedule: GOOD_SCHEDULE });
		const { files } = await buildLeagueFiles(
			adapter,
			fakeDeps({ 'nhl/logos/AAA-light.svg': SVG.replace('<path ', '<path id="x" ') }),
			NOW
		);
		expect(adapter.logoCalls).toContain('AAA-light');
		expect(files.get('nhl/logos/AAA-light.svg')).toBe(SVG);
	});

	it('skips a logo that cannot be fetched, logs it, and still writes everything else', async () => {
		const deps = fakeDeps();
		const { files } = await buildLeagueFiles(
			fakeAdapter({
				schedule: GOOD_SCHEDULE,
				logo: (abbrev, variant) => (abbrev === 'BBB' && variant === 'dark' ? null : SVG)
			}),
			deps,
			NOW
		);
		expect(files.has('nhl/logos/BBB-dark.svg')).toBe(false);
		expect(files.has('nhl/logos/BBB-light.svg')).toBe(true);
		expect(files.has('nhl/schedule.json')).toBe(true);
		expect(files.has('nhl/standings/index.json')).toBe(true);
		expect(deps.logged).toContain('logos: reused 0, fetched 3, missing 1');
	});

	const SKIP_LINE = 'logos: 3 consecutive fetch failures, skipping remaining fetches this run';
	const threeTeams = (logo: (abbrev: string, variant: string) => string | null) =>
		fakeAdapter({
			schedule: GOOD_SCHEDULE,
			standings: (date) => ({ date: D(date), rows: [ROW, { ...ROW, teamAbbrev: 'CCC' }] }),
			logo
		});

	it('stops fetching after 3 failures in a row', async () => {
		const adapter = threeTeams(() => null);
		const deps = fakeDeps();
		await buildLeagueFiles(adapter, deps, NOW);
		expect(adapter.logoCalls).toHaveLength(3);
		expect(deps.logged.filter((m) => m === SKIP_LINE)).toHaveLength(1);
		expect(deps.logged).toContain('logos: reused 0, fetched 0, missing 6');
	});

	it('keeps reusing valid previous logos after it stops fetching', async () => {
		const adapter = threeTeams(() => null);
		const prev = '<svg viewBox="0 0 1 1"></svg>';
		const { files } = await buildLeagueFiles(
			adapter,
			fakeDeps({ 'nhl/logos/CCC-light.svg': prev, 'nhl/logos/CCC-dark.svg': prev }),
			NOW
		);
		expect(adapter.logoCalls).toHaveLength(3);
		expect(files.get('nhl/logos/CCC-light.svg')).toBe(prev);
		expect(files.get('nhl/logos/CCC-dark.svg')).toBe(prev);
	});

	it('resets the failure count after a successful fetch', async () => {
		let call = 0;
		const adapter = threeTeams(() => (++call % 3 === 0 ? SVG : null));
		const deps = fakeDeps();
		await buildLeagueFiles(adapter, deps, NOW);
		expect(adapter.logoCalls).toHaveLength(6);
		expect(deps.logged).not.toContain(SKIP_LINE);
	});

	it('ignores team abbreviations that fail isTeamAbbrev', async () => {
		const adapter = fakeAdapter({
			schedule: GOOD_SCHEDULE,
			standings: (date) => ({ date: D(date), rows: [ROW, { ...ROW, teamAbbrev: '../x' }] })
		});
		const { files } = await buildLeagueFiles(adapter, fakeDeps(), NOW);
		expect(adapter.logoCalls.some((c) => c.includes('..'))).toBe(false);
		expect(logoKeys(files)).toHaveLength(4);
	});
});
