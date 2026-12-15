import { describe, expect, it } from 'vitest';
import { createLatestRequest } from './latest-request';

describe('createLatestRequest', () => {
	it('reports the only request as current', () => {
		const latest = createLatestRequest();
		const first = latest.begin();
		expect(first()).toBe(true);
	});

	it('makes an earlier request stale once a later one begins', () => {
		const latest = createLatestRequest();
		const first = latest.begin();
		const second = latest.begin();
		expect(first()).toBe(false);
		expect(second()).toBe(true);
	});

	it('keeps two helpers independent', () => {
		const one = createLatestRequest();
		const other = createLatestRequest();
		const current = one.begin();
		other.begin();
		expect(current()).toBe(true);
	});
});
