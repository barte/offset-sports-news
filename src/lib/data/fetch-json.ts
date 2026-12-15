/** Fetches and parses JSON. Returns null on a network error, non-2xx status or invalid JSON; callers validate the rest. */
export async function fetchJson(url: string): Promise<unknown> {
	try {
		const response = await fetch(url);
		if (!response.ok) return null;
		return (await response.json()) as unknown;
	} catch {
		return null;
	}
}
