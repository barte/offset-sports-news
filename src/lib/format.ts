import type { Cutoff } from './core/cutoff';
import type { GameEnd } from './core/data-files';
import type { ResultOutcome } from './core/games';
import type { GameDate } from './core/game-date';

const formatter = new Intl.DateTimeFormat('en-US', {
	weekday: 'short',
	month: 'short',
	day: 'numeric',
	year: 'numeric',
	timeZone: 'UTC'
});

const shortFormatter = new Intl.DateTimeFormat('en-US', {
	month: 'short',
	day: 'numeric',
	timeZone: 'UTC'
});

const weekdayShortFormatter = new Intl.DateTimeFormat('en-US', {
	weekday: 'short',
	month: 'short',
	day: 'numeric',
	timeZone: 'UTC'
});

// 24-hour clock with 00 (not 24) for the midnight hour, e.g. "00:05", "19:00".
const CLOCK_24H = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } as const;

/** Formats an ISO instant such as "Wed, Dec 2, 21:00"; '' if unparseable. Omit timeZone for the local zone. */
export function formatArticleTime(iso: string, timeZone?: string): string {
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return '';
	return new Intl.DateTimeFormat('en-US', {
		weekday: 'short',
		month: 'short',
		day: 'numeric',
		...CLOCK_24H,
		timeZone
	}).format(date);
}

/** Formats an ISO instant as a local 24-hour clock time such as "19:00"; '' if unparseable. */
export function formatGameTime(iso: string, timeZone?: string): string {
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return '';
	return new Intl.DateTimeFormat('en-US', { ...CLOCK_24H, timeZone }).format(date);
}

/** Formats a game date such as 2026-12-02 as "Wed, Dec 2, 2026". */
export function formatGameDate(date: GameDate): string {
	return formatter.format(new Date(`${date}T00:00:00Z`));
}

/** Formats a game date such as 2026-12-09 as "Dec 9". */
export function formatShortGameDate(date: GameDate): string {
	return shortFormatter.format(new Date(`${date}T00:00:00Z`));
}

/** Formats a game date such as 2027-03-01 as "Mon, Mar 1". */
export function formatWeekdayShortDate(date: GameDate): string {
	return weekdayShortFormatter.format(new Date(`${date}T00:00:00Z`));
}

/** Formats a point percentage such as 0.6724 as ".672" (1 as "1.000"); '' if not finite. */
export function formatPointPct(value: number): string {
	if (!Number.isFinite(value)) return '';
	const text = value.toFixed(3);
	return text.startsWith('0.') ? text.slice(1) : text;
}

/** Formats an integer with an explicit plus sign when positive, e.g. 14 as "+14"; '' if not finite. */
export function formatSigned(value: number): string {
	if (!Number.isFinite(value)) return '';
	return value > 0 ? `+${value}` : String(value);
}

/** Explains the news window for a cutoff game date, in game days only (no local clock times). */
export function cutoffWindowText(cutoffGameDate: GameDate, cutoff: Cutoff): string {
	return cutoff.nextGameDate === null
		? `The schedule after ${formatGameDate(cutoffGameDate)} isn't known yet, so you'll see news up to the morning after it (North American time).`
		: `Game dates follow North American time. You'll see news from before the games of ${formatGameDate(cutoff.nextGameDate)} start.`;
}

/** Labels how a finished game ended: "Final", "Final/OT" or "Final/SO". */
function finalLabel(end: GameEnd): string {
	return end === 'REG' ? 'Final' : `Final/${end}`;
}

/** The status line under a result: "Final", "Final/OT", "Final/SO", "Postponed" or "Not final". */
export function resultStatusLabel(outcome: ResultOutcome): string {
	if (outcome.kind === 'final') return finalLabel(outcome.end);
	return outcome.kind === 'postponed' ? 'Postponed' : 'Not final';
}
