<script lang="ts">
	import CutoffPicker from '../../lib/components/CutoffPicker.svelte';
	import { todayInTimeZone, type GameDate } from '../../lib/core/game-date';
	import { getCutoffGameDate } from '../../lib/core/settings';
	import { nhl } from '../../lib/leagues/nhl';
	import { NHL_SOURCES } from '../../lib/news/sources';
	import { getSettingsContext } from '../../lib/settings/settings-state.svelte';

	const settings = getSettingsContext();

	const today = $derived(todayInTimeZone(new Date(), nhl.timeZone));
	const cutoff = $derived(getCutoffGameDate(settings.current, nhl.id, today));

	function saveCutoff(date: GameDate): void {
		settings.setCutoff(nhl.id, date);
	}
</script>

<h1>Settings</h1>
<h2>{nhl.name} spoiler cutoff</h2>
<p>You only see news, results and standings from before the first game of the next game day.</p>
<CutoffPicker value={cutoff} max={today} onSave={saveCutoff} />
<p>
	<button type="button" onclick={() => settings.clearCutoff(nhl.id)}>Clear cutoff</button>
</p>

<fieldset>
	<legend>Sources</legend>
	{#each NHL_SOURCES as source (source.id)}
		<label>
			<input
				type="checkbox"
				checked={!(settings.current?.disabledSources ?? []).includes(source.id)}
				onchange={(event) => settings.setSourceEnabled(source.id, event.currentTarget.checked)}
			/>
			{source.name} ({source.lang === 'sv' ? 'Swedish' : 'English'})
		</label>
	{/each}
</fieldset>

<style>
	label {
		display: block;
		padding: 0.25rem 0;
	}

	button {
		font: inherit;
		padding: 0.5rem;
	}
</style>
