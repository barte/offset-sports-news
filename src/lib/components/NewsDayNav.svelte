<script lang="ts">
	import { resolve } from '$app/paths';
	import type { GameDate } from '../core/game-date';
	import { formatShortGameDate } from '../format';

	// Plain links, never styled like the hero's step button: they only browse visible days.
	let {
		earlier,
		later,
		label
	}: { earlier: GameDate | null; later: GameDate | null; label: string } = $props();
</script>

{#if earlier !== null || later !== null}
	<nav aria-label={label}>
		<span>
			{#if earlier !== null}
				<a href={resolve(`/?date=${earlier}`)}>
					<span aria-hidden="true">‹</span>
					<span class="visually-hidden">Earlier day,</span>
					{formatShortGameDate(earlier)}
				</a>
			{/if}
		</span>
		<span class="end">
			{#if later !== null}
				<a href={resolve(`/?date=${later}`)}>
					<span class="visually-hidden">Later day,</span>
					{formatShortGameDate(later)}
					<span aria-hidden="true">›</span>
				</a>
			{/if}
		</span>
	</nav>
{/if}

<style>
	nav {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: var(--space-2);
		margin-bottom: var(--space-3);
	}
	.end {
		text-align: end;
	}
	a {
		display: inline-block;
		padding: var(--space-2) 0;
		font-weight: 600;
		white-space: nowrap;
	}
</style>
