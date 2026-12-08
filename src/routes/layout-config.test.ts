import { describe, expect, it } from 'vitest';
import { prerender, ssr, trailingSlash } from './+layout';

describe('root layout config', () => {
	it('stays a prerendered client-only app with trailing slashes', () => {
		expect(ssr).toBe(false);
		expect(prerender).toBe(true);
		expect(trailingSlash).toBe('always');
	});
});
