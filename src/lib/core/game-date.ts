export type GameDate = string & { readonly __brand: 'GameDate' };

const GAME_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function toUtcMs(value: string): number {
	const [year, month, day] = value.split('-').map(Number);
	return Date.UTC(year, month - 1, day);
}

export function isGameDate(value: unknown): value is GameDate {
	if (typeof value !== 'string' || !GAME_DATE_PATTERN.test(value)) return false;
	const ms = toUtcMs(value);
	return !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === value;
}

export function addDays(date: GameDate, days: number): GameDate {
	const shifted = new Date(toUtcMs(date) + days * 86_400_000);
	return shifted.toISOString().slice(0, 10) as GameDate;
}

export function todayInTimeZone(now: Date, timeZone: string): GameDate {
	const parts = new Intl.DateTimeFormat('en-CA', {
		timeZone,
		year: 'numeric',
		month: '2-digit',
		day: '2-digit'
	}).formatToParts(now);
	const get = (type: string): string => parts.find((p) => p.type === type)?.value ?? '';
	return `${get('year')}-${get('month')}-${get('day')}` as GameDate;
}
