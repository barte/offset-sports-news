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

<h1>Set your spoiler cutoff</h1>
<p>
	This site shows {nhl.name} content only up to the game day you have watched. Pick that day to get started.
</p>
<CutoffPicker value={null} max={cutoffState.today} onSave={saveCutoff} />
