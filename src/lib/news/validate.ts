import type { Article, NewsIndex } from './types';

const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringOrNull(value: unknown): value is string | null {
	return value === null || typeof value === 'string';
}

export function isDayKey(value: unknown): value is string {
	return typeof value === 'string' && DAY_KEY.test(value);
}

export function isArticle(value: unknown): value is Article {
	if (!isRecord(value)) return false;
	return (
		typeof value.id === 'string' &&
		typeof value.sourceId === 'string' &&
		typeof value.title === 'string' &&
		typeof value.link === 'string' &&
		typeof value.summary === 'string' &&
		isStringOrNull(value.contentHtml) &&
		typeof value.published === 'string' &&
		isStringOrNull(value.updated) &&
		typeof value.firstSeen === 'string'
	);
}

export function parseNewsIndex(value: unknown): NewsIndex | null {
	if (!isRecord(value)) return null;
	if (!Array.isArray(value.days) || typeof value.generatedAt !== 'string') return null;
	const days = (value.days as unknown[]).filter(isDayKey).sort();
	return { generatedAt: value.generatedAt, days };
}
