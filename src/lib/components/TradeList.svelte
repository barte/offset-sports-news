<script lang="ts">
	import type { Team } from '../core/data-files';
	import { formatShortGameDate } from '../format';
	import { blockbusterBadge } from '../trades/select';
	import type { Trade } from '../trades/types';
	import TeamLogo from './TeamLogo.svelte';

	let {
		leagueId,
		trades,
		teams
	}: { leagueId: string; trades: readonly Trade[]; teams: readonly Team[] } = $props();

	const names = $derived(new Map(teams.map((team) => [team.abbrev, team.name])));
	const teamName = (abbrev: string): string => names.get(abbrev) ?? abbrev;
</script>

<!-- No links out: trade articles on other sites carry score tickers. -->
<ul class="trades">
	{#each trades as trade (trade.id)}
		<li class="trade">
			<div class="date">{formatShortGameDate(trade.date)}</div>
			<div class="body">
				{#if trade.sides !== null}
					{@const badge = blockbusterBadge(trade)}
					<div class="head">
						<h3>
							<span class="team">
								<TeamLogo {leagueId} abbrev={trade.sides[0].team} size={20} />
								{teamName(trade.sides[0].team)}
							</span>
							<span class="swap" aria-label="traded with">⇄</span>
							<span class="team">
								<TeamLogo {leagueId} abbrev={trade.sides[1].team} size={20} />
								{teamName(trade.sides[1].team)}
							</span>
						</h3>
						{#if badge !== null}
							<span class="badge">{badge}</span>
						{/if}
					</div>
					<dl>
						{#each trade.sides as side, i (i)}
							<div class="side">
								<dt>{side.team} gets</dt>
								<dd>
									<ul class="items">
										{#each side.gets as item, j (j)}
											<li>{item.text}</li>
										{/each}
									</ul>
								</dd>
							</div>
						{/each}
					</dl>
				{:else}
					<p class="text">{trade.text}</p>
				{/if}
			</div>
		</li>
	{/each}
</ul>

<style>
	.trades {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: var(--space-3);
	}
	.trade {
		display: grid;
		grid-template-columns: 3.5rem 1fr;
		gap: var(--space-3);
		background: var(--color-card);
		border: 1px solid var(--color-line);
		border-radius: var(--radius-card);
		padding: var(--space-3);
		min-width: 0;
	}
	@media (max-width: 30rem) {
		.trade {
			grid-template-columns: 1fr;
			gap: var(--space-1);
		}
	}
	.date {
		font-weight: 700;
		text-transform: uppercase;
		color: var(--color-muted);
		font-size: 0.85rem;
		padding-top: 2px;
	}
	.body {
		min-width: 0;
	}
	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: var(--space-2);
	}
	h3 {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-1) var(--space-2);
		margin: 0;
		font-size: 1rem;
	}
	.team {
		display: inline-flex;
		align-items: center;
		gap: var(--space-1);
	}
	.swap {
		color: var(--color-muted);
	}
	.badge {
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--color-accent-text);
		white-space: nowrap;
	}
	dl {
		margin: var(--space-2) 0 0;
		display: grid;
		grid-template-columns: auto 1fr;
		gap: var(--space-1) var(--space-2);
	}
	/* Both sides share the dl's columns, so their lists line up. */
	.side {
		display: contents;
	}
	dt {
		font-weight: 700;
		white-space: nowrap;
	}
	dd {
		margin: 0;
		min-width: 0;
	}
	.items {
		margin: 0;
		padding-left: 1.1em;
		list-style: disc;
		overflow-wrap: anywhere;
	}
	.items li + li {
		margin-top: 2px;
	}
	.items li::marker {
		color: var(--color-muted);
	}
	/* Items keep NHL.com's wording; only the first letter is raised, so every line starts alike. */
	.items li::first-letter {
		text-transform: uppercase;
	}
	.text {
		margin: 0;
		overflow-wrap: anywhere;
	}
</style>
