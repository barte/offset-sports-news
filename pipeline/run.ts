import { createFileReader, createUrlReader, writeOutput } from './adapters/files';
import { fetchText } from './adapters/http';
import { errorMessage } from './helpers';
import { runPipeline } from './pipeline';

function arg(name: string, fallback: string): string {
	const prefix = `--${name}=`;
	const found = process.argv.find((a) => a.startsWith(prefix));
	return found ? found.slice(prefix.length) : fallback;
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
	const hasNews = [...output.files.keys()].some((k) => k.startsWith('nhl/news/20'));
	const hasSchedule = output.files.has('nhl/schedule.json');
	if (!hasNews && !hasSchedule) {
		log('every source and the schedule failed, writing nothing');
		process.exitCode = 1;
		return;
	}
	await writeOutput(out, output);
	log(`wrote ${output.files.size} files to ${out}/nhl`);
}

main().catch((error: unknown) => {
	console.error(`pipeline failed: ${errorMessage(error)}`);
	process.exitCode = 1;
});
