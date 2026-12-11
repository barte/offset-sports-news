import type { NewsSource } from './types';

export const NHL_SOURCES: readonly NewsSource[] = [
	{
		id: 'dailyfaceoff',
		name: 'Daily Faceoff',
		url: 'https://www.dailyfaceoff.com/feed',
		fullText: true,
		nhlRule: { kind: 'allExceptCategory', categories: ['PWHL'] }
	},
	{
		id: 'yahoo',
		name: 'Yahoo Sports',
		url: 'https://sports.yahoo.com/nhl/rss.xml',
		fullText: true,
		nhlRule: { kind: 'linkPathContains', text: '/nhl/' }
	},
	{
		id: 'thehockeynews',
		name: 'The Hockey News',
		url: 'https://thehockeynews.com/.rss/full/',
		fullText: true,
		nhlRule: { kind: 'all' }
	},
	{
		id: 'sportsnet',
		name: 'Sportsnet',
		url: 'https://www.sportsnet.ca/hockey/nhl/feed/',
		fullText: false,
		nhlRule: { kind: 'linkPathContains', text: '/nhl/article/' }
	},
	{
		id: 'cbs',
		name: 'CBS Sports',
		url: 'https://www.cbssports.com/rss/headlines/nhl/',
		fullText: false,
		nhlRule: { kind: 'linkPathContains', text: '/nhl/' }
	}
];

/** The ids of every listed source; articles from any other source are never shown. */
export const NHL_SOURCE_IDS: readonly string[] = NHL_SOURCES.map((source) => source.id);
