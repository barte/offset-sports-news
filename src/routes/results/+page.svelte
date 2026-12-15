<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import ResultsList from '../../lib/components/ResultsList.svelte';
	import OldCutoffNotice from '../../lib/components/OldCutoffNotice.svelte';
	import SetCutoffPrompt from '../../lib/components/SetCutoffPrompt.svelte';
	import {
		isOlderThanWindow,
		pickResultsDate,
		resultsDates,
		selectResults
	} from '../../lib/core/games';
	import { formatGameDate } from '../../lib/format';
	import { nhl } from '../../lib/leagues/nhl';
	import {
		loadResultsData,
		resultsDataFor,
		type LoadJson,
		type ResultsData
	} from '../../lib/leagues/page-data';
	import { dataUrl } from '../../lib/data/data-url';
	import { fetchJson } from '../../lib/data/fetch-json';
	import { getCutoffContext } from '../../lib/settings/cutoff-state.svelte';
	import { createLatestRequest } from '../../lib/latest-request';
	import { pageTitle } from '../../lib/page-title';

	const cutoffState = getCutoffContext();
	const requested = $derived(page.url.searchParams.get('date'));
	const tooOld = $derived(
		cutoffState.cutoff !== null && isOlderThanWindow(cutoffState.cutoff, cutoffState.today)
	);

	let loaded = $state<ResultsData | null>(null);
	const latest = createLatestRequest();
	const loadJson: LoadJson = (path) => fetchJson(dataUrl(path));

	$effect(() => {
		const cutoff = cutoffState.cutoff;
		const wanted = requested;
		if (cutoff === null || tooOld) return;
		const isCurrent = latest.begin();
		void loadResultsData(nhl.id, cutoff, wanted, loadJson, isCurrent).then((data) => {
			if (data !== null && isCurrent()) loaded = data;
		});
	});

	// Nothing selection-derived is shown until the data matches the current cutoff and query.
	const ready = $derived(resultsDataFor(loaded, cutoffState.cutoff, requested));
	const dates = $derived(
		ready === null || cutoffState.cutoff === null
			? []
			: resultsDates(ready.index, cutoffState.cutoff)
	);
	const chosen = $derived(pickResultsDate(requested, dates));
	const results = $derived(
		ready === null || ready.resultsFile === null || cutoffState.cutoff === null
			? null
			: selectResults(ready.resultsFile, cutoffState.cutoff)
	);
	const chosenPos = $derived(chosen === null ? -1 : dates.indexOf(chosen));
	const earlier = $derived(chosenPos > 0 ? dates[chosenPos - 1] : null);
	const later = $derived(
		chosenPos >= 0 && chosenPos < dates.length - 1 ? dates[chosenPos + 1] : null
	);
</script>

<svelte:head><title>{pageTitle('Results')}</title></svelte:head>

{#if cutoffState.cutoff !== null}
	<h1 class="visually-hidden">Results</h1>
{/if}

{#if cutoffState.cutoff === null}
	<SetCutoffPrompt />
{:else if tooOld}
	<OldCutoffNotice />
{:else if ready === null}
	<p>Loading results…</p>
{:else if ready.index === null}
	<p>Results aren't available right now.</p>
{:else if dates.length === 0}
	<p>No results up to your game day yet.</p>
{:else}
	{#if chosen !== null}
		<h2 class="card-head"><span>Results</span><span>{formatGameDate(chosen)}</span></h2>
	{/if}
	{#if results === null}
		<p>Results aren't available right now.</p>
	{:else}
		<ResultsList leagueId={nhl.id} games={results} />
	{/if}
	<nav class="days">
		{#if earlier !== null}<a href={resolve(`results/?date=${earlier}`)}>‹ Earlier day</a>{/if}
		{#if later !== null}<a href={resolve(`results/?date=${later}`)}>Later day ›</a>{/if}
	</nav>
{/if}

<style>
	.card-head {
		display: flex;
		justify-content: space-between;
		gap: var(--space-2);
		margin: var(--space-4) 0 var(--space-3);
	}
	.days {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-3);
		margin: var(--space-3) 0 var(--space-5);
	}
	.days a {
		padding: var(--space-2) var(--space-3);
		border: 1px solid var(--color-line);
		border-radius: var(--radius-card);
		background: var(--color-card);
		color: var(--color-accent-text);
		text-decoration: none;
		font-weight: 600;
	}
</style>
