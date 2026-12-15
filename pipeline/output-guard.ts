import type { PipelineOutput } from './pipeline';

/**
 * False when nothing new was fetched this run: every news feed, the schedule and every standings
 * date failed. Then nothing is written, even if previous data could be republished, so the run
 * fails visibly and the live site keeps its last complete data.
 */
export function hasUsableOutput(output: PipelineOutput): boolean {
	const { feeds, schedule, standings } = output.fetched;
	return feeds > 0 || schedule || standings > 0;
}
