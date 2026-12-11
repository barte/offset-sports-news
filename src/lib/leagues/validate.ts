import { isGameDate, type GameDate } from '../core/game-date';
import { parseInstant } from '../core/instant';
import type {
	DateIndex,
	Game,
	GameEnd,
	GamesFile,
	StandingsRow,
	StandingsSnapshot,
	Team
} from './types';

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
	return typeof value === 'string' && value.length > 0;
}

function isFiniteNumber(value: unknown): value is number {
	return typeof value === 'number' && Number.isFinite(value);
}

function isCount(value: unknown): value is number {
	return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function isInteger(value: unknown): value is number {
	return typeof value === 'number' && Number.isInteger(value);
}

function isTeam(value: unknown): value is Team {
	return isRecord(value) && isNonEmptyString(value.abbrev) && isNonEmptyString(value.name);
}

function isGameEnd(value: unknown): value is GameEnd {
	return value === 'REG' || value === 'OT' || value === 'SO';
}

export function isGame(value: unknown): value is Game {
	if (!isRecord(value)) return false;
	if (!isInteger(value.id) || !isGameDate(value.gameDate)) return false;
	if (typeof value.startTimeUTC !== 'string' || parseInstant(value.startTimeUTC) === null) {
		return false;
	}
	if (typeof value.regularSeason !== 'boolean') return false;
	if (!isTeam(value.away) || !isTeam(value.home)) return false;
	if (value.status === 'final') {
		return isCount(value.awayScore) && isCount(value.homeScore) && isGameEnd(value.end);
	}
	if (value.status === 'postponed' || value.status === 'other') {
		return value.awayScore === null && value.homeScore === null && value.end === null;
	}
	return false;
}

export function isStandingsRow(value: unknown): value is StandingsRow {
	if (!isRecord(value)) return false;
	return (
		isNonEmptyString(value.teamAbbrev) &&
		isNonEmptyString(value.teamName) &&
		isNonEmptyString(value.teamCommonName) &&
		isNonEmptyString(value.conference) &&
		isNonEmptyString(value.conferenceName) &&
		isNonEmptyString(value.division) &&
		isNonEmptyString(value.divisionName) &&
		isCount(value.divisionRank) &&
		isCount(value.conferenceRank) &&
		isCount(value.wildCardRank) &&
		isInteger(value.leagueRank) &&
		value.leagueRank >= 1 &&
		isCount(value.gamesPlayed) &&
		isCount(value.wins) &&
		isCount(value.losses) &&
		isCount(value.otLosses) &&
		isCount(value.points) &&
		isFiniteNumber(value.pointPct) &&
		isCount(value.regulationWins) &&
		isInteger(value.goalDiff) &&
		isCount(value.l10Wins) &&
		isCount(value.l10Losses) &&
		isCount(value.l10OtLosses) &&
		typeof value.streakCode === 'string' &&
		isCount(value.streakCount)
	);
}

export function parseDateIndex(value: unknown): DateIndex | null {
	if (!isRecord(value)) return null;
	if (typeof value.generatedAt !== 'string' || !Array.isArray(value.dates)) return null;
	const dates = [...new Set((value.dates as unknown[]).filter(isGameDate))].sort();
	return { generatedAt: value.generatedAt, dates };
}

export function parseGamesFile(value: unknown, expectedDate: GameDate): GamesFile | null {
	if (!isRecord(value) || value.gameDate !== expectedDate || !Array.isArray(value.games)) {
		return null;
	}
	const games = value.games as unknown[];
	const ids = new Set<number>();
	for (const game of games) {
		if (!isGame(game) || game.gameDate !== expectedDate || ids.has(game.id)) return null;
		ids.add(game.id);
	}
	return { gameDate: expectedDate, games: games as Game[] };
}

export function parseStandingsSnapshot(
	value: unknown,
	expectedDate: GameDate
): StandingsSnapshot | null {
	if (!isRecord(value) || value.date !== expectedDate || !Array.isArray(value.rows)) return null;
	const rows = value.rows as unknown[];
	if (rows.length === 0 || !rows.every(isStandingsRow)) return null;
	return { date: expectedDate, rows: rows };
}
