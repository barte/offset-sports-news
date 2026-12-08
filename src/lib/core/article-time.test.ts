import { describe, expect, it } from 'vitest';
import { effectiveTimestamp } from './article-time';

const t = (published: string | null, updated: string | null, firstSeen: string) => ({
	published,
	updated,
	firstSeen
});

describe('effectiveTimestamp', () => {
	it('takes the latest of published, updated and firstSeen', () =>
		expect(
			effectiveTimestamp(
				t('2026-12-02T20:00:00-05:00', '2026-12-02T21:00:00-05:00', '2026-12-03T00:30:00Z')
			)?.toISOString()
		).toBe('2026-12-03T02:00:00.000Z'));
	it('works without updated', () =>
		expect(
			effectiveTimestamp(
				t('2026-12-02T20:00:00-05:00', null, '2026-12-03T00:30:00Z')
			)?.toISOString()
		).toBe('2026-12-03T01:00:00.000Z'));
	it.each([
		['missing published', t(null, null, '2026-12-03T00:30:00Z')],
		['invalid published', t('yesterday', null, '2026-12-03T00:30:00Z')],
		['invalid updated', t('2026-12-02T20:00:00Z', 'soon', '2026-12-03T00:30:00Z')],
		['invalid firstSeen', t('2026-12-02T20:00:00Z', null, '')]
	])('returns null for %s', (_, times) => expect(effectiveTimestamp(times)).toBeNull());
	it('returns null for a zone-less published', () =>
		expect(effectiveTimestamp(t('2026-12-02T20:00:00', null, '2026-12-03T00:30:00Z'))).toBeNull());
});
