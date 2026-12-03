import { describe, expect, it } from 'vitest';
import { NHL_SOURCES } from './sources';

describe('NHL_SOURCES', () => {
	it('has unique ids', () =>
		expect(new Set(NHL_SOURCES.map((s) => s.id)).size).toBe(NHL_SOURCES.length));
	it('uses https feed urls', () =>
		NHL_SOURCES.forEach((s) => expect(s.url.startsWith('https://')).toBe(true)));
	it('matches the approved source list', () =>
		expect(NHL_SOURCES.map((s) => [s.id, s.fullText])).toEqual([
			['dailyfaceoff', true],
			['yahoo', true],
			['hockeysverige', true],
			['sportsnet', false],
			['cbs', false]
		]));
});
