<script lang="ts">
	import CutoffGate from '../../lib/components/CutoffGate.svelte';
	import TradeList from '../../lib/components/TradeList.svelte';
	import { dataUrl } from '../../lib/data/data-url';
	import { fetchJson } from '../../lib/data/fetch-json';
	import { createLatestRequest } from '../../lib/latest-request';
	import { nhl } from '../../lib/leagues/nhl';
	import { NHL_TEAMS } from '../../lib/leagues/nhl-teams';
	import { NHL_TRADE_SEASON } from '../../lib/leagues/nhl-trades';
	import { pageTitle } from '../../lib/page-title';
	import { getCutoffContext } from '../../lib/settings/cutoff-state.svelte';
	import { selectVisibleTrades } from '../../lib/trades/select';
	import type { TradesFile } from '../../lib/trades/types';
	import { parseTradesFile } from '../../lib/trades/validate';
	import { tradeWindowStatus, tradeWindowText } from '../../lib/trades/window';

	const cutoffState = getCutoffContext();

	// undefined = still loading, null = missing or invalid file.
	let file = $state<TradesFile | null | undefined>(undefined);
	const latest = createLatestRequest();

	$effect(() => {
		if (cutoffState.cutoff === null || cutoffState.tooOld) return;
		const isCurrent = latest.begin();
		void fetchJson(dataUrl(`${nhl.id}/trades.json`)).then((value) => {
			if (isCurrent()) file = parseTradesFile(value);
		});
	});

	const status = $derived(
		cutoffState.cutoff === null ? null : tradeWindowStatus(cutoffState.cutoff, NHL_TRADE_SEASON)
	);
	// Trades wait for the schedule, so the cutoff instant isn't the fallback when a schedule exists.
	const visible = $derived(
		file === undefined || file === null || !cutoffState.scheduleDone || cutoffState.result === null
			? null
			: selectVisibleTrades(file.trades, cutoffState.result.instant, nhl.timeZone)
	);
</script>

<svelte:head><title>{pageTitle('Trades')}</title></svelte:head>

<CutoffGate heading="Trades">
	{#if status !== null}
		<p class="status">{tradeWindowText(status)}</p>
	{/if}
	{#if file === undefined || !cutoffState.scheduleDone}
		<p>Loading trades…</p>
	{:else if file === null || visible === null}
		<p>Trades aren't available right now.</p>
	{:else if visible.length === 0}
		<p>No trades up to your game day yet.</p>
	{:else}
		<TradeList leagueId={nhl.id} trades={visible} teams={NHL_TEAMS} />
	{/if}
</CutoffGate>

<style>
	.status {
		margin: var(--space-3) 0 var(--space-4);
		padding-bottom: var(--space-3);
		border-bottom: 1px solid var(--color-line);
		font-weight: 600;
	}
</style>
