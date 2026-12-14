<script lang="ts">
	import { resolve } from '$app/paths';
	import type { GameDate } from '../core/game-date';
	import { formatGameDate, formatGameTime } from '../format';
	import type { GamesToWatch, WatchGame } from '../leagues/nhl-race';
	import TeamLogo from './TeamLogo.svelte';

	let {
		day,
		result,
		followed
	}: {
		/** null when the next game day is unknown; then result is ignored. */
		day: GameDate | null;
		result: GamesToWatch;
		followed: readonly string[];
	} = $props();
</script>

{#snippet cards(games: readonly WatchGame[])}
	<ul class="cards">
		{#each games as game (game.id)}
			<li class="card">
				<div class="row">
					<TeamLogo abbrev={game.away.abbrev} size={18} />
					<span class="name">{game.away.name}</span>
					{#if followed.includes(game.away.abbrev)}<span class="marker">Your team</span>{/if}
					<span class="time">{formatGameTime(game.startTimeUTC)}</span>
				</div>
				<div class="row">
					<TeamLogo abbrev={game.home.abbrev} size={18} />
					<span class="name">{game.home.name}</span>
					{#if followed.includes(game.home.abbrev)}<span class="marker">Your team</span>{/if}
				</div>
				{#if game.reason !== null}<p class="reason">{game.reason}</p>{/if}
			</li>
		{/each}
	</ul>
{/snippet}

<h2 class="card-head">
	<span>Games to watch</span>{#if day !== null}<span>{formatGameDate(day)}</span>{/if}
</h2>
{#if day === null}
	<p>No upcoming games known.</p>
{:else if result.kind === 'nothingChosen'}
	<p>
		Pick teams to follow or turn on wild-card picks in <a href={resolve('/settings')}>Settings</a>.
	</p>
{:else if result.kind === 'unavailable'}
	<p>Games to watch isn't available right now.</p>
{:else if result.kind === 'notRegularSeason'}
	<p>Games to watch covers the regular season.</p>
{:else}
	{#if result.yourTeams.length > 0}
		<h3 class="sub">Your teams</h3>
		{@render cards(result.yourTeams)}
	{/if}
	{#if result.race.kind === 'ready'}
		<h3 class="sub">Wild-card race</h3>
		{#if result.race.games.length === 0}
			<p>No wild-card stakes tonight.</p>
		{:else}
			{@render cards(result.race.games)}
		{/if}
	{:else if result.race.kind === 'unavailable'}
		<p>Wild-card picks aren't available right now.</p>
	{:else if result.yourTeams.length === 0}
		<p>Your teams don't play on this game day.</p>
	{/if}
{/if}

<style>
	.card-head {
		display: flex;
		justify-content: space-between;
		gap: var(--space-2);
		margin: var(--space-4) 0 var(--space-3);
		padding-bottom: var(--space-1);
		border-bottom: 2px solid var(--color-accent);
		font-family: var(--font-display);
		font-weight: 700;
		font-size: 1.125rem;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		color: var(--color-heading);
	}
	.sub {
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
	.marker {
		padding: 1px var(--space-2);
		border-radius: var(--radius-pill);
		background: var(--color-button);
		color: #fff;
		font-size: 0.7rem;
		font-weight: 700;
		white-space: nowrap;
	}
	.reason {
		margin: var(--space-1) 0 0;
		font-size: 0.875rem;
		color: var(--color-muted);
	}
	@media (min-width: 48rem) {
		.cards {
			grid-template-columns: 1fr 1fr;
		}
	}
</style>
