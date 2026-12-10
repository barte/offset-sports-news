<script lang="ts">
	import CutoffPicker from '../../lib/components/CutoffPicker.svelte';
	import type { GameDate } from '../../lib/core/game-date';
	import { nhl } from '../../lib/leagues/nhl';
	import { NHL_SOURCES } from '../../lib/news/sources';
	import { getCutoffContext } from '../../lib/settings/cutoff-state.svelte';
	import { getSettingsContext } from '../../lib/settings/settings-state.svelte';
	import { getThemeContext } from '../../lib/settings/theme-state.svelte';
	import type { ThemeChoice } from '../../lib/core/theme';

	const settings = getSettingsContext();
	const cutoffState = getCutoffContext();
	const theme = getThemeContext();

	const THEME_OPTIONS: { value: ThemeChoice; label: string }[] = [
		{ value: 'system', label: 'System' },
		{ value: 'light', label: 'Light' },
		{ value: 'dark', label: 'Dark' }
	];

	function saveCutoff(date: GameDate): void {
		settings.setCutoff(nhl.id, date);
	}
</script>

<h1>Settings</h1>
<h2>{nhl.name} spoiler cutoff</h2>
<p>You only see news, results and standings from before the first game of the next game day.</p>
<CutoffPicker value={cutoffState.cutoff} max={cutoffState.today} onSave={saveCutoff} />
<p>
	<button type="button" onclick={() => settings.clearCutoff(nhl.id)}>Clear cutoff</button>
</p>

<fieldset>
	<legend>Theme</legend>
	{#each THEME_OPTIONS as option (option.value)}
		<label>
			<input
				type="radio"
				name="theme"
				value={option.value}
				checked={theme.choice === option.value}
				onchange={() => theme.setChoice(option.value)}
			/>
			{option.label}
		</label>
	{/each}
</fieldset>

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
