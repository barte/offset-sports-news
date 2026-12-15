import { compareStrings } from '../core/compare';
import { conferenceRows, inRankOrder, twoDivisions } from './standings-shape';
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
	const rows = conferenceRows(snapshot, conference);
	if (rows === null) return null;

	const groups = twoDivisions(rows.filter((row) => row.wildCardRank === 0));
	if (groups === null) return null;
	const divisions: WildCardDivision[] = [];
	for (const teams of groups) {
		if (teams.length !== 3) return null;
		const sorted = inRankOrder(teams, 'divisionRank');
		if (sorted === null) return null;
		divisions.push({ abbrev: sorted[0].division, name: sorted[0].divisionName, teams: sorted });
	}
	divisions.sort((a, b) => compareStrings(a.name, b.name));

	const others = rows.filter((row) => row.wildCardRank !== 0);
	if (others.length < 2) return null;
	const ranked = inRankOrder(others, 'wildCardRank');
	if (ranked === null) return null;

	return {
		conference,
		conferenceName: rows[0].conferenceName,
		divisions,
		wildCard: ranked.slice(0, 2),
		rest: ranked.slice(2)
	};
}
