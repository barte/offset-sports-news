<script lang="ts">
	import { resolve } from '$app/paths';
	import CutoffPicker from '../lib/components/CutoffPicker.svelte';
	import NewsList from '../lib/components/NewsList.svelte';
	import { todayInTimeZone, type GameDate } from '../lib/core/game-date';
	import { cutoffFor } from '../lib/core/schedule-cutoff';
	import { getCutoffGameDate } from '../lib/core/settings';
	import { formatArticleTime, formatGameDate } from '../lib/format';
	import { nhl } from '../lib/leagues/nhl';
	import { dataUrl } from '../lib/news/data-url';
	import { fetchJson } from '../lib/news/load';
	import { daysToLoad, NEWS_DAYS_TO_LOAD, selectVisibleArticles } from '../lib/news/select';
	import type { Article, ScheduleFile } from '../lib/news/types';
	import { isArticle, parseNewsIndex } from '../lib/news/validate';
	import { getSettingsContext } from '../lib/settings/settings-state.svelte';

	const settings = getSettingsContext();

	const today = $derived(todayInTimeZone(new Date(), nhl.timeZone));
	const cutoff = $derived(getCutoffGameDate(settings.current, nhl.id, today));

	let schedule = $state<ScheduleFile | null>(null);
	let scheduleDone = $state(false);
	let loaded = $state<Article[]>([]);
	let status = $state<'loading' | 'ready' | 'unavailable'>('loading');
	let requestCounter = 0;

	// cutoffFor validates the schedule and falls back conservatively when it is null.
	const cutoffResult = $derived(cutoff === null ? null : cutoffFor(cutoff, schedule));
	const cutoffInstant = $derived(cutoffResult === null ? null : cutoffResult.instant);
	const windowText = $derived.by(() => {
		if (cutoffResult === null) return '';
		const local = formatArticleTime(cutoffResult.instant.toISOString());
		return cutoffResult.nextGameDate === null
			? `Game dates follow North American time, so news is shown until ${local} your time.`
			: `Game dates follow North American time, so news is shown until the first game of ${formatGameDate(cutoffResult.nextGameDate)} starts (${local} your time).`;
	});
	const instantMs = $derived(cutoffInstant === null ? null : cutoffInstant.getTime());

	// Always filtered from the current settings, never once at load time.
	const visible = $derived(
		cutoffInstant === null
			? []
			: selectVisibleArticles(loaded, cutoffInstant, settings.current?.disabledSources ?? [])
	);

	$effect(() => {
		void fetchJson<ScheduleFile>(dataUrl('nhl/schedule.json')).then((file) => {
			schedule = file;
			scheduleDone = true;
		});
	});

	$effect(() => {
		// Wait for the schedule so the list never renders against the looser fallback instant.
		if (instantMs === null || !scheduleDone) return;
		const token = ++requestCounter;
		status = 'loading';
		void loadNews(token, new Date(instantMs));
	});

	async function loadNews(token: number, instant: Date): Promise<void> {
		const index = parseNewsIndex(await fetchJson<unknown>(dataUrl('nhl/news/index.json')));
		if (token !== requestCounter) return;
		if (index === null) {
			loaded = [];
			status = 'unavailable';
			return;
		}
		const days = daysToLoad(index, instant, NEWS_DAYS_TO_LOAD);
		const files = await Promise.all(
			days.map((day) => fetchJson<unknown>(dataUrl(`nhl/news/${day}.json`)))
		);
		if (token !== requestCounter) return;
		loaded = files.flatMap((file) => (Array.isArray(file) ? file.filter(isArticle) : []));
		status = 'ready';
	}

	function saveCutoff(date: GameDate): void {
		settings.setCutoff(nhl.id, date);
	}
</script>

{#if cutoff === null}
	<h1>Set your spoiler cutoff</h1>
	<p>
		This site shows {nhl.name} content only up to the game day you have watched. Pick that day to get
		started.
	</p>
	<CutoffPicker value={null} max={today} onSave={saveCutoff} />
{:else}
	<p class="banner">
		Showing {nhl.name} content up to the games of {formatGameDate(cutoff)}
		<a href={resolve('/settings')}>Change</a>
	</p>
	{#if scheduleDone}
		<p class="window">{windowText}</p>
	{/if}
	{#if !scheduleDone || status === 'loading'}
		<p>Loading news…</p>
	{:else if status === 'unavailable'}
		<p>News data isn't available right now.</p>
	{:else}
		<NewsList articles={visible} />
	{/if}
{/if}

<style>
	.banner {
		padding: 0.5rem 0.75rem;
		background: #eef;
		border-radius: 0.25rem;
	}
	.window {
		font-size: 0.85rem;
		color: #555;
	}
</style>
