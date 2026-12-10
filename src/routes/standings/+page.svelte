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
	import {
		STANDINGS_VIEWS,
		parseStandingsQuery,
		standingsQueryString
	} from '../../lib/leagues/standings-query';
	import { standingsSections } from '../../lib/leagues/standings-views';
	import { parseStandingsSnapshot } from '../../lib/leagues/validate';
	import { dataUrl } from '../../lib/news/data-url';
	import { fetchJson } from '../../lib/news/load';
	import { getCutoffContext } from '../../lib/settings/cutoff-state.svelte';

	interface Loaded {
		cutoff: GameDate;
		snapshot: StandingsSnapshot | null;
	}

	const cutoffState = getCutoffContext();
	const query = $derived(parseStandingsQuery(page.url.searchParams));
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
	// Switching views reuses the loaded snapshot: it is keyed by cutoff only.
	const sections = $derived(
		ready === null || ready.snapshot === null
			? null
			: standingsSections(ready.snapshot, query.view, query.conference)
	);
</script>

{#snippet switches()}
	<nav class="views" aria-label="Standings view">
		{#each STANDINGS_VIEWS as { kind, label } (kind)}
			<a
				href={resolve(
					`standings/?${standingsQueryString({ view: kind, conference: query.conference })}`
				)}
				aria-current={query.view === kind ? 'page' : undefined}
			>
				{label}
			</a>
		{/each}
	</nav>
	{#if query.view !== 'league'}
		<nav class="views" aria-label="Conference">
			{#each [{ conference: 'E', label: 'East' }, { conference: 'W', label: 'West' }] as const as { conference, label } (conference)}
				<a
					href={resolve(`standings/?${standingsQueryString({ view: query.view, conference })}`)}
					aria-current={query.conference === conference ? 'page' : undefined}
				>
					{label}
				</a>
			{/each}
		</nav>
	{/if}
{/snippet}

{#if cutoffState.cutoff === null}
	<SetCutoffPrompt />
{:else if tooOld}
	<OldCutoffNotice />
{:else if ready === null}
	<p>Loading standings…</p>
{:else if sections === null}
	{#if ready.snapshot !== null}
		{@render switches()}
	{/if}
	<p>Standings for {formatGameDate(cutoffState.cutoff)} aren't available.</p>
{:else}
	<h2>Standings · after {formatGameDate(cutoffState.cutoff)}</h2>
	{@render switches()}
	<StandingsTable {sections} />
{/if}

<style>
	.views {
		display: flex;
		gap: 1rem;
		margin: 0.5rem 0;
	}
	.views a[aria-current='page'] {
		font-weight: 700;
		text-decoration: none;
	}
</style>
