import { describe, expect, it } from 'vitest';
import { hasUsableOutput } from './output-guard';
import type { FetchCounts, PipelineOutput } from './pipeline';

const NOTHING: FetchCounts = { feeds: 0, schedule: false, standings: 0 };

function output(fetched: Partial<FetchCounts>, keys: string[] = []): PipelineOutput {
	return {
		files: new Map(keys.map((key) => [key, '{}'])),
		fetched: { ...NOTHING, ...fetched }
	};
}

describe('hasUsableOutput', () => {
	it('is true when one feed was fetched', () => {
		expect(hasUsableOutput(output({ feeds: 1 }))).toBe(true);
	});

	it('is true when only the schedule was fetched', () => {
		expect(hasUsableOutput(output({ schedule: true }))).toBe(true);
	});

	it('is true when only one standings date was fetched', () => {
		expect(hasUsableOutput(output({ standings: 1 }))).toBe(true);
	});

	it('is false when nothing was fetched, even with news and schedule files', () => {
		const keys = ['nhl/news/2026-12-14.json', 'nhl/news/index.json', 'nhl/schedule.json'];
		expect(hasUsableOutput(output({}, keys))).toBe(false);
	});
});
