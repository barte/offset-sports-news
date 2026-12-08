import type { NhlRule } from '../../src/lib/news/types';
import type { FeedItem } from './parse-feed';

function linkPath(link: string): string | null {
	try {
		return new URL(link).pathname;
	} catch {
		return null;
	}
}

export function isNhlItem(item: FeedItem, rule: NhlRule): boolean {
	switch (rule.kind) {
		case 'all':
			return true;
		case 'allExceptCategory':
			return !item.categories.some((c) => rule.categories.includes(c));
		case 'categoryEquals':
			return item.categories.includes(rule.category);
		case 'linkPathContains': {
			const path = linkPath(item.link);
			return path !== null && path.includes(rule.text);
		}
	}
}
