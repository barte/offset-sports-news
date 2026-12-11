import { describe, expect, it } from 'vitest';
import type { GameDate } from '../core/game-date';
import { wildCardView } from './nhl-wild-card';
import type { StandingsRow, StandingsSnapshot } from './types';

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

/** Synthetic conference: divisions "Atlantic" and "Metropolitan", 8 teams each. */
function conference(conf = 'E'): StandingsRow[] {
	const rows: StandingsRow[] = [];
	const divisions = [
		{ abbrev: 'M', name: 'Metropolitan' },
		{ abbrev: 'A', name: 'Atlantic' }
	];
	let wc = 1;
	for (const d of divisions) {
		for (let i = 1; i <= 8; i++) {
			const top = i <= 3;
			rows.push(
				row({
					teamAbbrev: `${conf}${d.abbrev}${i}`,
					teamName: `${d.name} ${i}`,
					conference: conf,
					division: d.abbrev,
					divisionName: d.name,
					divisionRank: i,
					wildCardRank: top ? 0 : wc++
				})
			);
		}
	}
	return rows;
}

function snap(rows: StandingsRow[]): StandingsSnapshot {
	return { date: '2026-12-02' as GameDate, rows };
}

function find(rows: StandingsRow[], abbrev: string): StandingsRow {
	const found = rows.find((r) => r.teamAbbrev === abbrev);
	if (!found) throw new Error(`no ${abbrev}`);
	return found;
}

describe('wildCardView', () => {
	it('groups the top 3 of each division, ordered by division name and rank', () => {
		const view = wildCardView(snap(conference().reverse()), 'E');
		expect(view?.conferenceName).toBe('Eastern');
		expect(view?.divisions.map((d) => d.name)).toEqual(['Atlantic', 'Metropolitan']);
		expect(view?.divisions[0].abbrev).toBe('A');
		expect(view?.divisions[0].teams.map((t) => t.teamAbbrev)).toEqual(['EA1', 'EA2', 'EA3']);
		expect(view?.divisions[1].teams.map((t) => t.divisionRank)).toEqual([1, 2, 3]);
	});

	it('orders wild cards and the rest by wildCardRank', () => {
		const view = wildCardView(snap(conference().reverse()), 'E');
		expect(view?.wildCard.map((t) => t.wildCardRank)).toEqual([1, 2]);
		expect(view?.rest.map((t) => t.wildCardRank)).toEqual([3, 4, 5, 6, 7, 8, 9, 10]);
	});

	it('ignores rows of the other conference', () => {
		const view = wildCardView(snap([...conference('E'), ...conference('W')]), 'W');
		expect(view?.conference).toBe('W');
		expect(view?.wildCard.every((t) => t.conference === 'W')).toBe(true);
	});

	it('returns null for an unknown conference or no rows', () => {
		expect(wildCardView(snap(conference()), 'X')).toBeNull();
		expect(wildCardView(snap([]), 'E')).toBeNull();
	});

	it('returns null when a division has 2 top rows', () => {
		const rows = conference();
		find(rows, 'EA3').wildCardRank = 11;
		expect(wildCardView(snap(rows), 'E')).toBeNull();
	});

	it('returns null when a division has 4 top rows', () => {
		const rows = conference();
		find(rows, 'EA4').wildCardRank = 0;
		expect(wildCardView(snap(rows), 'E')).toBeNull();
	});

	it('returns null for duplicate divisionRank in the top 3', () => {
		const rows = conference();
		find(rows, 'EA3').divisionRank = 2;
		expect(wildCardView(snap(rows), 'E')).toBeNull();
	});

	it('returns null for duplicate wildCardRank', () => {
		const rows = conference();
		const dup = rows.find((r) => r.wildCardRank === 4);
		if (dup) dup.wildCardRank = 3;
		expect(wildCardView(snap(rows), 'E')).toBeNull();
	});

	it('returns null for a gap in wildCardRank', () => {
		const rows = conference();
		const last = rows.find((r) => r.wildCardRank === 10);
		if (last) last.wildCardRank = 11;
		expect(wildCardView(snap(rows), 'E')).toBeNull();
	});

	it('returns null when wildCardRank does not start at 1', () => {
		const rows = conference().map((r) =>
			r.wildCardRank > 0 ? { ...r, wildCardRank: r.wildCardRank + 1 } : r
		);
		expect(wildCardView(snap(rows), 'E')).toBeNull();
	});

	it('returns null for one or three divisions', () => {
		const one = conference().filter((r) => r.division === 'A');
		expect(wildCardView(snap(one), 'E')).toBeNull();
		const third = [1, 2, 3].map((i) =>
			row({
				teamAbbrev: `EC${i}`,
				division: 'C',
				divisionName: 'Central',
				divisionRank: i,
				wildCardRank: 0
			})
		);
		expect(wildCardView(snap([...conference(), ...third]), 'E')).toBeNull();
	});

	it('returns null when there are fewer than 2 non-top rows', () => {
		const six = conference().filter((r) => r.wildCardRank === 0);
		expect(wildCardView(snap(six), 'E')).toBeNull();
		const seven = conference().filter((r) => r.wildCardRank <= 1);
		expect(wildCardView(snap(seven), 'E')).toBeNull();
	});

	it('returns null when top rows of one division disagree on divisionName', () => {
		const rows = conference();
		find(rows, 'EA2').divisionName = 'Other';
		expect(wildCardView(snap(rows), 'E')).toBeNull();
	});

	it('returns null when a team abbreviation repeats', () => {
		const rows = conference();
		rows[7].teamAbbrev = rows[0].teamAbbrev;
		expect(wildCardView(snap(rows), 'E')).toBeNull();
	});
});
