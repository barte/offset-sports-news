import { describe, expect, it } from 'vitest';
import type { GameDate } from '../core/game-date';
import type { StandingsRow, StandingsSnapshot } from './types';
import {
	conferenceSections,
	divisionSections,
	leagueSections,
	standingsSections
} from './standings-views';

function row(overrides: Partial<StandingsRow>): StandingsRow {
	return {
		teamAbbrev: 'AAA',
		teamName: 'Team',
		teamCommonName: 'Team',
		conference: 'E',
		conferenceName: 'Eastern',
		division: 'A',
		divisionName: 'Atlantic',
		divisionRank: 1,
		conferenceRank: 1,
		wildCardRank: 0,
		leagueRank: 1,
		gamesPlayed: 20,
		wins: 10,
		losses: 8,
		otLosses: 2,
		points: 22,
		pointPct: 0.55,
		regulationWins: 8,
		goalDiff: 0,
		l10Wins: 5,
		l10Losses: 4,
		l10OtLosses: 1,
		streakCode: 'W',
		streakCount: 1,
		...overrides
	};
}

const CONFERENCES = {
	E: {
		name: 'Eastern',
		divisions: [
			{ abbrev: 'M', name: 'Metropolitan' },
			{ abbrev: 'A', name: 'Atlantic' }
		]
	},
	W: {
		name: 'Western',
		divisions: [
			{ abbrev: 'P', name: 'Pacific' },
			{ abbrev: 'C', name: 'Central' }
		]
	}
} as const;

/**
 * One synthetic conference: two divisions of 8. Conference ranks interleave the two divisions
 * (1..16). League ranks interleave the conferences: East teams get odd ranks, West teams even.
 */
function conference(conf: 'E' | 'W'): StandingsRow[] {
	const { name, divisions } = CONFERENCES[conf];
	const rows: StandingsRow[] = [];
	let wc = 1;
	divisions.forEach((d, di) => {
		for (let i = 1; i <= 8; i++) {
			const conferenceRank = (i - 1) * 2 + di + 1;
			rows.push(
				row({
					teamAbbrev: `${conf}${d.abbrev}${i}`,
					teamName: `${d.name} ${i}`,
					conference: conf,
					conferenceName: name,
					division: d.abbrev,
					divisionName: d.name,
					divisionRank: i,
					conferenceRank,
					wildCardRank: i <= 3 ? 0 : wc++,
					leagueRank: conf === 'E' ? conferenceRank * 2 - 1 : conferenceRank * 2
				})
			);
		}
	});
	return rows;
}

function all(): StandingsRow[] {
	return [...conference('E'), ...conference('W')];
}

function snap(rows: StandingsRow[]): StandingsSnapshot {
	return { date: '2026-12-02' as GameDate, rows };
}

function find(rows: StandingsRow[], predicate: (r: StandingsRow) => boolean): StandingsRow {
	const found = rows.find(predicate);
	if (!found) throw new Error('no such row');
	return found;
}

/** Deterministic shuffle so the input order never matches the ranked order. */
function shuffled(rows: StandingsRow[]): StandingsRow[] {
	return rows
		.map((r, i) => ({ r, k: (i * 7) % rows.length }))
		.sort((a, b) => a.k - b.k)
		.map((x) => x.r);
}

const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i + 1);

