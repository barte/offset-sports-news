<script lang="ts">
	import { formatPointPct, formatSigned } from '../format';
	import type { RankedRow, StandingsSection } from '../leagues/standings-views';
	import TeamLogo from './TeamLogo.svelte';

	let { sections }: { sections: StandingsSection[] } = $props();
</script>

{#snippet teamRow({ rank, team }: RankedRow, alt: boolean)}
	<tr class="team-row" class:alt>
		<td class="rank">{rank}</td>
		<th scope="row" class="team">
			<span class="name">
				<TeamLogo abbrev={team.teamAbbrev} size={18} />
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
					<th scope="col">GP</th>
					<th scope="col" class="opt">W</th>
					<th scope="col" class="opt">L</th>
					<th scope="col" class="opt">OT</th>
					<th scope="col">PTS</th>
					<th scope="col">P%</th>
					<th scope="col" class="opt">RW</th>
					<th scope="col" class="opt">GD</th>
					<th scope="col" class="opt">L10</th>
					<th scope="col" class="opt">STRK</th>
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
