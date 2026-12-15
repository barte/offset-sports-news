import { randomBytes } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { errorMessage } from '../helpers';
import type { PipelineOutput } from '../pipeline';
import { USER_AGENT } from './http';

type Reader = (path: string) => Promise<string | null>;

/** Returns null only when the file does not exist; other errors throw. */
export function createFileReader(root: string): Reader {
	return async (path) => {
		try {
			return await readFile(join(root, path), 'utf8');
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
			throw new Error(`Cannot read previous file ${path}: ${errorMessage(error)}`, {
				cause: error
			});
		}
	};
}

/** Returns null only on HTTP 404; every other failure throws. */
export function createUrlReader(baseUrl: string): Reader {
	const base = baseUrl.replace(/\/+$/, '');
	return async (path) => {
		const url = `${base}/${path.replace(/^\/+/, '')}`;
		let response: Response;
		try {
			response = await fetch(url, {
				headers: { 'User-Agent': USER_AGENT },
				signal: AbortSignal.timeout(15_000)
			});
		} catch (error) {
			throw new Error(`Cannot read previous ${path} from ${url}: ${errorMessage(error)}`, {
				cause: error
			});
		}
		if (response.status === 404) return null;
		if (!response.ok) throw new Error(`Cannot read previous ${path}: HTTP ${response.status}`);
		try {
			return await response.text();
		} catch (error) {
			throw new Error(`Cannot read previous ${path} from ${url}: ${errorMessage(error)}`, {
				cause: error
			});
		}
	};
}

/** Writes into a temp dir under root, then swaps it in for root/nhl. */
export async function writeOutput(
	root: string,
	output: Pick<PipelineOutput, 'files'>
): Promise<void> {
	await mkdir(root, { recursive: true });
	const suffix = randomBytes(6).toString('hex');
	const tmp = join(root, `.tmp-nhl-${suffix}`);
	const old = join(root, `.old-nhl-${suffix}`);
	const target = join(root, 'nhl');
	try {
		for (const [path, text] of output.files) {
			const rel = path.replace(/^nhl\//, '');
			const full = join(tmp, rel);
			await mkdir(dirname(full), { recursive: true });
			await writeFile(full, text, 'utf8');
		}
		await mkdir(tmp, { recursive: true });
		let hadOld = true;
		try {
			await rename(target, old);
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
			hadOld = false;
		}
		try {
			await rename(tmp, target);
		} catch (error) {
			// Put the previous output back so the next run still finds its history.
			if (hadOld) await rename(old, target);
			throw error;
		}
		if (hadOld) await rm(old, { recursive: true, force: true });
	} finally {
		await rm(tmp, { recursive: true, force: true });
	}
}
