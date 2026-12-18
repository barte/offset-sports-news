import { parseTradesFile } from '../src/lib/trades/validate';
import type { TradesFile } from '../src/lib/trades/types';
import type { LeagueAdapter } from './adapters/league';
import { tryParse } from './helpers';
import type { PipelineDeps } from './pipeline';
import { mergeTrades } from './transform/trades-merge';

/** Read errors propagate on purpose: never deploy without history. */
async function readPreviousTrades(
	path: string,
	deps: Pick<PipelineDeps, 'readPrevious' | 'log'>
): Promise<TradesFile | null> {
	const text = await deps.readPrevious(path);
	if (text === null) {
		deps.log('trades: no previous file');
		return null;
	}
	const file = parseTradesFile(tryParse(text));
	if (file === null) deps.log('trades: previous file is invalid, treating as missing');
	return file;
}

/**
 * The league's trades file. With a fresh list, the previous file's trades keep their first
 * version. Without one, the previous file is republished, or nothing is written (text null) when
 * there is no valid previous file, so a failure never wipes or garbles the list.
 */
export async function buildTradesFile(
	adapter: LeagueAdapter,
	deps: Pick<PipelineDeps, 'readPrevious' | 'log'>,
	now: Date
): Promise<{ text: string | null; fetched: boolean }> {
	const path = `${adapter.league.id}/trades.json`;
	const previous = await readPreviousTrades(path, deps);
	const incoming = await adapter.fetchTrades();
	if (incoming === null) {
		if (previous === null) deps.log('trades: nothing fetched and no previous file, writing none');
		else deps.log('trades: nothing fetched, keeping the previous file');
		return { text: previous === null ? null : JSON.stringify(previous), fetched: false };
	}
	const nowIso = now.toISOString();
	const { trades, removed } = mergeTrades(previous?.trades ?? [], incoming, nowIso);
	if (removed.length > 0) {
		const ids = removed.map((trade) => trade.id).join(', ');
		deps.log(`trades: removed ${removed.length} no longer on the page: ${ids}`);
	}
	const file: TradesFile = { generatedAt: nowIso, trades };
	deps.log(`trades: ${file.trades.length} trades`);
	return { text: JSON.stringify(file), fetched: true };
}
