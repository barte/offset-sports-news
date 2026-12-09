import type { Cutoff } from './core/cutoff';
import type { GameDate } from './core/game-date';

const formatter = new Intl.DateTimeFormat('en-US', {
	weekday: 'short',
	month: 'short',
	day: 'numeric',
	year: 'numeric',
	timeZone: 'UTC'
});

/** Formats an ISO instant such as "Wed, Dec 2, 9:00 PM"; '' if unparseable. Omit timeZone for the local zone. */
export function formatArticleTime(iso: string, timeZone?: string): string {
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return '';
	return new Intl.DateTimeFormat('en-US', {
		weekday: 'short',
		month: 'short',
		day: 'numeric',
		hour: 'numeric',
		minute: '2-digit',
		timeZone
	}).format(date);
}

/** Formats a game date such as 2026-12-02 as "Wed, Dec 2, 2026". */
export function formatGameDate(date: GameDate): string {
	return formatter.format(new Date(`${date}T00:00:00Z`));
}

/** Explains the news window for a cutoff game date, in game days only (no local clock times). */
export function cutoffWindowText(cutoffGameDate: GameDate, cutoff: Cutoff): string {
	return cutoff.nextGameDate === null
		? `The schedule after ${formatGameDate(cutoffGameDate)} isn't known yet, so you'll see news up to the morning after it (North American time).`
		: `Game dates follow North American time. You'll see news from before the games of ${formatGameDate(cutoff.nextGameDate)} start.`;
}
