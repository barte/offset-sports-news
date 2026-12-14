<script lang="ts">
	import { resolve } from '$app/paths';
	import { formatGameDate, formatShortGameDate } from '../format';
	import { getCutoffContext } from '../settings/cutoff-state.svelte';
	import StepButton from './StepButton.svelte';

	const cutoffState = getCutoffContext();
</script>

{#if cutoffState.cutoff !== null}
	<div class="banner">
		<div class="inner">
			<span class="full">
				Watched through <strong>{formatGameDate(cutoffState.cutoff)}</strong> ·
				<a href={resolve('/settings')}>Change</a>
			</span>
			<span class="short">
				Watched through <strong>{formatShortGameDate(cutoffState.cutoff)}</strong> ·
				<a href={resolve('/settings')}>Change</a>
			</span>
			<span class="full"><StepButton /></span>
			<span class="short"><StepButton short /></span>
		</div>
	</div>
{/if}

<style>
	.banner {
		background: var(--color-card);
		border-bottom: 1px solid var(--color-line);
	}

	.inner {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-2) var(--space-4);
		max-width: var(--container);
		margin: 0 auto;
		padding: var(--space-2) var(--space-4);
		box-sizing: border-box;
	}

	.short {
		display: none;
	}

	@media (max-width: 40rem) {
		.full {
			display: none;
		}
		.short {
			display: inline;
		}
	}
</style>
