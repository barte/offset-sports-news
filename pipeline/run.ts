import { createFileReader, createUrlReader, writeOutput } from './adapters/files';
import { fetchText } from './adapters/http';
import { errorMessage } from './helpers';
import { outputDecision } from './output-guard';
import { runPipeline } from './pipeline';

function arg(name: string, fallback: string): string {
	const prefix = `--${name}=`;
	const found = process.argv.find((a) => a.startsWith(prefix));
	return found ? found.slice(prefix.length) : fallback;
}

function flag(name: string): boolean {
	return process.argv.includes(`--${name}`);
}

async function main(): Promise<void> {
	const previous = arg('previous', 'static/data');
	const out = arg('out', 'static/data');
	const log = (message: string): void => console.log(message);
	const output = await runPipeline({
		fetchText,
		readPrevious: previous.startsWith('https://')
			? createUrlReader(previous)
			: createFileReader(previous),
		now: () => new Date(),
		log
	});
	const decision = outputDecision(output, flag('always-publish'));
	if (decision === 'stop') {
		log(
			'nothing new was fetched (every feed, the schedule, standings and trades failed), writing nothing'
		);
		process.exitCode = 1;
		return;
	}
	if (decision === 'republish') {
		log('nothing new was fetched; --always-publish is set, so republishing the previous data');
	}
	await writeOutput(out, output);
	log(`wrote ${output.files.size} files to ${out}/nhl`);
}

main().catch((error: unknown) => {
	console.error(`pipeline failed: ${errorMessage(error)}`);
	process.exitCode = 1;
});
