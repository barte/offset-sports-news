<script lang="ts">
	import type { GameDate } from '../core/game-date';
	import { nhl } from '../leagues/nhl';
	import { getCutoffContext } from '../settings/cutoff-state.svelte';
	import { getSettingsContext } from '../settings/settings-state.svelte';
	import CutoffPicker from './CutoffPicker.svelte';

	const settings = getSettingsContext();
	const cutoffState = getCutoffContext();

	function saveCutoff(date: GameDate): void {
		settings.setCutoff(nhl.id, date);
	}
</script>

<div class="prompt">
	<h1>Set your spoiler cutoff</h1>
	<p>
		This site shows {nhl.name} content only up to the game day you have watched. Pick that day to get
		started.
	</p>
	<CutoffPicker value={null} max={cutoffState.today} onSave={saveCutoff} />
</div>

<style>
	.prompt {
		min-width: 0;
	}
	h1 {
		font-family: var(--font-display);
		font-weight: 700;
		font-size: 1.6rem;
		line-height: 1.15;
		margin: 0 0 var(--space-1);
		color: var(--color-heading);
	}
	p {
		margin: 0 0 var(--space-3);
		max-width: var(--measure);
		color: var(--color-muted);
	}
</style>
