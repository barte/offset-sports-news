<script lang="ts">
	import type { UpcomingGame } from '../core/games';
	import { formatGameTime } from '../format';
	import TeamLogo from './TeamLogo.svelte';

	/** One upcoming game as a list item: never a score, only teams and the local start time. */
	let {
		leagueId,
		game,
		reason = null,
		followed = []
	}: {
		leagueId: string;
		game: UpcomingGame;
		reason?: string | null;
		followed?: readonly string[];
	} = $props();
</script>

<li class="card">
	<div class="row">
		<TeamLogo {leagueId} abbrev={game.away.abbrev} size={18} />
		<span class="team">
			<span class="name">{game.away.name}</span>
			{#if followed.includes(game.away.abbrev)}<span class="marker">Your team</span>{/if}
		</span>
		<span class="time">{formatGameTime(game.startTimeUTC)}</span>
	</div>
	<div class="row">
		<TeamLogo {leagueId} abbrev={game.home.abbrev} size={18} />
		<span class="team">
			<span class="name">{game.home.name}</span>
			{#if followed.includes(game.home.abbrev)}<span class="marker">Your team</span>{/if}
		</span>
	</div>
	{#if reason !== null}<p class="reason">{reason}</p>{/if}
</li>

<style>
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
	/* Name and marker together, so the start time keeps the same place on every card. */
	.team {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		column-gap: var(--space-2);
	}
	.name {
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
		color: var(--color-on-button);
		font-size: 0.7rem;
		font-weight: 700;
		white-space: nowrap;
	}
	.reason {
		margin: var(--space-1) 0 0;
		font-size: 0.875rem;
		color: var(--color-muted);
	}
</style>
