import { XMLParser } from 'fast-xml-parser';
import { parseInstant } from '../../src/lib/core/instant';
import { parseFeedDate } from './feed-date';

export interface FeedItem {
	guid: string | null;
	title: string;
	link: string;
	description: string;
	contentHtml: string | null;
	published: string | null;
	updated: string | null;
	categories: string[];
}

const parser = new XMLParser({
	ignoreAttributes: true,
	parseTagValue: false,
	trimValues: true,
	isArray: (name) => name === 'item' || name === 'category'
});

function asRecord(value: unknown): Record<string, unknown> | null {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null;
}

/** A repeated element parses to an array; use the first non-empty string. */
function text(value: unknown): string {
	if (Array.isArray(value)) {
		for (const entry of value as unknown[]) {
			if (typeof entry === 'string' && entry.trim() !== '') return entry.trim();
		}
		return '';
	}
	return typeof value === 'string' ? value.trim() : '';
}

function textOrNull(value: unknown): string | null {
	const s = text(value);
	return s === '' ? null : s;
}

function updatedFrom(item: Record<string, unknown>): string | null {
	const modified = parseFeedDate(textOrNull(item.modifiedDate) ?? undefined);
	if (modified) return modified;
	const dc = textOrNull(item['dc:date']);
	if (dc === null) return null;
	const rfc = parseFeedDate(dc);
	if (rfc) return rfc;
	return parseInstant(dc)?.toISOString() ?? null;
}

function toItem(item: Record<string, unknown>): FeedItem {
	const rawCategories = Array.isArray(item.category) ? (item.category as unknown[]) : [];
	return {
		guid: textOrNull(item.guid),
		title: text(item.title),
		link: text(item.link),
		description: text(item.description),
		contentHtml: textOrNull(item['content:encoded']),
		published: parseFeedDate(textOrNull(item.pubDate) ?? undefined),
		updated: updatedFrom(item),
		categories: rawCategories.map(text).filter((c) => c !== '')
	};
}

/** Parses an RSS 2.0 feed into items. Never throws: malformed or non-RSS input yields []. */
export function parseFeed(xml: string): FeedItem[] {
	try {
		const doc: unknown = parser.parse(xml);
		const channel = asRecord(asRecord(asRecord(doc)?.rss)?.channel);
		const items: unknown = channel?.item;
		if (!Array.isArray(items)) return [];
		return items.flatMap((entry: unknown) => {
			const record = asRecord(entry);
			return record ? [toItem(record)] : [];
		});
	} catch {
		return [];
	}
}
