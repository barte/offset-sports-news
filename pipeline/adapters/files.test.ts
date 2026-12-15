import type * as Fs from 'node:fs/promises';
import { mkdir, mkdtemp, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFileReader, writeOutput } from './files';

// rename passes through to the real one unless a test makes one call fail.
vi.mock('node:fs/promises', async (importOriginal) => {
	const actual = await importOriginal<typeof Fs>();
	return { ...actual, rename: vi.fn(actual.rename) };
});

let root: string;

beforeEach(async () => {
	root = await mkdtemp(join(tmpdir(), 'osn-files-'));
});

afterEach(async () => {
	await rm(root, { recursive: true, force: true });
});

function output(entries: [string, string][]): { files: Map<string, string> } {
	return { files: new Map(entries) };
}

describe('createFileReader', () => {
	it('reads a file relative to the root', async () => {
		await mkdir(join(root, 'nhl'));
		await writeFile(join(root, 'nhl/a.json'), '{"a":1}');
		await expect(createFileReader(root)('nhl/a.json')).resolves.toBe('{"a":1}');
	});

	it('returns null for a missing file', async () => {
		await expect(createFileReader(root)('nhl/missing.json')).resolves.toBeNull();
	});

	it('throws for other read errors', async () => {
		await mkdir(join(root, 'nhl/dir.json'), { recursive: true });
		await expect(createFileReader(root)('nhl/dir.json')).rejects.toThrow(/nhl\/dir\.json/);
	});
});

describe('writeOutput', () => {
	it('writes files under root/nhl with nested folders', async () => {
		await writeOutput(
			root,
			output([
				['nhl/schedule.json', 'S'],
				['nhl/games/2026-12-10.json', 'G']
			])
		);
		expect(await readFile(join(root, 'nhl/schedule.json'), 'utf8')).toBe('S');
		expect(await readFile(join(root, 'nhl/games/2026-12-10.json'), 'utf8')).toBe('G');
	});

	it('replaces the previous output completely', async () => {
		await mkdir(join(root, 'nhl'));
		await writeFile(join(root, 'nhl/stale.json'), 'old');
		await writeOutput(root, output([['nhl/schedule.json', 'S']]));
		expect(await readdir(join(root, 'nhl'))).toEqual(['schedule.json']);
	});

	it('works when there is no previous output', async () => {
		const fresh = join(root, 'new-root');
		await writeOutput(fresh, output([['nhl/schedule.json', 'S']]));
		expect(await readFile(join(fresh, 'nhl/schedule.json'), 'utf8')).toBe('S');
	});

	it('leaves no temp folders behind', async () => {
		await mkdir(join(root, 'nhl'));
		await writeOutput(root, output([['nhl/schedule.json', 'S']]));
		expect(await readdir(root)).toEqual(['nhl']);
	});

	it('keeps the old output when a write fails', async () => {
		await mkdir(join(root, 'nhl'));
		await writeFile(join(root, 'nhl/keep.json'), 'kept');
		// The second file needs a.json to be a folder, so the write fails part way.
		const failing = output([
			['nhl/a.json', 'x'],
			['nhl/a.json/b.json', 'y']
		]);
		await expect(writeOutput(root, failing)).rejects.toThrow();
		expect(await readFile(join(root, 'nhl/keep.json'), 'utf8')).toBe('kept');
		expect(await readdir(root)).toEqual(['nhl']);
	});

	it('restores the old output when swapping in the new one fails', async () => {
		await mkdir(join(root, 'nhl'));
		await writeFile(join(root, 'nhl/keep.json'), 'kept');
		const actual = await vi.importActual<typeof Fs>('node:fs/promises');
		vi.mocked(rename)
			.mockImplementationOnce(actual.rename)
			.mockImplementationOnce(() => Promise.reject(new Error('swap failed')));
		await expect(writeOutput(root, output([['nhl/schedule.json', 'S']]))).rejects.toThrow(
			'swap failed'
		);
		expect(await readFile(join(root, 'nhl/keep.json'), 'utf8')).toBe('kept');
		expect(await readdir(root)).toEqual(['nhl']);
	});
});
