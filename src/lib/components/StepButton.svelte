<script lang="ts">
	import { formatGameDate, formatShortGameDate } from '../format';
	import { getCutoffContext } from '../settings/cutoff-state.svelte';

	let { short = false }: { short?: boolean } = $props();

	const cutoffState = getCutoffContext();

	// Ignore repeated clicks (double click, held Enter): one click moves one game day.
	function onStep(event: MouseEvent): void {
		if (event.detail > 1) return;
		cutoffState.stepForward();
	}
</script>

{#if cutoffState.stepTarget !== null}
	<button type="button" onclick={onStep}>
		{short
			? `Watched ${formatShortGameDate(cutoffState.stepTarget)} →`
			: `I've watched ${formatGameDate(cutoffState.stepTarget)} →`}
	</button>
{/if}

<style>
	button {
		font: inherit;
		font-weight: 700;
		padding: var(--space-1) var(--space-3);
		border: 0;
		border-radius: var(--radius-card);
		background: var(--color-button);
		color: var(--color-on-button);
		cursor: pointer;
		white-space: nowrap;
	}
</style>
