/** Fetches and parses JSON. Returns null on a network error, non-2xx status or invalid JSON. */
export async function fetchJson<T>(url: string): Promise<T | null> {
	try {
		const response = await fetch(url);
		if (!response.ok) return null;
		return (await response.json()) as T;
	} catch {
		return null;
	}
}
