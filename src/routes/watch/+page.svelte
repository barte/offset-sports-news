<script lang="ts">
	import GamesToWatch from '../../lib/components/GamesToWatch.svelte';
	import OldCutoffNotice from '../../lib/components/OldCutoffNotice.svelte';
	import SetCutoffPrompt from '../../lib/components/SetCutoffPrompt.svelte';
	import UpcomingList from '../../lib/components/UpcomingList.svelte';
	import { isOlderThanWindow, pickNextDay, selectUpcoming } from '../../lib/core/games';
	import { getWatchSettings } from '../../lib/core/settings';
	import { nhl } from '../../lib/leagues/nhl';
	import { gamesToWatch } from '../../lib/leagues/nhl-race';
	import {
		loadWatchData,
		watchDataFor,
		type LoadJson,
		type WatchData
	} from '../../lib/leagues/page-data';
	import { dataUrl } from '../../lib/data/data-url';
	import { fetchJson } from '../../lib/data/fetch-json';
	import { getCutoffContext } from '../../lib/settings/cutoff-state.svelte';
	import { getSettingsContext } from '../../lib/settings/settings-state.svelte';
	import { createLatestRequest } from '../../lib/latest-request';
	import { pageTitle } from '../../lib/page-title';

	const settings = getSettingsContext();
	const cutoffState = getCutoffContext();
	const tooOld = $derived(
		cutoffState.cutoff !== null && isOlderThanWindow(cutoffState.cutoff, cutoffState.today)
	);
	// Only once the schedule is known: before that the fallback cutoff has no next game day.
	const nextGameDate = $derived(
		cutoffState.scheduleDone ? (cutoffState.result?.nextGameDate ?? null) : null
	);

	let loaded = $state<WatchData | null>(null);
	const latest = createLatestRequest();
	const loadJson: LoadJson = (path) => fetchJson(dataUrl(path));

	$effect(() => {
		const cutoff = cutoffState.cutoff;
		const next = nextGameDate;
		if (cutoff === null || tooOld || !cutoffState.scheduleDone) return;
		const isCurrent = latest.begin();
		void loadWatchData(nhl.id, cutoff, next, loadJson, isCurrent).then((data) => {
			if (data !== null && isCurrent()) loaded = data;
		});
	});

	// Nothing is shown until the data was loaded for the current cutoff and next game day.
	const ready = $derived(
		watchDataFor(loaded, cutoffState.cutoff, nextGameDate, cutoffState.scheduleDone)
	);
	// Derived from the current settings, so changes (also from another tab) apply at once.
	const picks = $derived(
		ready === null
			? null
			: gamesToWatch({
					day: pickNextDay(ready.nextFile, ready.nextGameDate, cutoffState.today),
					standings: ready.standings,
					...getWatchSettings(settings.current, nhl.id),
					seasonGames: nhl.regularSeasonGames
				})
	);
	const followed = $derived(getWatchSettings(settings.current, nhl.id).followedTeams);
	const upcoming = $derived(
		ready === null ? [] : selectUpcoming(ready.upcomingFiles, ready.cutoff)
	);
</script>

<svelte:head><title>{pageTitle('Watch')}</title></svelte:head>

{#if cutoffState.cutoff !== null}
	<h1 class="visually-hidden">Watch</h1>
{/if}

{#if cutoffState.cutoff === null}
	<SetCutoffPrompt />
{:else if tooOld}
	<OldCutoffNotice />
{:else if ready === null || picks === null}
	<p>Loading games…</p>
{:else}
	<GamesToWatch leagueId={nhl.id} day={ready.nextGameDate} result={picks} {followed} />
	<h2 class="card-head"><span>Upcoming</span></h2>
	{#if ready.upcomingOk}
		<UpcomingList leagueId={nhl.id} days={upcoming} />
	{:else}
		<p>Upcoming games aren't available right now.</p>
	{/if}
{/if}

<style>
	.card-head {
		display: flex;
		justify-content: space-between;
		gap: var(--space-2);
		margin: var(--space-5) 0 var(--space-3);
	}
</style>
