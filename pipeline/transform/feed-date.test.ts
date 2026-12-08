import { describe, expect, it } from 'vitest';
import { parseFeedDate } from './feed-date';

describe('parseFeedDate', () => {
	it.each([
		['Thu, 03 Dec 2026 12:00:00 GMT', '2026-12-03T12:00:00.000Z'],
		['Thu, 03 Dec 2026 13:04:00 +0000', '2026-12-03T13:04:00.000Z'],
		['Thu, 03 Dec 2026 01:35:37 EST', '2026-12-03T06:35:37.000Z'],
		['Sat, 04 Jul 2026 20:00:00 EDT', '2026-07-05T00:00:00.000Z'],
		['Wed, 02 Dec 2026 20:30:34 -0800', '2026-12-03T04:30:34.000Z'],
		['  Wed, 02 Dec 2026 20:30:34 +0000  ', '2026-12-02T20:30:34.000Z'],
		['03 Dec 2026 12:00 GMT', '2026-12-03T12:00:00.000Z']
	])('parses %s', (input, iso) => expect(parseFeedDate(input)).toBe(iso));

	it.each([
		undefined,
		'',
		'yesterday',
		'Thu, 03 Dec 2026 12:00:00 CET',
		'Thu, 31 Feb 2026 12:00:00 GMT',
		'2026-12-03T12:00:00Z',
		'Thu, 03 Dec 2026 24:00:00 GMT',
		'Thu, 03 Dec 2026 12:60:00 GMT',
		'Thu, 03 Dec 2026 12:00:60 GMT'
	])('rejects %s', (input) => expect(parseFeedDate(input)).toBeNull());
});
