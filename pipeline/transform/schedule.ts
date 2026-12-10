import type { GameDay } from '../../src/lib/core/cutoff';
import { isGameDate, type GameDate } from '../../src/lib/core/game-date';
import { parseInstant } from '../../src/lib/core/instant';

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null;
}

/**
 * Turns NHL schedule responses into one game day per date with games (earliest
 * start wins, compared by parsed time). Returns null if there are no responses
 * or anything is malformed; never a partial schedule.
 */
export function buildGameDays(responses: readonly unknown[]): GameDay[] | null {
	if (responses.length === 0) return null;
	const earliest = new Map<GameDate, { time: number; start: string }>();
	for (const response of responses) {
		if (!isRecord(response) || !Array.isArray(response.gameWeek)) return null;
		if (response.gameWeek.length === 0) return null;
		for (const day of response.gameWeek as unknown[]) {
			if (!isRecord(day) || !isGameDate(day.date) || !Array.isArray(day.games)) return null;
			for (const game of day.games as unknown[]) {
				if (!isRecord(game) || typeof game.startTimeUTC !== 'string') return null;
				const parsed = parseInstant(game.startTimeUTC);
				if (parsed === null) return null;
				const time = parsed.getTime();
				const current = earliest.get(day.date);
				if (current === undefined || time < current.time) {
					earliest.set(day.date, { time, start: game.startTimeUTC });
				}
			}
		}
	}
	return [...earliest.entries()]
		.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
		.map(([gameDate, { start }]) => ({ gameDate, firstStartUTC: start }));
}
