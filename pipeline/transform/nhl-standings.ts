import type { GameDate } from '../../src/lib/core/game-date';
import type { StandingsRow, StandingsSnapshot } from '../../src/lib/leagues/types';
import { isStandingsRow } from '../../src/lib/leagues/validate';

export const NHL_TEAM_COUNT = 32;

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null;
}

function defaultName(value: unknown): unknown {
	return isRecord(value) ? value.default : undefined;
}

function parseRow(raw: unknown, date: GameDate): StandingsRow | null {
	if (!isRecord(raw) || raw.date !== date) return null;
	const row = {
		teamAbbrev: defaultName(raw.teamAbbrev),
		teamName: defaultName(raw.teamName),
		teamCommonName: defaultName(raw.teamCommonName),
		conference: raw.conferenceAbbrev,
		conferenceName: raw.conferenceName,
		division: raw.divisionAbbrev,
		divisionName: raw.divisionName,
		divisionRank: raw.divisionSequence,
		conferenceRank: raw.conferenceSequence,
		wildCardRank: raw.wildcardSequence,
		leagueRank: raw.leagueSequence,
		gamesPlayed: raw.gamesPlayed,
		wins: raw.wins,
		losses: raw.losses,
		otLosses: raw.otLosses,
		points: raw.points,
		pointPct: raw.pointPctg,
		regulationWins: raw.regulationWins,
		goalDiff: raw.goalDifferential,
		l10Wins: raw.l10Wins,
		l10Losses: raw.l10Losses,
		l10OtLosses: raw.l10OtLosses,
		streakCode: raw.streakCode,
		streakCount: raw.streakCount
	};
	return isStandingsRow(row) ? row : null;
}

/**
 * Normalizes an NHL standings response for `date`. Returns null unless there
 * are exactly NHL_TEAM_COUNT well-formed rows that all carry the requested date
 * (the API answers 200 with an empty list for a future date).
 */
export function parseNhlStandings(json: unknown, date: GameDate): StandingsSnapshot | null {
	if (!isRecord(json) || !Array.isArray(json.standings)) return null;
	if (json.standings.length !== NHL_TEAM_COUNT) return null;
	const rows: StandingsRow[] = [];
	for (const raw of json.standings as unknown[]) {
		const row = parseRow(raw, date);
		if (row === null) return null;
		rows.push(row);
	}
	return { date, rows };
}
