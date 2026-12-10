<script lang="ts">
	import { formatPointPct, formatSigned } from '../format';
	import type { StandingsRow } from '../leagues/types';
	import type { WildCardView } from '../leagues/nhl-wild-card';

	let { view }: { view: WildCardView } = $props();
</script>

{#snippet teamRow(team: StandingsRow)}
	<tr>
		<th scope="row" class="team">{team.teamName}</th>
		<td>{team.gamesPlayed}</td>
		<td class="opt">{team.wins}</td>
		<td class="opt">{team.losses}</td>
		<td class="opt">{team.otLosses}</td>
		<td>{team.points}</td>
		<td>{formatPointPct(team.pointPct)}</td>
		<td class="opt">{team.regulationWins}</td>
		<td class="opt">{formatSigned(team.goalDiff)}</td>
		<td class="opt">{team.l10Wins}-{team.l10Losses}-{team.l10OtLosses}</td>
		<td class="opt">{team.streakCode}{team.streakCount}</td>
	</tr>
{/snippet}

<div class="scroll">
	<table>
		<thead>
			<tr>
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
			{#each view.divisions as division (division.abbrev)}
				<tr class="section"><th scope="rowgroup" colspan="11">{division.name}</th></tr>
				{#each division.teams as team (team.teamAbbrev)}
					{@render teamRow(team)}
				{/each}
			{/each}
			<tr class="section"><th scope="rowgroup" colspan="11">Wild card</th></tr>
			{#each view.wildCard as team (team.teamAbbrev)}
				{@render teamRow(team)}
			{/each}
			<tr class="line"><th scope="rowgroup" colspan="11">Playoff line</th></tr>
			{#each view.rest as team (team.teamAbbrev)}
				{@render teamRow(team)}
			{/each}
		</tbody>
	</table>
</div>

<style>
	.scroll {
		overflow-x: auto;
	}
	table {
		border-collapse: collapse;
		width: 100%;
		font-variant-numeric: tabular-nums;
	}
	th,
	td {
		padding: 0.25rem 0.4rem;
		text-align: right;
		white-space: nowrap;
	}
	.team {
		text-align: left;
	}
	thead th {
		border-bottom: 1px solid currentColor;
	}
	.section th {
		text-align: left;
		padding-top: 0.75rem;
		font-weight: 700;
	}
	.line th {
		text-align: left;
		font-size: 0.8rem;
		font-weight: 600;
		border-top: 2px dashed currentColor;
	}
	@media (max-width: 30rem) {
		.opt {
			display: none;
		}
	}
</style>
