import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchJson } from './fetch-json';

function serve(result: () => Promise<Response>): void {
	vi.stubGlobal(
		'fetch',
		vi.fn(() => result())
	);
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('fetchJson', () => {
	it('returns the parsed JSON of a 2xx response', async () => {
		serve(() => Promise.resolve(Response.json({ a: 1 })));
		expect(await fetchJson('/data/x.json')).toEqual({ a: 1 });
	});

	it('returns null for a non-2xx status', async () => {
		serve(() => Promise.resolve(new Response('x', { status: 404 })));
		expect(await fetchJson('/data/x.json')).toBeNull();
	});

	it('returns null when the request fails', async () => {
		serve(() => Promise.reject(new Error('offline')));
		expect(await fetchJson('/data/x.json')).toBeNull();
	});

	it('returns null for invalid JSON', async () => {
		serve(() => Promise.resolve(new Response('not json', { status: 200 })));
		expect(await fetchJson('/data/x.json')).toBeNull();
	});
});
