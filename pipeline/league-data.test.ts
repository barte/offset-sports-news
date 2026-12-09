import { describe, expect, it } from 'vitest';
import type { GameDay } from '../src/lib/core/cutoff';
import type { GameDate } from '../src/lib/core/game-date';
import { nhl } from '../src/lib/leagues/nhl';
import type {
	DateIndex,
	Game,
	GamesFile,
	ScheduleFile,
	StandingsRow,
	StandingsSnapshot
} from '../src/lib/leagues/types';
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
	conference: 'E',
	conferenceName: 'Eastern',
	division: 'A',
	divisionName: 'Atlantic',
	divisionRank: 1,
	conferenceRank: 1,
	wildCardRank: 0,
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
}

function fakeAdapter(opts: {
	schedule: LeagueSchedule | null;
	standings?: (date: string) => StandingsSnapshot | null;
}): FakeAdapter {
	const standingsCalls: string[] = [];
	return {
		league: nhl,
		standingsCalls,
		fetchSchedule: () => Promise.resolve(opts.schedule),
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

function standingsPrevious(dates: string[]): Record<string, string> {
	const out: Record<string, string> = {
		'nhl/standings/index.json': JSON.stringify({
			generatedAt: '2026-12-03T09:00:00.000Z',
			dates
		})
	};
	for (const date of dates) out[`nhl/standings/${date}.json`] = JSON.stringify(snapshot(date));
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
		const files = await buildLeagueFiles(fakeAdapter({ schedule: GOOD_SCHEDULE }), fakeDeps(), NOW);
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
		const files = await buildLeagueFiles(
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
		const files = await buildLeagueFiles(fakeAdapter({ schedule: null }), fakeDeps(prev), NOW);
		expect(files.get('nhl/schedule.json')).toBe(prevSchedule);
		expect(files.get('nhl/games/2026-12-01.json')).toBe(prev['nhl/games/2026-12-01.json']);
		const index = JSON.parse(files.get('nhl/games/index.json')!) as DateIndex;
		expect(index).toEqual({ generatedAt, dates: ['2026-12-01'] });
	});

	it('drops a previous schedule and games older than 24 hours when the schedule fails', async () => {
		const generatedAt = new Date(NOW.getTime() - MAX_REUSE_AGE_MS).toISOString();
		const prev = { 'nhl/schedule.json': scheduleText(generatedAt), ...gamesPrevious(generatedAt) };
		const deps = fakeDeps(prev);
		const files = await buildLeagueFiles(fakeAdapter({ schedule: null }), deps, NOW);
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
		const files = await buildLeagueFiles(fakeAdapter({ schedule: null }), fakeDeps(prev), NOW);
		expect(files.has('nhl/games/2026-12-01.json')).toBe(false);
		expect(files.has('nhl/games/index.json')).toBe(false);
	});

	it('uses a previous schedule with unparseable JSON as not fresh', async () => {
		const files = await buildLeagueFiles(
			fakeAdapter({ schedule: null }),
			fakeDeps({ 'nhl/schedule.json': 'garbage' }),
			NOW
		);
		expect(files.has('nhl/schedule.json')).toBe(false);
	});

	it('fetches all 31 standings dates on a first run', async () => {
		const adapter = fakeAdapter({ schedule: GOOD_SCHEDULE });
		const files = await buildLeagueFiles(adapter, fakeDeps(), NOW);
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
		const files = await buildLeagueFiles(adapter, fakeDeps(prev), NOW);
		expect(adapter.standingsCalls).toEqual(['2026-12-02', '2026-12-03']);
		const index = JSON.parse(files.get('nhl/standings/index.json')!) as DateIndex;
		expect(index.dates).toHaveLength(31);
		expect(files.get('nhl/standings/2026-11-10.json')).toBe(prev['nhl/standings/2026-11-10.json']);
	});

	it('drops previous dates outside the window', async () => {
		const adapter = fakeAdapter({ schedule: GOOD_SCHEDULE });
		const prev = standingsPrevious([
			'2026-11-02',
			'2026-12-04',
			...allDates('2026-11-03', '2026-12-03')
		]);
		const files = await buildLeagueFiles(adapter, fakeDeps(prev), NOW);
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

	it('keeps the previous snapshot when a re-fetch fails', async () => {
		const adapter = fakeAdapter({ schedule: GOOD_SCHEDULE, standings: () => null });
		const prev = standingsPrevious(['2026-12-02']);
		const files = await buildLeagueFiles(adapter, fakeDeps(prev), NOW);
		expect(files.get('nhl/standings/2026-12-02.json')).toBe(prev['nhl/standings/2026-12-02.json']);
		const index = JSON.parse(files.get('nhl/standings/index.json')!) as DateIndex;
		expect(index.dates).toEqual(['2026-12-02']);
	});

	it('omits a date whose fetch fails with no previous snapshot, and omits an empty index', async () => {
		const some = fakeAdapter({
			schedule: GOOD_SCHEDULE,
			standings: (d) => (d === '2026-12-03' ? null : snapshot(d))
		});
		const files = await buildLeagueFiles(some, fakeDeps(), NOW);
		expect(files.has('nhl/standings/2026-12-03.json')).toBe(false);
		expect((JSON.parse(files.get('nhl/standings/index.json')!) as DateIndex).dates).toHaveLength(
			30
		);

		const none = fakeAdapter({ schedule: GOOD_SCHEDULE, standings: () => null });
		const empty = await buildLeagueFiles(none, fakeDeps(), NOW);
		expect(empty.has('nhl/standings/index.json')).toBe(false);
	});

	it('drops a previous snapshot whose date does not match its file name', async () => {
		const adapter = fakeAdapter({ schedule: GOOD_SCHEDULE, standings: () => null });
		const prev = standingsPrevious(['2026-11-10']);
		prev['nhl/standings/2026-11-10.json'] = JSON.stringify(snapshot('2026-11-11'));
		const deps = fakeDeps(prev);
		const files = await buildLeagueFiles(adapter, deps, NOW);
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
});
