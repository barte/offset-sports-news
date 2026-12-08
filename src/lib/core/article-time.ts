import { parseInstant } from './instant';

export interface ArticleTimes {
	published: string | null;
	updated: string | null;
	firstSeen: string;
}

/**
 * An article's timestamp is max(published, updated, firstSeen). Returns null
 * (hide the article) when published is missing or any present value is not a
 * strict ISO-8601 instant with an explicit offset.
 */
export function effectiveTimestamp(times: ArticleTimes): Date | null {
	if (times.published === null) return null;
	const published = parseInstant(times.published);
	const firstSeen = parseInstant(times.firstSeen);
	if (published === null || firstSeen === null) return null;
	let latest = Math.max(published.getTime(), firstSeen.getTime());
	if (times.updated !== null) {
		const updated = parseInstant(times.updated);
		if (updated === null) return null;
		latest = Math.max(latest, updated.getTime());
	}
	return new Date(latest);
}
