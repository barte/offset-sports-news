import { describe, expect, it } from 'vitest';
import { hasUsableOutput } from './output-guard';
import type { PipelineOutput } from './pipeline';

function files(keys: string[]): PipelineOutput {
	return { files: new Map(keys.map((key) => [key, '{}'])) };
}

describe('hasUsableOutput', () => {
	it('is true with a news day file only', () => {
		expect(hasUsableOutput(files(['nhl/news/2026-12-14.json']))).toBe(true);
	});

	it('is true with the schedule only', () => {
		expect(hasUsableOutput(files(['nhl/schedule.json']))).toBe(true);
	});

	it('is false with neither', () => {
		const keys = [
			'nhl/news/index.json',
			'nhl/games/index.json',
			'nhl/standings/2026-12-14.json',
			'nhl/logos/index.json'
		];
		expect(hasUsableOutput(files(keys))).toBe(false);
	});

	it('is false for empty output', () => {
		expect(hasUsableOutput(files([]))).toBe(false);
	});
});
