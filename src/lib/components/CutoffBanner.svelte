<script lang="ts">
	import { resolve } from '$app/paths';
	import { formatGameDate } from '../format';
	import { getCutoffContext } from '../settings/cutoff-state.svelte';

	const cutoffState = getCutoffContext();
</script>

{#if cutoffState.cutoff !== null}
	<div class="banner">
		<span>
			Watched through {formatGameDate(cutoffState.cutoff)}
			<a href={resolve('/settings')}>Change</a>
		</span>
		{#if cutoffState.stepTarget !== null}
			<button type="button" onclick={() => cutoffState.stepForward()}>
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
