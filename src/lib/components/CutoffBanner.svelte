<script lang="ts">
	import { resolve } from '$app/paths';
	import { formatGameDate } from '../format';
	import { getCutoffContext } from '../settings/cutoff-state.svelte';

	const cutoffState = getCutoffContext();

	// Ignore repeated clicks (double click, held Enter): one click moves one game day.
	function onStep(event: MouseEvent): void {
		if (event.detail > 1) return;
		cutoffState.stepForward();
	}
</script>

{#if cutoffState.cutoff !== null}
	<div class="banner">
		<span>
			Watched through {formatGameDate(cutoffState.cutoff)}
			<a href={resolve('/settings')}>Change</a>
		</span>
		{#if cutoffState.stepTarget !== null}
			<button type="button" onclick={onStep}>
				I've watched {formatGameDate(cutoffState.stepTarget)} →
			</button>
		{/if}
	</div>
{/if}

<style>
	.banner {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem 1rem;
		padding: 0.5rem 1rem;
		background: #eef;
	}

	button {
		font: inherit;
		padding: 0.25rem 0.5rem;
	}
</style>
