import { describe, expect, it } from 'vitest';
import { NHL_SOURCE_IDS, NHL_SOURCES } from './sources';

const APPROVED: [string, boolean][] = [
	['dailyfaceoff', true],
	['yahoo', true],
	['thehockeynews', true],
	['sportsnet', false],
	['cbs', false]
];

describe('NHL_SOURCES', () => {
	it('has unique ids', () =>
		expect(new Set(NHL_SOURCES.map((s) => s.id)).size).toBe(NHL_SOURCES.length));
	it('uses https feed urls', () =>
		NHL_SOURCES.forEach((s) => expect(s.url.startsWith('https://')).toBe(true)));
	it('matches the approved source list', () =>
		expect(NHL_SOURCES.map((s) => [s.id, s.fullText])).toEqual(APPROVED));
	it('takes every item from The Hockey News', () => {
		const thn = NHL_SOURCES.find((s) => s.id === 'thehockeynews');
		expect(thn?.nhlRule).toEqual({ kind: 'all' });
		expect(thn?.url).toBe('https://thehockeynews.com/.rss/full/');
	});
	it('lists the ids of every source in order', () =>
		expect(NHL_SOURCE_IDS).toEqual(APPROVED.map(([id]) => id)));
});
