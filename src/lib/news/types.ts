import type { GameDate } from '../core/game-date';
import type { GameDay } from '../core/cutoff';

export type NhlRule =
	| { kind: 'all' }
	| { kind: 'allExceptCategory'; categories: string[] }
	| { kind: 'categoryEquals'; category: string }
	| { kind: 'linkPathContains'; text: string };

export interface NewsSource {
	id: string;
	name: string;
	url: string;
	lang: 'en' | 'sv';
	fullText: boolean;
	nhlRule: NhlRule;
}

/** All time fields are ISO-8601 instants ending in `Z`. */
export interface Article {
	id: string;
	sourceId: string;
	title: string;
	link: string;
	summary: string;
	contentHtml: string | null;
	published: string;
	updated: string | null;
	firstSeen: string;
}

/** `days` are UTC dates (YYYY-MM-DD) in ascending order. */
export interface NewsIndex {
	generatedAt: string;
	days: string[];
}

export interface ScheduleFile {
	generatedAt: string;
	coverage: { from: GameDate; to: GameDate };
	gameDays: GameDay[];
}
