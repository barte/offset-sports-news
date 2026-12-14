<script lang="ts">
	import { resolve } from '$app/paths';
	import type { GameDate } from '../core/game-date';
	import { formatGameDate } from '../format';
	import type { GamesToWatch, WatchGame } from '../leagues/nhl-race';
	import GameCard from './GameCard.svelte';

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
			<GameCard {game} reason={game.reason} {followed} />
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
{:else if result.kind === 'notYetPublished'}
	<p>No games until then. They show up here a week before the game day.</p>
{:else if result.kind === 'notRegularSeason'}
	<p>Games to watch covers the regular season.</p>
{:else}
	{#if result.yourTeams.length > 0}
		<h3 class="sub">Your teams</h3>
		{@render cards(result.yourTeams)}
	{:else if result.followsTeams}
		<p>Your teams don't play on this game day.</p>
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
	@media (min-width: 48rem) {
		.cards {
			grid-template-columns: 1fr 1fr;
		}
	}
</style>