describe('standingsSections: wild card', () => {
	it('numbers division blocks 1-3 and the wild-card list from 1 on', () => {
		const s = standingsSections(snap(all()), 'wildcard', 'E')!;
		expect(s.map((x) => [x.heading, x.divider])).toEqual([
			['Atlantic', false],
			['Metropolitan', false],
			['Wild card', false],
			['Playoff line', true]
		]);
		expect(s[0].rows.map((r) => r.rank)).toEqual([1, 2, 3]);
		expect(s[1].rows.map((r) => r.rank)).toEqual([1, 2, 3]);
		expect(s[2].rows.map((r) => r.rank)).toEqual([1, 2]);
		expect(s[3].rows.map((r) => r.rank)).toEqual([3, 4, 5, 6, 7, 8, 9, 10]);
		expect(s[3].rows.map((r) => r.team.wildCardRank)).toEqual([3, 4, 5, 6, 7, 8, 9, 10]);
	});

	it('keeps the playoff-line section when nobody is below the line', () => {
		const rows = conference('E').filter((r) => r.wildCardRank <= 2);
		const s = standingsSections(snap(rows), 'wildcard', 'E')!;
		expect(s[3]).toEqual({ heading: 'Playoff line', divider: true, rows: [] });
	});

	it('returns null when wildCardView does (duplicate wildCardRank)', () => {
		const rows = all();
		find(rows, (r) => r.conference === 'E' && r.wildCardRank === 4).wildCardRank = 3;
		expect(standingsSections(snap(rows), 'wildcard', 'E')).toBeNull();
	});
});

describe('divisionSections', () => {
	it('returns two divisions by name, 8 teams each ranked by divisionRank', () => {
		const s = divisionSections(snap(shuffled(all())), 'E')!;
		expect(s.map((x) => [x.heading, x.divider])).toEqual([
			['Atlantic', false],
			['Metropolitan', false]
		]);
		for (const section of s) {
			expect(section.rows.map((r) => r.rank)).toEqual(range(8));
			expect(section.rows.every((r) => r.team.divisionRank === r.rank)).toBe(true);
			expect(section.rows.every((r) => r.team.divisionName === section.heading)).toBe(true);
		}
	});

	it('is what standingsSections returns for the division view', () => {
		const s = snap(all());
		expect(standingsSections(s, 'division', 'W')).toEqual(divisionSections(s, 'W'));
		expect(divisionSections(s, 'W')!.map((x) => x.heading)).toEqual(['Central', 'Pacific']);
	});

	it('returns null for an unknown conference or an empty snapshot', () => {
		expect(divisionSections(snap(all()), 'X')).toBeNull();
		expect(divisionSections(snap([]), 'E')).toBeNull();
	});

	it('returns null when a team abbreviation repeats', () => {
		const rows = all();
		find(rows, (r) => r.teamAbbrev === 'EA5').teamAbbrev = 'EM2';
		expect(divisionSections(snap(rows), 'E')).toBeNull();
	});

	it('returns null when two teams share a divisionRank', () => {
		const rows = all();
		find(rows, (r) => r.teamAbbrev === 'EA3').divisionRank = 2;
		expect(divisionSections(snap(rows), 'E')).toBeNull();
	});

	it('returns null when divisionRank does not start at 1', () => {
		const rows = all().map((r) =>
			r.division === 'A' ? { ...r, divisionRank: r.divisionRank + 1 } : r
		);
		expect(divisionSections(snap(rows), 'E')).toBeNull();
	});

	it('returns null for one or three divisions', () => {
		const one = conference('E').filter((r) => r.division === 'A');
		expect(divisionSections(snap(one), 'E')).toBeNull();
		const third = [1, 2, 3].map((i) =>
			row({ teamAbbrev: `EX${i}`, division: 'X', divisionName: 'Extra', divisionRank: i })
		);
		expect(divisionSections(snap([...conference('E'), ...third]), 'E')).toBeNull();
	});

	it('returns null when a division disagrees on divisionName', () => {
		const rows = all();
		find(rows, (r) => r.teamAbbrev === 'EA6').divisionName = 'Other';
		expect(divisionSections(snap(rows), 'E')).toBeNull();
	});
});

