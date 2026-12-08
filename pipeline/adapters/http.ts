export const USER_AGENT = 'offset-sports-news (+https://github.com/barte/offset-sports-news)';

export async function fetchText(url: string): Promise<string> {
	const response = await fetch(url, {
		headers: { 'User-Agent': USER_AGENT },
		signal: AbortSignal.timeout(15_000)
	});
	if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
	return response.text();
}
