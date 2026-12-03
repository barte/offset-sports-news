import { createHash } from 'node:crypto';
import type { Article, NewsSource } from '../../src/lib/news/types';
import { isNhlItem } from './classify';
import type { FeedItem } from './parse-feed';
import { sanitizeArticleHtml, toPlainText, toSummary } from './sanitize';

const MIN_CONTENT_CHARS = 200;

function isHttps(link: string): boolean {
	try {
		return new URL(link).protocol === 'https:';
	} catch {
		return false;
	}
}

export function toArticle(item: FeedItem, source: NewsSource, nowIso: string): Article | null {
	if (item.published === null) return null;
	const link = item.link.trim();
	if (!isHttps(link)) return null;
	if (!isNhlItem(item, source.nhlRule)) return null;
	const title = toPlainText(item.title);
	if (title === '') return null;

	let contentHtml: string | null = null;
	if (source.fullText && item.contentHtml) {
		const sanitized = sanitizeArticleHtml(item.contentHtml);
		if (toPlainText(sanitized).length >= MIN_CONTENT_CHARS) contentHtml = sanitized;
	}

	const id = createHash('sha1')
		.update(`${source.id}\n${item.guid ?? link}`)
		.digest('hex')
		.slice(0, 16);

	return {
		id,
		sourceId: source.id,
		title,
		link,
		summary: toSummary(item.description || item.contentHtml || ''),
		contentHtml,
		published: item.published,
		updated: item.updated,
		firstSeen: nowIso
	};
}
