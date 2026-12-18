<script lang="ts">
	import { resolve } from '$app/paths';
	import type { GameDate } from '../core/game-date';
	import { formatShortGameDate } from '../format';

	// Earlier/later day links for News and Results. Boxed on the card background, never
	// styled like the hero's red step button: they only browse days already visible.
	let {
		earlier,
		later,
		label,
		path
	}: {
		earlier: GameDate | null;
		later: GameDate | null;
		label: string;
		path: '/' | '/results/';
	} = $props();
</script>

{#if earlier !== null || later !== null}
	<nav aria-label={label}>
		<span>
			{#if earlier !== null}
				<a href={path === '/' ? resolve(`/?date=${earlier}`) : resolve(`results/?date=${earlier}`)}>
					<span aria-hidden="true">‹</span>
					<span class="visually-hidden">Earlier day,</span>
					{formatShortGameDate(earlier)}
				</a>
			{/if}
		</span>
		<span class="end">
			{#if later !== null}
				<a href={path === '/' ? resolve(`/?date=${later}`) : resolve(`results/?date=${later}`)}>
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
		padding: var(--space-2) var(--space-3);
		border: 1px solid var(--color-line);
		border-radius: var(--radius-card);
		background: var(--color-card);
		color: var(--color-accent-text);
		text-decoration: none;
		font-weight: 600;
		white-space: nowrap;
	}
</style>
