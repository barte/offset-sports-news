import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchText, USER_AGENT } from './http';

afterEach(() => vi.unstubAllGlobals());

describe('fetchText', () => {
	it('returns the body on 2xx and sends the User-Agent and a timeout signal', async () => {
		const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(() =>
			Promise.resolve(new Response('hello'))
		);
		vi.stubGlobal('fetch', fetchMock);
		await expect(fetchText('https://x.test/a')).resolves.toBe('hello');
		expect(fetchMock).toHaveBeenCalledTimes(1);
		const [url, init] = fetchMock.mock.calls[0];
		expect(url).toBe('https://x.test/a');
		expect(new Headers(init?.headers).get('User-Agent')).toBe(USER_AGENT);
		expect(init?.signal).toBeInstanceOf(AbortSignal);
	});

	it('throws with the status and URL on a non-2xx reply', async () => {
		vi.stubGlobal('fetch', () => Promise.resolve(new Response('down', { status: 503 })));
		await expect(fetchText('https://x.test/a')).rejects.toThrow(
			/HTTP 503 for https:\/\/x\.test\/a/
		);
	});
});
