<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import ResultsList from '../../lib/components/ResultsList.svelte';
	import OldCutoffNotice from '../../lib/components/OldCutoffNotice.svelte';
	import SetCutoffPrompt from '../../lib/components/SetCutoffPrompt.svelte';
	import UpcomingList from '../../lib/components/UpcomingList.svelte';
	import type { GameDate } from '../../lib/core/game-date';
	import {
		isOlderThanWindow,
		pickResultsDate,
		resultsDates,
		selectResults,
		selectUpcoming,
		upcomingDates
	} from '../../lib/core/games';
	import { formatGameDate } from '../../lib/format';
	import type { DateIndex, GamesFile } from '../../lib/leagues/types';
	import { parseDateIndex, parseGamesFile } from '../../lib/leagues/validate';
	import { dataUrl } from '../../lib/news/data-url';
	import { fetchJson } from '../../lib/news/load';
	import { getCutoffContext } from '../../lib/settings/cutoff-state.svelte';

	interface Loaded {
		cutoff: GameDate;
		requested: string | null;
		index: DateIndex | null;
		resultsFile: GamesFile | null;
		upcomingFiles: GamesFile[];
		upcomingOk: boolean;
	}

	const cutoffState = getCutoffContext();
	const requested = $derived(page.url.searchParams.get('date'));
	const tooOld = $derived(
		cutoffState.cutoff !== null && isOlderThanWindow(cutoffState.cutoff, cutoffState.today)
	);

	let loaded = $state<Loaded | null>(null);
	let requestCounter = 0;

	$effect(() => {
		const cutoff = cutoffState.cutoff;
		if (cutoff === null || tooOld) return;
		const token = ++requestCounter;
		void load(token, cutoff, requested);
	});

	async function loadFile(date: GameDate): Promise<GamesFile | null> {
		return parseGamesFile(await fetchJson<unknown>(dataUrl(`nhl/games/${date}.json`)), date);
	}

	async function load(token: number, cutoff: GameDate, wanted: string | null): Promise<void> {
		const index = parseDateIndex(await fetchJson<unknown>(dataUrl('nhl/games/index.json')));
		if (token !== requestCounter) return;
		const chosenDate = pickResultsDate(wanted, resultsDates(index, cutoff));
		const [resultsFile, ...upcomingLoaded] = await Promise.all([
			chosenDate === null ? Promise.resolve(null) : loadFile(chosenDate),
			...upcomingDates(index, cutoff).map(loadFile)
		]);
		if (token !== requestCounter) return;
		loaded = {
			cutoff,
			requested: wanted,
			index,
			resultsFile,
			upcomingFiles: upcomingLoaded.filter((file): file is GamesFile => file !== null),
			upcomingOk: upcomingLoaded.every((file) => file !== null)
		};
	}

	// Nothing selection-derived is shown until the data matches the current cutoff and query.
	const ready = $derived(
		loaded !== null && loaded.cutoff === cutoffState.cutoff && loaded.requested === requested
			? loaded
			: null
	);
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
	const upcoming = $derived(
		ready === null || cutoffState.cutoff === null
			? []
			: selectUpcoming(ready.upcomingFiles, cutoffState.cutoff)
	);
	const chosenPos = $derived(chosen === null ? -1 : dates.indexOf(chosen));
	const earlier = $derived(chosenPos > 0 ? dates[chosenPos - 1] : null);
	const later = $derived(
		chosenPos >= 0 && chosenPos < dates.length - 1 ? dates[chosenPos + 1] : null
	);
</script>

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
	<div class="card-head"><span>Upcoming</span></div>
	{#if ready.upcomingOk}
		<UpcomingList days={upcoming} />
	{:else}
		<p>Upcoming games aren't available right now.</p>
	{/if}
{:else}
	{#if chosen !== null}
		<div class="card-head"><span>Results</span><span>{formatGameDate(chosen)}</span></div>
	{/if}
	{#if results === null}
		<p>Results aren't available right now.</p>
	{:else}
		<ResultsList games={results} />
	{/if}
	<nav class="days">
		{#if earlier !== null}<a href={resolve(`results/?date=${earlier}`)}>‹ Earlier day</a>{/if}
		{#if later !== null}<a href={resolve(`results/?date=${later}`)}>Later day ›</a>{/if}
	</nav>
	<div class="card-head"><span>Upcoming</span></div>
	{#if ready.upcomingOk}
		<UpcomingList days={upcoming} />
	{:else}
		<p>Upcoming games aren't available right now.</p>
	{/if}
{/if}

<style>
	.card-head {
		display: flex;
		justify-content: space-between;
		gap: var(--space-2);
		margin: var(--space-4) 0 var(--space-3);
		padding-bottom: var(--space-1);
		border-bottom: 2px solid var(--color-accent);
		font-family: var(--font-display);
		font-weight: 700;
		font-size: 1.125rem;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		color: var(--color-heading);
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
