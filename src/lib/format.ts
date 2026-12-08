import type { GameDate } from './core/game-date';

const formatter = new Intl.DateTimeFormat('en-US', {
	weekday: 'short',
	month: 'short',
	day: 'numeric',
	year: 'numeric',
	timeZone: 'UTC'
});

/** Formats a game date such as 2026-12-02 as "Wed, Dec 2, 2026". */
export function formatGameDate(date: GameDate): string {
	return formatter.format(new Date(`${date}T00:00:00Z`));
}
