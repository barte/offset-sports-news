import { afterEach, describe, expect, it, vi } from 'vitest';
import { createUrlReader } from './files';
import { USER_AGENT } from './http';

const BASE = 'https://x.test/data/';

afterEach(() => vi.unstubAllGlobals());

function replyWith(response: () => Response): void {
	vi.stubGlobal('fetch', () => Promise.resolve(response()));
}

describe('createUrlReader', () => {
	it('joins base and path with one slash', async () => {
		const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(() =>
			Promise.resolve(new Response('{"a":1}'))
		);
		vi.stubGlobal('fetch', fetchMock);
		await expect(createUrlReader(BASE)('/nhl/a.json')).resolves.toBe('{"a":1}');
		const [url, init] = fetchMock.mock.calls[0];
		expect(url).toBe('https://x.test/data/nhl/a.json');
		expect(new Headers(init?.headers).get('User-Agent')).toBe(USER_AGENT);
	});

	it('returns null on 404', async () => {
		replyWith(() => new Response('missing', { status: 404 }));
		await expect(createUrlReader(BASE)('nhl/a.json')).resolves.toBeNull();
	});

	it.each([500, 403])('throws on status %i', async (status) => {
		replyWith(() => new Response('no', { status }));
		await expect(createUrlReader(BASE)('nhl/a.json')).rejects.toThrow(`HTTP ${status}`);
	});

	it('throws when the request fails', async () => {
		const offline = new Error('offline');
		vi.stubGlobal('fetch', () => Promise.reject(offline));
		const error: unknown = await createUrlReader(BASE)('nhl/a.json').catch((e: unknown) => e);
		expect(error).toBeInstanceOf(Error);
		expect((error as Error).message).toContain('nhl/a.json');
		expect((error as Error).message).toContain('offline');
		expect((error as Error).cause).toBe(offline);
	});

	it('throws when the body cannot be read', async () => {
		replyWith(
			() =>
				new Response(
					new ReadableStream({
						start(controller) {
							controller.error(new Error('reset'));
						}
					})
				)
		);
		await expect(createUrlReader(BASE)('nhl/a.json')).rejects.toThrow(/reset/);
	});
});
