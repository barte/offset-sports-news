<script lang="ts">
	import type { UpcomingDay } from '../core/games';
	import { formatGameDate, formatGameTime } from '../format';
	import TeamLogo from './TeamLogo.svelte';

	let { days }: { days: readonly UpcomingDay[] } = $props();
</script>

{#if days.length === 0}
	<p>No regular-season games in the 7 days after your game day.</p>
{:else}
	{#each days as day (day.gameDate)}
		<h3 class="date">{formatGameDate(day.gameDate)}</h3>
		<ul class="cards">
			{#each day.games as game (game.id)}
				<li class="card">
					<div class="row">
						<TeamLogo abbrev={game.away.abbrev} size={18} />
						<span class="name">{game.away.name}</span>
						<span class="time">{formatGameTime(game.startTimeUTC)}</span>
					</div>
					<div class="row">
						<TeamLogo abbrev={game.home.abbrev} size={18} />
						<span class="name">{game.home.name}</span>
					</div>
				</li>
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
	}
	.name {
		flex: 1;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.time {
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}
	@media (min-width: 48rem) {
		.cards {
			grid-template-columns: 1fr 1fr;
		}
	}
</style>
