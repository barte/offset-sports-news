<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import OldCutoffNotice from '../../lib/components/OldCutoffNotice.svelte';
	import SetCutoffPrompt from '../../lib/components/SetCutoffPrompt.svelte';
	import StandingsTable from '../../lib/components/StandingsTable.svelte';
	import type { GameDate } from '../../lib/core/game-date';
	import { isOlderThanWindow } from '../../lib/core/games';
	import { formatGameDate } from '../../lib/format';
	import { nhl } from '../../lib/leagues/nhl';
	import type { StandingsSnapshot } from '../../lib/leagues/types';
	import {
		STANDINGS_VIEWS,
		parseStandingsQuery,
		standingsQueryString
	} from '../../lib/leagues/standings-query';
	import { standingsSections } from '../../lib/leagues/standings-views';
	import { parseStandingsSnapshot } from '../../lib/leagues/validate';
	import { dataUrl } from '../../lib/data/data-url';
	import { fetchJson } from '../../lib/data/fetch-json';
	import { getCutoffContext } from '../../lib/settings/cutoff-state.svelte';
	import { createLatestRequest } from '../../lib/latest-request';
	import { pageTitle } from '../../lib/page-title';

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
	const latest = createLatestRequest();

	$effect(() => {
		const cutoff = cutoffState.cutoff;
		if (cutoff === null || tooOld) return;
		void load(latest.begin(), cutoff);
	});

	async function load(isCurrent: () => boolean, cutoff: GameDate): Promise<void> {
		const snapshot = parseStandingsSnapshot(
			await fetchJson(dataUrl(`nhl/standings/${cutoff}.json`)),
			cutoff
		);
		if (!isCurrent()) return;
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

<svelte:head><title>{pageTitle('Standings')}</title></svelte:head>

{#if cutoffState.cutoff !== null}
	<h1 class="visually-hidden">Standings</h1>
{/if}

{#snippet switches()}
	<nav class="views" aria-label="Standings view">
		{#each STANDINGS_VIEWS as { kind, label } (kind)}
			<a
				href={resolve(
					`standings/?${standingsQueryString({ view: kind, conference: query.conference })}`
				)}
				aria-current={query.view === kind ? 'true' : undefined}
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
					aria-current={query.conference === conference ? 'true' : undefined}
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
	<div class="stack"><p>Loading standings…</p></div>
{:else if sections === null}
	<div class="stack">
		{#if ready.snapshot !== null}
			{@render switches()}
		{/if}
		<p>Standings for {formatGameDate(cutoffState.cutoff)} aren't available.</p>
	</div>
{:else}
	<div class="stack">
		<h2 class="card-head">Standings · after {formatGameDate(cutoffState.cutoff)}</h2>
		{@render switches()}
		<StandingsTable leagueId={nhl.id} {sections} />
	</div>
{/if}

<style>
	.stack {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}
	.stack > :global(*) {
		margin: 0;
	}
	.views {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}
	.views a {
		padding: var(--space-1) var(--space-3);
		border: 1px solid var(--color-line);
		border-radius: var(--radius-pill);
		background: var(--color-card);
		color: var(--color-accent-text);
		font-weight: 600;
		text-decoration: none;
	}
	.views a[aria-current] {
		background: var(--color-button);
		border-color: var(--color-button);
		color: var(--color-on-button);
	}
</style>
