import type { PipelineOutput } from './pipeline';

/** False when every news source and the schedule failed: then nothing is written. */
export function hasUsableOutput(output: PipelineOutput): boolean {
	const hasNews = [...output.files.keys()].some((key) => key.startsWith('nhl/news/20'));
	return hasNews || output.files.has('nhl/schedule.json');
}
