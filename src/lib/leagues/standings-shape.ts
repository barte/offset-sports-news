import type { StandingsRow, StandingsSnapshot } from './types';

/**
 * Shape checks shared by every standings view. Each returns null when the data doesn't have the
 * expected shape, so a page shows "unavailable" rather than a partial or guessed table.
 */

export type RankKey = 'divisionRank' | 'conferenceRank' | 'wildCardRank' | 'leagueRank';

export function hasUniqueTeams(rows: readonly StandingsRow[]): boolean {
	return new Set(rows.map((row) => row.teamAbbrev)).size === rows.length;
}

/** The conference's rows: null unless there is at least one and each team appears once. */
export function conferenceRows(
	snapshot: StandingsSnapshot,
	conference: string
): StandingsRow[] | null {
	const rows = snapshot.rows.filter((row) => row.conference === conference);
	return rows.length > 0 && hasUniqueTeams(rows) ? rows : null;
}

/** Rows grouped by division in first-seen order: null unless exactly two, each with one divisionName. */
export function twoDivisions(rows: readonly StandingsRow[]): StandingsRow[][] | null {
	const byDivision = new Map<string, StandingsRow[]>();
	for (const row of rows) {
		const list = byDivision.get(row.division) ?? [];
		list.push(row);
		byDivision.set(row.division, list);
	}
	if (byDivision.size !== 2) return null;
	const groups = [...byDivision.values()];
	const consistent = groups.every((teams) =>
		teams.every((team) => team.divisionName === teams[0].divisionName)
	);
	return consistent ? groups : null;
}

/** Rows ordered by one of the NHL's ranks: null unless there are rows and the ranks are exactly 1..n. */
export function inRankOrder(rows: readonly StandingsRow[], key: RankKey): StandingsRow[] | null {
	if (rows.length === 0) return null;
	const sorted = [...rows].sort((a, b) => a[key] - b[key]);
	return sorted.every((row, index) => row[key] === index + 1) ? sorted : null;
}
