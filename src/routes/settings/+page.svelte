<script lang="ts">
	import CutoffPicker from '../../lib/components/CutoffPicker.svelte';
	import SourceName from '../../lib/components/SourceName.svelte';
	import type { GameDate } from '../../lib/core/game-date';
	import { getWatchSettings } from '../../lib/core/settings';
	import { nhl } from '../../lib/leagues/nhl';
	import { NHL_TEAMS } from '../../lib/leagues/nhl-teams';
	import { NHL_SOURCES } from '../../lib/news/sources';
	import { getCutoffContext } from '../../lib/settings/cutoff-state.svelte';
	import { getSettingsContext } from '../../lib/settings/settings-state.svelte';
	import { getThemeContext } from '../../lib/settings/theme-state.svelte';
	import type { ThemeChoice } from '../../lib/core/theme';

	const settings = getSettingsContext();
	const cutoffState = getCutoffContext();
	const theme = getThemeContext();
	const watch = $derived(getWatchSettings(settings.current, nhl.id));
	const followedNames = $derived(
		NHL_TEAMS.filter((team) => watch.followedTeams.includes(team.abbrev)).map((team) => team.name)
	);

	const THEME_OPTIONS: { value: ThemeChoice; label: string }[] = [
		{ value: 'system', label: 'System' },
		{ value: 'light', label: 'Light' },
		{ value: 'dark', label: 'Dark' }
	];

	function saveCutoff(date: GameDate): void {
		settings.setCutoff(nhl.id, date);
	}
</script>

<h1>Settings</h1>

<section class="card">
	<h2 class="card-head">Spoiler cutoff</h2>
	<p>
		You only see {nhl.name} news, results and standings from before the first game of the next game day.
	</p>
	<CutoffPicker value={cutoffState.cutoff} max={cutoffState.today} onSave={saveCutoff}>
		{#snippet actions()}
			<button type="button" class="outline" onclick={() => settings.clearCutoff(nhl.id)}>
				Clear cutoff
			</button>
		{/snippet}
	</CutoffPicker>
</section>

<fieldset class="card">
	<legend class="card-legend"><h2 class="card-head">Games to watch</h2></legend>
	<p>Shown on the Watch tab for the next game day.</p>
	<label class="race">
		<input
			type="checkbox"
			checked={watch.racePicks}
			onchange={(event) => settings.setRacePicks(nhl.id, event.currentTarget.checked)}
		/>
		Wild-card race picks
	</label>
	<p class="hint">Up to 3 games that matter most for the last playoff spots.</p>
	<!-- Closed by default: the full list is long, and the summary already names the choice. -->
	<details class="teams-toggle">
		<summary>
			<span class="teams-head">Teams I follow:</span>
			{followedNames.length === 0 ? 'none yet' : followedNames.join(', ')}
		</summary>
		<div class="teams">
			{#each NHL_TEAMS as team (team.abbrev)}
				<label>
					<input
						type="checkbox"
						checked={watch.followedTeams.includes(team.abbrev)}
						onchange={(event) =>
							settings.setFollowedTeam(nhl.id, team.abbrev, event.currentTarget.checked)}
					/>
					{team.name}
				</label>
			{/each}
		</div>
	</details>
</fieldset>

<fieldset class="card">
	<legend class="card-legend"><h2 class="card-head">Theme</h2></legend>
	<div class="segmented">
		{#each THEME_OPTIONS as option (option.value)}
			<label>
				<input
					type="radio"
					name="theme"
					value={option.value}
					checked={theme.choice === option.value}
					onchange={() => theme.setChoice(option.value)}
				/>
				<span>{option.label}</span>
			</label>
		{/each}
	</div>
</fieldset>

<fieldset class="card">
	<legend class="card-legend"><h2 class="card-head">Sources</h2></legend>
	<div class="sources">
		{#each NHL_SOURCES as source (source.id)}
			<label>
				<input
					type="checkbox"
					checked={!(settings.current?.disabledSources ?? []).includes(source.id)}
					onchange={(event) => settings.setSourceEnabled(source.id, event.currentTarget.checked)}
				/>
				<SourceName sourceId={source.id} />
			</label>
		{/each}
	</div>
</fieldset>

<style>
	h1 {
		font-family: var(--font-display);
		font-weight: 700;
		font-size: 2rem;
		line-height: 1.15;
		margin: 0 0 var(--space-3);
		color: var(--color-heading);
	}
	.card {
		display: flow-root;
		max-width: var(--measure);
		min-width: 0;
		margin: 0 0 var(--space-4);
		padding: var(--space-4);
		background: var(--color-card);
		border: 1px solid var(--color-line);
		border-radius: var(--radius-card);
	}
	.card p {
		margin: 0 0 var(--space-3);
		color: var(--color-muted);
	}
	.card-legend {
		float: left;
		width: 100%;
		margin: 0;
		padding: 0;
	}
	.card-legend + * {
		clear: both;
	}
	.card-head {
		margin: 0 0 var(--space-3);
		padding-bottom: var(--space-1);
		border-bottom: 2px solid var(--color-accent);
		font-family: var(--font-display);
		font-weight: 700;
		font-size: 1.125rem;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		color: var(--color-heading);
	}
	.outline {
		font: inherit;
		font-weight: 700;
		padding: var(--space-2) var(--space-3);
		border: 1px solid var(--color-button);
		border-radius: var(--radius-card);
		background: transparent;
		color: var(--color-accent-text);
		cursor: pointer;
	}
	.segmented {
		display: inline-flex;
		max-width: 100%;
		border: 1px solid var(--color-line);
		border-radius: var(--radius-card);
		overflow: hidden;
	}
	.segmented label {
		position: relative;
		display: block;
		padding: 0;
	}
	.segmented label + label {
		border-left: 1px solid var(--color-line);
	}
	.segmented input {
		position: absolute;
		inset: 0;
		margin: 0;
		opacity: 0;
		cursor: pointer;
	}
	.segmented span {
		display: block;
		padding: var(--space-2) var(--space-4);
		font-weight: 600;
		color: var(--color-text);
	}
	.segmented input:checked + span {
		background: var(--color-button);
		color: #fff;
	}
	.segmented input:focus-visible + span {
		/* Inset double ring: contrasts with both the checked and unchecked state, and is not clipped. */
		outline: 2px solid transparent;
		outline-offset: -4px;
		box-shadow:
			inset 0 0 0 2px var(--color-card),
			inset 0 0 0 4px var(--color-heading);
	}
	.sources label,
	.race,
	.teams label {
		display: block;
		padding: var(--space-1) 0;
	}
	.race {
		font-weight: 600;
	}
	.teams label {
		break-inside: avoid;
	}
	.card .hint {
		margin: 0 0 var(--space-3);
		font-size: 0.875rem;
	}
	.teams-toggle summary {
		padding: var(--space-1) 0;
		cursor: pointer;
	}
	.teams-toggle[open] summary {
		margin-bottom: var(--space-2);
	}
	.teams-head {
		font-weight: 600;
	}
	@media (min-width: 40rem) {
		/* Columns, not a grid, so the alphabet runs down each column. */
		.teams {
			columns: 2;
			column-gap: var(--space-4);
		}
	}
</style>
