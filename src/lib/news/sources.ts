import type { NewsSource } from './types';

export const NHL_SOURCES: readonly NewsSource[] = [
	{
		id: 'dailyfaceoff',
		name: 'Daily Faceoff',
		url: 'https://www.dailyfaceoff.com/feed',
		lang: 'en',
		fullText: true,
		nhlRule: { kind: 'allExceptCategory', categories: ['PWHL'] }
	},
	{
		id: 'yahoo',
		name: 'Yahoo Sports',
		url: 'https://sports.yahoo.com/nhl/rss.xml',
		lang: 'en',
		fullText: true,
		nhlRule: { kind: 'linkPathContains', text: '/nhl/' }
	},
	{
		id: 'hockeysverige',
		name: 'Hockeysverige',
		url: 'https://www.hockeysverige.se/feed',
		lang: 'sv',
		fullText: true,
		nhlRule: { kind: 'categoryEquals', category: 'NHL' }
	},
	{
		id: 'sportsnet',
		name: 'Sportsnet',
		url: 'https://www.sportsnet.ca/hockey/nhl/feed/',
		lang: 'en',
		fullText: false,
		nhlRule: { kind: 'linkPathContains', text: '/nhl/article/' }
	},
	{
		id: 'cbs',
		name: 'CBS Sports',
		url: 'https://www.cbssports.com/rss/headlines/nhl/',
		lang: 'en',
		fullText: false,
		nhlRule: { kind: 'linkPathContains', text: '/nhl/' }
	}
];

/** The ids of every listed source; articles from any other source are never shown. */
export const NHL_SOURCE_IDS: readonly string[] = NHL_SOURCES.map((source) => source.id);
