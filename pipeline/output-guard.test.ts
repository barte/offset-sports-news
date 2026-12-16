import { describe, expect, it } from 'vitest';
import { hasUsableOutput, outputDecision } from './output-guard';
import type { FetchCounts, PipelineOutput } from './pipeline';

const NOTHING: FetchCounts = { feeds: 0, schedule: false, standings: 0, trades: false };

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

	it('is true when only trades were fetched', () => {
		expect(hasUsableOutput(output({ trades: true }))).toBe(true);
	});

	it('is false when nothing was fetched, even with news and schedule files', () => {
		const keys = ['nhl/news/2026-12-14.json', 'nhl/news/index.json', 'nhl/schedule.json'];
		expect(hasUsableOutput(output({}, keys))).toBe(false);
	});
});

describe('outputDecision', () => {
	it('writes when something new was fetched', () => {
		expect(outputDecision(output({ feeds: 1 }), false)).toBe('write');
		expect(outputDecision(output({ feeds: 1 }), true)).toBe('write');
	});

	it('stops a run that fetched nothing new', () => {
		expect(outputDecision(output({}, ['nhl/news/2026-12-14.json']), false)).toBe('stop');
	});

	it('republishes the previous data when always-publish is set and nothing new was fetched', () => {
		expect(outputDecision(output({}, ['nhl/news/2026-12-14.json']), true)).toBe('republish');
	});
});
