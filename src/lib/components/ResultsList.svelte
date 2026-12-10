<script lang="ts">
	import type { ResultGame } from '../core/games';

	let { games }: { games: readonly ResultGame[] } = $props();
</script>

<ul class="rows">
	{#each games as game (game.id)}
		<li>
			<span title={game.away.name}>{game.away.abbrev}</span>
			{#if game.outcome.kind === 'final'}
				{game.outcome.awayScore} @ <span title={game.home.name}>{game.home.abbrev}</span>
				{game.outcome.homeScore}{#if game.outcome.end !== 'REG'}
					<span class="note">{` ${game.outcome.end}`}</span>{/if}
			{:else}
				@ <span title={game.home.name}>{game.home.abbrev}</span> ·
				<span class="note">{game.outcome.kind === 'postponed' ? 'Postponed' : 'Not final'}</span>
			{/if}
		</li>
	{/each}
</ul>

<style>
	.rows {
		list-style: none;
		padding: 0;
	}
	li {
		padding: 0.3rem 0;
	}
	.note {
		color: #555;
		font-size: 0.85rem;
	}
</style>
