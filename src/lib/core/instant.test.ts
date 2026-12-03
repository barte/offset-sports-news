import { describe, expect, it } from 'vitest';
import { parseInstant } from './instant';

describe('parseInstant', () => {
	it.each(['2026-12-03T00:30:00Z', '2026-12-02T19:30:00-05:00'])('parses %s', (value) =>
		expect(parseInstant(value)?.toISOString()).toBe('2026-12-03T00:30:00.000Z')
	);
	it.each(['2026-12-03T00:30:00', 'Dec 3 2026', ''])('returns null for %j', (value) =>
		expect(parseInstant(value)).toBeNull()
	);
});
