<script lang="ts">
	import type { UpcomingDay } from '../core/games';
	import { formatGameDate, formatGameTime } from '../format';

	let { days }: { days: readonly UpcomingDay[] } = $props();
</script>

{#if days.length === 0}
	<p>No regular-season games in the 7 days after your game day.</p>
{:else}
	{#each days as day (day.gameDate)}
		<h3>{formatGameDate(day.gameDate)}</h3>
		<ul class="rows">
			{#each day.games as game (game.id)}
				<li>
					<span title={game.away.name}>{game.away.abbrev}</span> @
					<span title={game.home.name}>{game.home.abbrev}</span> · {formatGameTime(
						game.startTimeUTC
					)}
				</li>
			{/each}
		</ul>
	{/each}
{/if}

<style>
	.rows {
		list-style: none;
		padding: 0;
	}
	li {
		padding: 0.3rem 0;
	}
</style>
