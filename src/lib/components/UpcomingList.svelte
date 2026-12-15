<script lang="ts">
	import { UPCOMING_DAYS, type UpcomingDay } from '../core/games';
	import { formatGameDate } from '../format';
	import GameCard from './GameCard.svelte';

	let { leagueId, days }: { leagueId: string; days: readonly UpcomingDay[] } = $props();
</script>

{#if days.length === 0}
	<p>No regular-season games in the {UPCOMING_DAYS} days after your game day.</p>
{:else}
	{#each days as day (day.gameDate)}
		<h3 class="date">{formatGameDate(day.gameDate)}</h3>
		<ul class="cards">
			{#each day.games as game (game.id)}
				<GameCard {leagueId} {game} />
			{/each}
		</ul>
	{/each}
{/if}

<style>
	.date {
		margin: var(--space-4) 0 var(--space-2);
		font-family: var(--font-body);
		font-size: 0.75rem;
		font-weight: 400;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: var(--color-muted);
	}
	.cards {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: 1fr;
		gap: var(--space-3);
	}
	@media (min-width: 48rem) {
		.cards {
			grid-template-columns: 1fr 1fr;
		}
	}
</style>