describe('conferenceSections', () => {
	it('returns one section headed with conferenceName, 16 teams ranked 1..16', () => {
		const s = conferenceSections(snap(shuffled(all())), 'W')!;
		expect(s).toHaveLength(1);
		expect(s[0].heading).toBe('Western');
		expect(s[0].divider).toBe(false);
		expect(s[0].rows.map((r) => r.rank)).toEqual(range(16));
		expect(s[0].rows.every((r) => r.team.conferenceRank === r.rank)).toBe(true);
		expect(s[0].rows.every((r) => r.team.conference === 'W')).toBe(true);
	});

	it('is what standingsSections returns for the conference view', () => {
		const s = snap(all());
		expect(standingsSections(s, 'conference', 'E')).toEqual(conferenceSections(s, 'E'));
	});

	it('returns null for an unknown conference or an empty snapshot', () => {
		expect(conferenceSections(snap(all()), 'X')).toBeNull();
		expect(conferenceSections(snap([]), 'E')).toBeNull();
	});

	it('returns null when a team abbreviation repeats', () => {
		const rows = all();
		find(rows, (r) => r.teamAbbrev === 'EA5').teamAbbrev = 'EM2';
		expect(conferenceSections(snap(rows), 'E')).toBeNull();
	});

	it('returns null when two teams share a conferenceRank', () => {
		const rows = all();
		find(rows, (r) => r.conference === 'E' && r.conferenceRank === 5).conferenceRank = 4;
		expect(conferenceSections(snap(rows), 'E')).toBeNull();
	});

	it('returns null when conferenceRank does not start at 1', () => {
		const rows = all().map((r) =>
			r.conference === 'E' ? { ...r, conferenceRank: r.conferenceRank + 1 } : r
		);
		expect(conferenceSections(snap(rows), 'E')).toBeNull();
	});
});

describe('leagueSections', () => {
	it('returns one unheaded section with all 32 teams ranked 1..32 across conferences', () => {
		const s = leagueSections(snap(shuffled(all())))!;
		expect(s).toHaveLength(1);
		expect(s[0].heading).toBeNull();
		expect(s[0].divider).toBe(false);
		expect(s[0].rows.map((r) => r.rank)).toEqual(range(32));
		expect(s[0].rows.every((r) => r.team.leagueRank === r.rank)).toBe(true);
		expect(s[0].rows.slice(0, 4).map((r) => r.team.conference)).toEqual(['E', 'W', 'E', 'W']);
	});

	it('ignores the conference argument in standingsSections', () => {
		const s = snap(all());
		expect(standingsSections(s, 'league', 'E')).toEqual(leagueSections(s));
		expect(standingsSections(s, 'league', 'W')).toEqual(leagueSections(s));
		expect(standingsSections(s, 'league', 'X')).toEqual(leagueSections(s));
	});

	it('returns null for an empty snapshot', () => {
		expect(leagueSections(snap([]))).toBeNull();
	});

	it('returns null when a team abbreviation repeats', () => {
		const rows = all();
		find(rows, (r) => r.teamAbbrev === 'WC5').teamAbbrev = 'EM2';
		expect(leagueSections(snap(rows))).toBeNull();
	});

	it('returns null when two teams share a leagueRank', () => {
		const rows = all();
		find(rows, (r) => r.leagueRank === 6).leagueRank = 5;
		expect(leagueSections(snap(rows))).toBeNull();
	});

	it('returns null when a leagueRank is skipped', () => {
		const rows = all().filter((r) => r.leagueRank !== 7);
		expect(leagueSections(snap(rows))).toBeNull();
	});

	it('returns null when leagueRank does not start at 1', () => {
		const rows = all().map((r) => ({ ...r, leagueRank: r.leagueRank + 1 }));
		expect(leagueSections(snap(rows))).toBeNull();
	});
});

describe('a snapshot with only one conference', () => {
	const east = snap(conference('E'));

	it('still has division and conference views for that conference', () => {
		expect(divisionSections(east, 'E')).not.toBeNull();
		expect(conferenceSections(east, 'E')).not.toBeNull();
	});

	it('has neither for the missing conference', () => {
		expect(divisionSections(east, 'W')).toBeNull();
		expect(conferenceSections(east, 'W')).toBeNull();
	});

	it('has no league view, because league ranks no longer run 1..n', () => {
		expect(east.rows.map((r) => r.leagueRank).sort((a, b) => a - b)).not.toEqual(range(16));
		expect(leagueSections(east)).toBeNull();
	});
});
