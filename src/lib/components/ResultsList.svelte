<script lang="ts">
	import type { ResultGame } from '../core/games';
	import { finalLabel } from '../format';
	import TeamLogo from './TeamLogo.svelte';

	let { games }: { games: readonly ResultGame[] } = $props();
</script>

<ul class="cards">
	{#each games as game (game.id)}
		{@const outcome = game.outcome}
		<li class="card">
			<div
				class="row"
				class:lost={outcome.kind === 'final' && outcome.awayScore < outcome.homeScore}
			>
				<TeamLogo abbrev={game.away.abbrev} size={22} />
				<span class="name">{game.away.name}</span>
				{#if outcome.kind === 'final'}<span class="score">{outcome.awayScore}</span>{/if}
			</div>
			<div
				class="row"
				class:lost={outcome.kind === 'final' && outcome.homeScore < outcome.awayScore}
			>
				<TeamLogo abbrev={game.home.abbrev} size={22} />
				<span class="name">{game.home.name}</span>
				{#if outcome.kind === 'final'}<span class="score">{outcome.homeScore}</span>{/if}
			</div>
			<div class="status">
				{outcome.kind === 'final'
					? finalLabel(outcome.end)
					: outcome.kind === 'postponed'
						? 'Postponed'
						: 'Not final'}
			</div>
		</li>
	{/each}
</ul>

<style>
	.cards {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: 1fr;
		gap: var(--space-3);
	}
	.card {
		background: var(--color-card);
		border: 1px solid var(--color-line);
		border-radius: var(--radius-card);
		padding: var(--space-3);
		min-width: 0;
	}
	.row {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		padding: 2px 0;
		color: var(--color-text);
	}
	.row.lost {
		color: var(--color-muted);
	}
	.name {
		flex: 1;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.score {
		font-family: var(--font-display);
		font-weight: 700;
		font-size: 1.25rem;
		font-variant-numeric: tabular-nums;
		text-align: right;
	}
	.status {
		margin-top: var(--space-1);
		font-size: 0.75rem;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: var(--color-muted);
	}
	@media (min-width: 48rem) {
		.cards {
			grid-template-columns: 1fr 1fr;
		}
	}
</style>
