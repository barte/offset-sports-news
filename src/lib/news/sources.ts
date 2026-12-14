import type { NewsSource } from './types';

export const NHL_SOURCES: readonly NewsSource[] = [
	{
		id: 'dailyfaceoff',
		name: 'Daily Faceoff',
		color: { light: '#b45309', dark: '#f5a524' },
		url: 'https://www.dailyfaceoff.com/feed',
		fullText: true,
		nhlRule: { kind: 'allExceptCategory', categories: ['PWHL'] }
	},
	{
		id: 'yahoo',
		name: 'Yahoo Sports',
		color: { light: '#6d28d9', dark: '#b69cff' },
		url: 'https://sports.yahoo.com/nhl/rss.xml',
		fullText: true,
		nhlRule: { kind: 'linkPathContains', text: '/nhl/' }
	},
	{
		id: 'thehockeynews',
		name: 'The Hockey News',
		color: { light: '#0f766e', dark: '#2dd4bf' },
		url: 'https://thehockeynews.com/.rss/full/',
		fullText: true,
		nhlRule: { kind: 'all' }
	},
	{
		id: 'sportsnet',
		name: 'Sportsnet',
		color: { light: '#1d4ed8', dark: '#60a5fa' },
		url: 'https://www.sportsnet.ca/hockey/nhl/feed/',
		fullText: false,
		nhlRule: { kind: 'linkPathContains', text: '/nhl/article/' }
	},
	{
		id: 'cbs',
		name: 'CBS Sports',
		color: { light: '#15803d', dark: '#4ade80' },
		url: 'https://www.cbssports.com/rss/headlines/nhl/',
		fullText: false,
		nhlRule: { kind: 'linkPathContains', text: '/nhl/' }
	}
];

/** The ids of every listed source; articles from any other source are never shown. */
export const NHL_SOURCE_IDS: readonly string[] = NHL_SOURCES.map((source) => source.id);

/** The listed source with this id, or `null` if it isn't listed. */
export function findSource(id: string): NewsSource | null {
	return NHL_SOURCES.find((source) => source.id === id) ?? null;
}

/** A listed source's name, or the id itself for an unlisted source. */
export function sourceName(id: string): string {
	return findSource(id)?.name ?? id;
}

/** Inline custom properties carrying a source's light and dark colors. */
export function sourceStyle(source: NewsSource): string {
	return `--source-light: ${source.color.light}; --source-dark: ${source.color.dark}`;
}
