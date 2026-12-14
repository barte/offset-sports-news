import { compareStrings } from '../core/compare';
import { wildCardView, type WildCardView } from './nhl-wild-card';
import type { StandingsRow, StandingsSnapshot } from './types';

export type StandingsViewKind = 'wildcard' | 'division' | 'conference' | 'league';

/** A team plus the NHL rank that ordered it within its section. */
export interface RankedRow {
	rank: number;
	team: StandingsRow;
}

export interface StandingsSection {
	/** Heading row above the rows; null = no heading row. */
	heading: string | null;
	/** True for the dashed "Playoff line" divider style instead of a section heading. */
	divider: boolean;
	rows: RankedRow[];
}

type RankKey = 'divisionRank' | 'conferenceRank' | 'leagueRank';

/**
 * Orders rows by one of the NHL's ranks. Returns null unless those ranks are exactly 1..n, so a
 * duplicate or a gap never turns into a table in a guessed order.
 */
function ranked(rows: StandingsRow[], key: RankKey): RankedRow[] | null {
	if (rows.length === 0) return null;
	const sorted = [...rows].sort((a, b) => a[key] - b[key]);
	if (sorted.some((row, index) => row[key] !== index + 1)) return null;
	return sorted.map((team) => ({ rank: team[key], team }));
}

function uniqueTeams(rows: StandingsRow[]): boolean {
	return new Set(rows.map((row) => row.teamAbbrev)).size === rows.length;
}

function conferenceRows(snapshot: StandingsSnapshot, conference: string): StandingsRow[] | null {
	const rows = snapshot.rows.filter((row) => row.conference === conference);
	return rows.length > 0 && uniqueTeams(rows) ? rows : null;
}

function byRank(rows: StandingsRow[], key: RankKey): RankedRow[] {
	return [...rows].sort((a, b) => a[key] - b[key]).map((team) => ({ rank: team[key], team }));
}

/** The wild-card view as sections: division top 3s, the two wild cards, then the rest. */
export function wildCardSections(view: WildCardView): StandingsSection[] {
	return [
		...view.divisions.map((division) => ({
			heading: division.name,
			divider: false,
			rows: byRank(division.teams, 'divisionRank')
		})),
		{
			heading: 'Wild card',
			divider: false,
			rows: view.wildCard.map((team) => ({ rank: team.wildCardRank, team }))
		},
		{
			heading: 'Playoff line',
			divider: true,
			rows: view.rest.map((team) => ({ rank: team.wildCardRank, team }))
		}
	];
}

/** The conference's two divisions, sorted by name, each ordered and ranked by divisionRank. */
export function divisionSections(
	snapshot: StandingsSnapshot,
	conference: string
): StandingsSection[] | null {
	const rows = conferenceRows(snapshot, conference);
	if (!rows) return null;

	const byDivision = new Map<string, StandingsRow[]>();
	for (const row of rows) {
		const list = byDivision.get(row.division) ?? [];
		list.push(row);
		byDivision.set(row.division, list);
	}
	if (byDivision.size !== 2) return null;

	const sections: StandingsSection[] = [];
	for (const teams of byDivision.values()) {
		const name = teams[0].divisionName;
		if (teams.some((team) => team.divisionName !== name)) return null;
		const list = ranked(teams, 'divisionRank');
		if (!list) return null;
		sections.push({ heading: name, divider: false, rows: list });
	}
	const name = (s: StandingsSection): string => s.heading ?? '';
	return sections.sort((a, b) => compareStrings(name(a), name(b)));
}

/** The conference's teams in one section, ordered and ranked by conferenceRank. */
export function conferenceSections(
	snapshot: StandingsSnapshot,
	conference: string
): StandingsSection[] | null {
	const rows = conferenceRows(snapshot, conference);
	if (!rows) return null;
	const list = ranked(rows, 'conferenceRank');
	if (!list) return null;
	return [{ heading: rows[0].conferenceName, divider: false, rows: list }];
}

/** All teams in one unheaded section, ordered and ranked by leagueRank. */
export function leagueSections(snapshot: StandingsSnapshot): StandingsSection[] | null {
	if (!uniqueTeams(snapshot.rows)) return null;
	const list = ranked(snapshot.rows, 'leagueRank');
	if (!list) return null;
	return [{ heading: null, divider: false, rows: list }];
}

/** The sections for one view of the cutoff's snapshot, or null when the data doesn't fit it. */
export function standingsSections(
	snapshot: StandingsSnapshot,
	view: StandingsViewKind,
	conference: string
): StandingsSection[] | null {
	switch (view) {
		case 'wildcard': {
			const wildCard = wildCardView(snapshot, conference);
			return wildCard ? wildCardSections(wildCard) : null;
		}
		case 'division':
			return divisionSections(snapshot, conference);
		case 'conference':
			return conferenceSections(snapshot, conference);
		case 'league':
			return leagueSections(snapshot);
	}
}
