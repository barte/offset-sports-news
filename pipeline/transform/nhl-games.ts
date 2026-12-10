import { isGameDate, type GameDate } from '../../src/lib/core/game-date';
import type { Game, GameEnd, GameStatus, Team } from '../../src/lib/leagues/types';
import { isGame } from '../../src/lib/leagues/validate';

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null;
}

function defaultName(value: unknown): string | null {
	if (!isRecord(value) || typeof value.default !== 'string' || value.default === '') return null;
	return value.default;
}

function parseTeam(value: unknown): Team | null {
	if (!isRecord(value) || typeof value.abbrev !== 'string') return null;
	const place = defaultName(value.placeName);
	const common = defaultName(value.commonName);
	if (place === null || common === null) return null;
	return { abbrev: value.abbrev, name: `${place} ${common}` };
}

function statusOf(game: Record<string, unknown>): GameStatus {
	if (game.gameState === 'OFF' || game.gameState === 'FINAL') return 'final';
	return game.gameScheduleState === 'PPD' ? 'postponed' : 'other';
}

function endOf(game: Record<string, unknown>): GameEnd | null {
	if (!isRecord(game.gameOutcome)) return null;
	const type = game.gameOutcome.lastPeriodType;
	return type === 'REG' || type === 'OT' || type === 'SO' ? type : null;
}

function parseGame(raw: unknown, gameDate: GameDate): Game | null {
	if (!isRecord(raw) || typeof raw.id !== 'number') return null;
	const away = parseTeam(raw.awayTeam);
	const home = parseTeam(raw.homeTeam);
	if (away === null || home === null || typeof raw.startTimeUTC !== 'string') return null;
	const status = statusOf(raw);
	const final = status === 'final';
	const awayRaw = (raw.awayTeam as Record<string, unknown>).score;
	const homeRaw = (raw.homeTeam as Record<string, unknown>).score;
	const game = {
		id: raw.id,
		gameDate,
		startTimeUTC: raw.startTimeUTC,
		regularSeason: raw.gameType === 2,
		away,
		home,
		status,
		awayScore: final ? awayRaw : null,
		homeScore: final ? homeRaw : null,
		end: final ? endOf(raw) : null
	};
	// isGame rejects bad scores, a missing end on a final game and a bad start time.
	return isGame(game) ? game : null;
}

/**
 * Normalizes NHL schedule responses into the games on dates from..to
 * (inclusive). Returns null if any game in that range is malformed; never a
 * partial list. Games repeated across overlapping weeks are kept once.
 */
export function parseNhlGames(
	responses: readonly unknown[],
	from: GameDate,
	to: GameDate
): Game[] | null {
	const byId = new Map<number, Game>();
	for (const response of responses) {
		if (!isRecord(response) || !Array.isArray(response.gameWeek)) return null;
		for (const day of response.gameWeek as unknown[]) {
			if (!isRecord(day) || !isGameDate(day.date) || !Array.isArray(day.games)) return null;
			if (day.date < from || day.date > to) continue;
			for (const raw of day.games as unknown[]) {
				const game = parseGame(raw, day.date);
				if (game === null) return null;
				byId.set(game.id, game);
			}
		}
	}
	return [...byId.values()].sort(
		(a, b) =>
			(a.gameDate < b.gameDate ? -1 : a.gameDate > b.gameDate ? 1 : 0) ||
			Date.parse(a.startTimeUTC) - Date.parse(b.startTimeUTC) ||
			a.id - b.id
	);
}
