import { addDays, isGameDate, type GameDate } from './game-date';

/** Milliseconds the zone is ahead of UTC at the given instant. */
function zoneOffsetMs(utcMs: number, timeZone: string): number {
	const parts = new Intl.DateTimeFormat('en-US', {
		timeZone,
		hourCycle: 'h23',
		year: 'numeric',
		month: 'numeric',
		day: 'numeric',
		hour: 'numeric',
		minute: 'numeric',
		second: 'numeric'
	}).formatToParts(new Date(utcMs));
	const get = (type: string): number => Number(parts.find((p) => p.type === type)?.value);
	const asUtc = Date.UTC(
		get('year'),
		get('month') - 1,
		get('day'),
		get('hour'),
		get('minute'),
		get('second')
	);
	return asUtc - utcMs;
}

/**
 * Filtering timestamp for a trade made on `date` (a date in `timeZone`): midnight at the start of
 * the next day in that zone, as a UTC instant. A trade happened at some point during its date, so
 * it's only safe once the whole date is over. Null for an invalid date (hidden).
 */
export function tradeTimestamp(date: GameDate, timeZone: string): Date | null {
	if (!isGameDate(date)) return null;
	const [year, month, day] = addDays(date, 1).split('-').map(Number);
	const midnightAsUtc = Date.UTC(year, month - 1, day);
	let guess = midnightAsUtc;
	// Twice: the second pass settles the offset when the first guess sits across a DST change.
	for (let i = 0; i < 2; i++) guess = midnightAsUtc - zoneOffsetMs(guess, timeZone);
	return new Date(guess);
}
