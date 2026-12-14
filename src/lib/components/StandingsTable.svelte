<script lang="ts">
	import { formatPointPct, formatSigned } from '../format';
	import type { RankedRow, StandingsSection } from '../leagues/standings-views';
	import TeamLogo from './TeamLogo.svelte';

	let { leagueId, sections }: { leagueId: string; sections: StandingsSection[] } = $props();
</script>

{#snippet teamRow({ rank, team }: RankedRow, alt: boolean)}
	<tr class="team-row" class:alt>
		<td class="rank">{rank}</td>
		<th scope="row" class="team">
			<span class="name">
				<TeamLogo {leagueId} abbrev={team.teamAbbrev} size={18} />
				<span class="full">{team.teamName}</span><span class="short">{team.teamCommonName}</span>
			</span>
		</th>
		<td>{team.gamesPlayed}</td>
		<td class="opt">{team.wins}</td>
		<td class="opt">{team.losses}</td>
		<td class="opt">{team.otLosses}</td>
		<td class="pts">{team.points}</td>
		<td>{formatPointPct(team.pointPct)}</td>
		<td class="opt">{team.regulationWins}</td>
		<td class="opt">{formatSigned(team.goalDiff)}</td>
		<td class="opt">{team.l10Wins}-{team.l10Losses}-{team.l10OtLosses}</td>
		<td class="opt">{team.streakCode}{team.streakCount}</td>
	</tr>
{/snippet}

<div class="card">
	<div class="scroll">
		<table>
			<thead>
				<tr>
					<th scope="col" class="rank"><abbr title="Rank">#</abbr></th>
					<th scope="col" class="team">Team</th>
					<th scope="col" class="num">GP</th>
					<th scope="col" class="opt num">W</th>
					<th scope="col" class="opt num">L</th>
					<th scope="col" class="opt num">OT</th>
					<th scope="col" class="w-pts">PTS</th>
					<th scope="col" class="w-pct">P%</th>
					<th scope="col" class="opt num">RW</th>
					<th scope="col" class="opt w-gd">GD</th>
					<th scope="col" class="opt w-l10">L10</th>
					<th scope="col" class="opt w-strk">STRK</th>
				</tr>
			</thead>
			<tbody>
				{#each sections as section, index (index)}
					{#if section.divider}
						<tr class="line"><th scope="rowgroup" colspan="12">{section.heading}</th></tr>
					{:else if section.heading !== null}
						<tr class="section"><th scope="rowgroup" colspan="12">{section.heading}</th></tr>
					{/if}
					{#each section.rows as row, rowIndex (row.team.teamAbbrev)}
						{@render teamRow(row, rowIndex % 2 === 1)}
					{/each}
				{/each}
			</tbody>
		</table>
	</div>
</div>

<style>
	.card {
		background: var(--color-card);
		border: 1px solid var(--color-line);
		border-radius: var(--radius-card);
		min-width: 0;
	}
	.scroll {
		overflow-x: auto;
		border-radius: var(--radius-card);
	}
	table {
		/* One unit per body-text size, so the pinned widths follow the compact font. */
		--u: 1rem;
		border-collapse: collapse;
		width: 100%;
		font-variant-numeric: tabular-nums;
		color: var(--color-text);
	}
	th,
	td {
		padding: var(--space-1) var(--space-2);
		text-align: right;
		white-space: nowrap;
	}
	th.team {
		text-align: left;
		font-weight: 400;
	}
	thead th {
		padding-top: var(--space-2);
		padding-bottom: var(--space-2);
		border-bottom: 1px solid var(--color-line);
		font-size: 0.75rem;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: var(--color-muted);
	}
	abbr {
		text-decoration: none;
	}
	/* Every column but Team has a fixed width that fits its widest realistic value
	   (rank 32, P% 1.000, L10 10-0-0, GD +128, STRK OT10), so the columns stay put
	   when the teams, name lengths and numbers change. */
	thead .rank {
		width: calc(var(--u) * 1.35);
	}
	thead .num {
		width: calc(var(--u) * 1.4);
	}
	thead .w-pts {
		width: calc(var(--u) * 2);
	}
	thead .w-pct {
		width: calc(var(--u) * 2.9);
	}
	thead .w-gd {
		width: calc(var(--u) * 2.6);
	}
	thead .w-l10 {
		width: calc(var(--u) * 3.5);
	}
	thead .w-strk {
		width: calc(var(--u) * 2.8);
	}
	.alt {
		background: var(--color-row-alt);
	}
	.name {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
	}
	.pts {
		font-weight: 700;
		color: var(--color-heading);
	}
	.section th {
		text-align: left;
		padding-top: var(--space-3);
		font-family: var(--font-display);
		font-weight: 700;
		font-size: 1rem;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		color: var(--color-heading);
	}
	.line th {
		text-align: left;
		padding-top: var(--space-2);
		font-size: 0.75rem;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: var(--color-muted);
		border-top: 2px dashed var(--color-accent);
	}
	/* All 12 columns with full names only fit a 40rem-wide container when compact. */
	@media (max-width: 48rem) {
		table {
			--u: 0.875rem;
			font-size: 0.875rem;
		}
		.name {
			gap: var(--space-1);
		}
		th,
		td {
			padding-inline: var(--space-1);
		}
	}
	/* The narrowest phones: at 14px the pinned columns leave Team too little room
	   for its longest word, so everything scales down together. */
	@media (max-width: 22.5rem) {
		table {
			--u: 0.8125rem;
			font-size: 0.8125rem;
		}
	}
	@media (max-width: 40rem) {
		.opt {
			display: none;
		}
		.full {
			display: none;
		}
	}
	@media (min-width: 40.01rem) {
		.short {
			display: none;
		}
	}
</style>
