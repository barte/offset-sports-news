import type { PipelineOutput } from './pipeline';

/**
 * False when nothing new was fetched this run: every news feed, the schedule, every standings
 * date and the trade list failed. Then nothing is written, even if previous data could be republished, so the run
 * fails visibly and the live site keeps its last complete data.
 */
export function hasUsableOutput(output: PipelineOutput): boolean {
	const { feeds, schedule, standings, trades } = output.fetched;
	return feeds > 0 || schedule || standings > 0 || trades;
}

export type OutputDecision = 'write' | 'republish' | 'stop';

/**
 * What a run does with its output. Without anything new it stops, unless alwaysPublish is set
 * (pushes to main and manual runs): then it republishes the previous data, so a hotfix still
 * deploys during an upstream outage.
 */
export function outputDecision(output: PipelineOutput, alwaysPublish: boolean): OutputDecision {
	if (hasUsableOutput(output)) return 'write';
	return alwaysPublish ? 'republish' : 'stop';
}
