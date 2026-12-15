import { describe, expect, it } from 'vitest';
import { pageTitle } from './page-title';

describe('pageTitle', () => {
	it('joins the page name and the site name', () =>
		expect(pageTitle('Standings')).toBe('Standings · Offset Sports News'));
	it('uses the site name alone for an empty name', () =>
		expect(pageTitle('')).toBe('Offset Sports News'));
	it('uses the site name alone for a blank name', () =>
		expect(pageTitle('   ')).toBe('Offset Sports News'));
});
