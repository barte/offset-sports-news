import { compareStrings } from '../core/compare';
import { wildCardView, type WildCardView } from './nhl-wild-card';
import {
	conferenceRows,
	hasUniqueTeams,
	inRankOrder,
	twoDivisions,
	type RankKey
} from './standings-shape';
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

/** Rows ordered by one of the NHL's ranks, each with that rank; null unless the ranks are exactly 1..n. */
function rankedRows(rows: readonly StandingsRow[], key: RankKey): RankedRow[] | null {
	const sorted = inRankOrder(rows, key);
	return sorted === null ? null : sorted.map((team) => ({ rank: team[key], team }));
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
	const groups = twoDivisions(rows);
	if (!groups) return null;

	const sections: StandingsSection[] = [];
	for (const teams of groups) {
		const list = rankedRows(teams, 'divisionRank');
		if (!list) return null;
		sections.push({ heading: teams[0].divisionName, divider: false, rows: list });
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
	const list = rankedRows(rows, 'conferenceRank');
	if (!list) return null;
	return [{ heading: rows[0].conferenceName, divider: false, rows: list }];
}

/** All teams in one unheaded section, ordered and ranked by leagueRank. */
export function leagueSections(snapshot: StandingsSnapshot): StandingsSection[] | null {
	if (!hasUniqueTeams(snapshot.rows)) return null;
	const list = rankedRows(snapshot.rows, 'leagueRank');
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
