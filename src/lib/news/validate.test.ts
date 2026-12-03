import { describe, expect, it } from 'vitest';
import { isArticle, isDayKey, parseNewsIndex } from './validate';

const VALID = {
	id: 'a1',
	sourceId: 'yahoo',
	title: 'T',
	link: 'https://example.com/a',
	summary: 's',
	contentHtml: '<p>x</p>',
	published: '2026-12-02T10:00:00.000Z',
	updated: '2026-12-02T11:00:00.000Z',
	firstSeen: '2026-12-02T12:00:00.000Z'
};

describe('isArticle', () => {
	it('accepts a valid article', () => {
		expect(isArticle(VALID)).toBe(true);
	});
	it('accepts null contentHtml and null updated', () => {
		expect(isArticle({ ...VALID, contentHtml: null, updated: null })).toBe(true);
	});
	it('rejects a missing firstSeen', () => {
		const rest: Record<string, unknown> = { ...VALID };
		delete rest.firstSeen;
		expect(isArticle(rest)).toBe(false);
	});
	it('rejects a numeric title', () => {
		expect(isArticle({ ...VALID, title: 5 })).toBe(false);
	});
	it('rejects contentHtml: 1', () => {
		expect(isArticle({ ...VALID, contentHtml: 1 })).toBe(false);
	});
	it('rejects non-objects', () => {
		expect(isArticle(null)).toBe(false);
		expect(isArticle('x')).toBe(false);
		expect(isArticle([])).toBe(false);
	});
});

describe('isDayKey', () => {
	it('matches YYYY-MM-DD only', () => {
		expect(isDayKey('2026-12-02')).toBe(true);
		expect(isDayKey('../2026-12-02')).toBe(false);
		expect(isDayKey('2026-12-02/../x')).toBe(false);
		expect(isDayKey(20261202)).toBe(false);
	});
});

describe('parseNewsIndex', () => {
	it('keeps valid day keys, sorted ascending', () => {
		expect(
			parseNewsIndex({ generatedAt: 'g', days: ['2026-12-02', '../x', '2026-12-01', 3] })
		).toEqual({ generatedAt: 'g', days: ['2026-12-01', '2026-12-02'] });
	});
	it('returns null for malformed input', () => {
		expect(parseNewsIndex(null)).toBeNull();
		expect(parseNewsIndex({ generatedAt: 'g', days: 'x' })).toBeNull();
		expect(parseNewsIndex({ generatedAt: 1, days: [] })).toBeNull();
	});
});
