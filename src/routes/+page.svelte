<script lang="ts">
	import { resolve } from '$app/paths';
	import CutoffPicker from '../lib/components/CutoffPicker.svelte';
	import { todayInTimeZone, type GameDate } from '../lib/core/game-date';
	import { getCutoffGameDate } from '../lib/core/settings';
	import { formatGameDate } from '../lib/format';
	import { nhl } from '../lib/leagues/nhl';
	import { getSettingsContext } from '../lib/settings/settings-state.svelte';

	const settings = getSettingsContext();

	const today = $derived(todayInTimeZone(new Date(), nhl.timeZone));
	const cutoff = $derived(getCutoffGameDate(settings.current, nhl.id, today));

	function saveCutoff(date: GameDate): void {
		settings.setCutoff(nhl.id, date);
	}
</script>

{#if cutoff === null}
	<h1>Set your spoiler cutoff</h1>
	<p>
		This site shows {nhl.name} content only up to the game day you have watched. Pick that day to get
		started.
	</p>
	<CutoffPicker value={null} max={today} onSave={saveCutoff} />
{:else}
	<p class="banner">
		Showing {nhl.name} content up to the games of {formatGameDate(cutoff)}
		<a href={resolve('/settings')}>Change</a>
	</p>
	<p>News is coming soon.</p>
{/if}

<style>
	.banner {
		padding: 0.5rem 0.75rem;
		background: #eef;
		border-radius: 0.25rem;
	}
</style>
