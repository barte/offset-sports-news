<script lang="ts">
	import GamesToWatch from '../../lib/components/GamesToWatch.svelte';
	import OldCutoffNotice from '../../lib/components/OldCutoffNotice.svelte';
	import SetCutoffPrompt from '../../lib/components/SetCutoffPrompt.svelte';
	import UpcomingList from '../../lib/components/UpcomingList.svelte';
	import type { GameDate } from '../../lib/core/game-date';
	import {
		isBeyondGamesData,
		isOlderThanWindow,
		selectGameDay,
		selectUpcoming,
		upcomingDates,
		watchFileDates
	} from '../../lib/core/games';
	import { getWatchSettings } from '../../lib/core/settings';
	import { nhl } from '../../lib/leagues/nhl';
	import { gamesToWatch } from '../../lib/leagues/nhl-race';
	import type { GamesFile, StandingsSnapshot } from '../../lib/leagues/types';
	import {
		parseDateIndex,
		parseGamesFile,
		parseStandingsSnapshot
	} from '../../lib/leagues/validate';
	import { dataUrl } from '../../lib/news/data-url';
	import { fetchJson } from '../../lib/news/load';
	import { getCutoffContext } from '../../lib/settings/cutoff-state.svelte';
	import { getSettingsContext } from '../../lib/settings/settings-state.svelte';

	interface Loaded {
		cutoff: GameDate;
		nextGameDate: GameDate | null;
		/** The next game day's file; null when it is unknown, missing or invalid. */
		nextFile: GamesFile | null;
		standings: StandingsSnapshot | null;
		upcomingFiles: GamesFile[];
		upcomingOk: boolean;
	}

	const settings = getSettingsContext();
	const cutoffState = getCutoffContext();
	const tooOld = $derived(
		cutoffState.cutoff !== null && isOlderThanWindow(cutoffState.cutoff, cutoffState.today)
	);
	// Only once the schedule is known: before that the fallback cutoff has no next game day.
	const nextGameDate = $derived(
		cutoffState.scheduleDone ? (cutoffState.result?.nextGameDate ?? null) : null
	);

	let loaded = $state<Loaded | null>(null);
	let requestCounter = 0;

	$effect(() => {
		const cutoff = cutoffState.cutoff;
		const next = nextGameDate;
		if (cutoff === null || tooOld || !cutoffState.scheduleDone) return;
		const token = ++requestCounter;
		void load(token, cutoff, next);
	});

	async function loadFile(date: GameDate): Promise<GamesFile | null> {
		return parseGamesFile(await fetchJson<unknown>(dataUrl(`nhl/games/${date}.json`)), date);
	}

	async function load(token: number, cutoff: GameDate, next: GameDate | null): Promise<void> {
		const [indexValue, standingsValue] = await Promise.all([
			fetchJson<unknown>(dataUrl('nhl/games/index.json')),
			fetchJson<unknown>(dataUrl(`nhl/standings/${cutoff}.json`))
		]);
		if (token !== requestCounter) return;
		const index = parseDateIndex(indexValue);
		const dates = watchFileDates(index, cutoff, next);
		const files = await Promise.all(dates.map(loadFile));
		if (token !== requestCounter) return;
		const byDate = new Map(dates.map((date, i) => [date, files[i]]));
		const inRange = upcomingDates(index, cutoff).map((date) => byDate.get(date) ?? null);
		loaded = {
			cutoff,
			nextGameDate: next,
			nextFile: next === null ? null : (byDate.get(next) ?? null),
			standings: parseStandingsSnapshot(standingsValue, cutoff),
			upcomingFiles: inRange.filter((file): file is GamesFile => file !== null),
			upcomingOk: index !== null && inRange.every((file) => file !== null)
		};
	}

	// Nothing is shown until the data was loaded for the current cutoff and next game day.
	const ready = $derived(
		loaded !== null &&
			cutoffState.scheduleDone &&
			loaded.cutoff === cutoffState.cutoff &&
			loaded.nextGameDate === nextGameDate
			? loaded
			: null
	);
	function nextDay(data: Loaded): Parameters<typeof gamesToWatch>[0]['day'] {
		if (data.nextFile !== null) return selectGameDay(data.nextFile);
		const next = data.nextGameDate;
		// A long break: the pipeline only writes games up to a week ahead, so the file can't exist yet.
		return next !== null && isBeyondGamesData(next, cutoffState.today)
			? { kind: 'notYetPublished' }
			: null;
	}

	// Derived from the current settings, so changes (also from another tab) apply at once.
	const picks = $derived(
		ready === null
			? null
			: gamesToWatch({
					day: nextDay(ready),
					standings: ready.standings,
					...getWatchSettings(settings.current, nhl.id),
					seasonGames: nhl.regularSeasonGames
				})
	);
	const followed = $derived(getWatchSettings(settings.current, nhl.id).followedTeams);
	const upcoming = $derived(
		ready === null ? [] : selectUpcoming(ready.upcomingFiles, ready.cutoff)
	);
</script>

{#if cutoffState.cutoff === null}
	<SetCutoffPrompt />
{:else if tooOld}
	<OldCutoffNotice />
{:else if ready === null || picks === null}
	<p>Loading games…</p>
{:else}
	<GamesToWatch day={ready.nextGameDate} result={picks} {followed} />
	<h2 class="card-head"><span>Upcoming</span></h2>
	{#if ready.upcomingOk}
		<UpcomingList days={upcoming} />
	{:else}
		<p>Upcoming games aren't available right now.</p>
	{/if}
{/if}

<style>
	.card-head {
		display: flex;
		justify-content: space-between;
		gap: var(--space-2);
		margin: var(--space-5) 0 var(--space-3);
		padding-bottom: var(--space-1);
		border-bottom: 2px solid var(--color-accent);
		font-family: var(--font-display);
		font-weight: 700;
		font-size: 1.125rem;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		color: var(--color-heading);
	}
</style>
