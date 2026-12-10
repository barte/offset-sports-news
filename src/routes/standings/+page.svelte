<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import OldCutoffNotice from '../../lib/components/OldCutoffNotice.svelte';
	import SetCutoffPrompt from '../../lib/components/SetCutoffPrompt.svelte';
	import StandingsTable from '../../lib/components/StandingsTable.svelte';
	import type { GameDate } from '../../lib/core/game-date';
	import { isOlderThanWindow } from '../../lib/core/games';
	import { formatGameDate } from '../../lib/format';
	import type { StandingsSnapshot } from '../../lib/leagues/types';
	import { wildCardView } from '../../lib/leagues/nhl-wild-card';
	import { parseStandingsSnapshot } from '../../lib/leagues/validate';
	import { dataUrl } from '../../lib/news/data-url';
	import { fetchJson } from '../../lib/news/load';
	import { getCutoffContext } from '../../lib/settings/cutoff-state.svelte';

	interface Loaded {
		cutoff: GameDate;
		snapshot: StandingsSnapshot | null;
	}

	const cutoffState = getCutoffContext();
	const conference = $derived(page.url.searchParams.get('conference') === 'W' ? 'W' : 'E');
	const tooOld = $derived(
		cutoffState.cutoff !== null && isOlderThanWindow(cutoffState.cutoff, cutoffState.today)
	);

	let loaded = $state<Loaded | null>(null);
	let requestCounter = 0;

	$effect(() => {
		const cutoff = cutoffState.cutoff;
		if (cutoff === null || tooOld) return;
		const token = ++requestCounter;
		void load(token, cutoff);
	});

	async function load(token: number, cutoff: GameDate): Promise<void> {
		const snapshot = parseStandingsSnapshot(
			await fetchJson<unknown>(dataUrl(`nhl/standings/${cutoff}.json`)),
			cutoff
		);
		if (token !== requestCounter) return;
		loaded = { cutoff, snapshot };
	}

	// Nothing is shown until the snapshot was loaded for the current cutoff.
	const ready = $derived(loaded !== null && loaded.cutoff === cutoffState.cutoff ? loaded : null);
	const view = $derived(
		ready === null || ready.snapshot === null ? null : wildCardView(ready.snapshot, conference)
	);
</script>

{#if cutoffState.cutoff === null}
	<SetCutoffPrompt />
{:else if tooOld}
	<OldCutoffNotice />
{:else if ready === null}
	<p>Loading standings…</p>
{:else if view === null}
	<p>Standings for {formatGameDate(cutoffState.cutoff)} aren't available.</p>
{:else}
	<h2>Standings · after {formatGameDate(cutoffState.cutoff)}</h2>
	<nav class="conf">
		<a
			href={resolve('standings/?conference=E')}
			aria-current={conference === 'E' ? 'page' : undefined}
		>
			East
		</a>
		<a
			href={resolve('standings/?conference=W')}
			aria-current={conference === 'W' ? 'page' : undefined}
		>
			West
		</a>
	</nav>
	<StandingsTable {view} />
{/if}

<style>
	.conf {
		display: flex;
		gap: 1rem;
		margin: 0.5rem 0 1rem;
	}
	.conf a[aria-current='page'] {
		font-weight: 700;
		text-decoration: none;
	}
</style>
