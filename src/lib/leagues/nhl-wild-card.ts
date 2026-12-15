import { compareStrings } from '../core/compare';
import type { StandingsRow, StandingsSnapshot } from './types';

export interface WildCardDivision {
	abbrev: string;
	name: string;
	/** Exactly 3, ordered by divisionRank. */
	teams: StandingsRow[];
}

export interface WildCardView {
	conference: string;
	conferenceName: string;
	divisions: WildCardDivision[];
	/** Wild-card ranks 1-2. */
	wildCard: StandingsRow[];
	/** Wild-card ranks 3 and below. */
	rest: StandingsRow[];
}

/**
 * Groups one conference into its division top 3s, the two wild cards and the rest, using the
 * API's ranks only. Returns null when the data doesn't have the expected shape, so the page
 * shows "unavailable" rather than a partial table.
 */
export function wildCardView(snapshot: StandingsSnapshot, conference: string): WildCardView | null {
	const rows = snapshot.rows.filter((row) => row.conference === conference);
	if (rows.length === 0) return null;
	if (new Set(rows.map((row) => row.teamAbbrev)).size !== rows.length) return null;

	const byDivision = new Map<string, StandingsRow[]>();
	const others: StandingsRow[] = [];
	for (const row of rows) {
		if (row.wildCardRank === 0) {
			const list = byDivision.get(row.division) ?? [];
			list.push(row);
			byDivision.set(row.division, list);
		} else {
			others.push(row);
		}
	}
	if (byDivision.size !== 2) return null;

	const divisions: WildCardDivision[] = [];
	for (const [abbrev, teams] of byDivision) {
		if (teams.length !== 3) return null;
		if (teams.some((team) => team.divisionName !== teams[0].divisionName)) return null;
		const sorted = [...teams].sort((a, b) => a.divisionRank - b.divisionRank);
		if (sorted.some((team, index) => team.divisionRank !== index + 1)) return null;
		divisions.push({ abbrev, name: sorted[0].divisionName, teams: sorted });
	}
	divisions.sort((a, b) => compareStrings(a.name, b.name));

	const ranked = [...others].sort((a, b) => a.wildCardRank - b.wildCardRank);
	if (ranked.length < 2) return null;
	if (ranked.some((team, index) => team.wildCardRank !== index + 1)) return null;

	return {
		conference,
		conferenceName: rows[0].conferenceName,
		divisions,
		wildCard: ranked.slice(0, 2),
		rest: ranked.slice(2)
	};
}
