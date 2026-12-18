<script lang="ts">
	import { tick } from 'svelte';
	import { goto, snapshot } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page as appPage } from '$app/state';
	import NewsHero from '../lib/components/NewsHero.svelte';
	import NewsList from '../lib/components/NewsList.svelte';
	import DayNav from '../lib/components/DayNav.svelte';
	import CutoffGate from '../lib/components/CutoffGate.svelte';
	import SetCutoffPrompt from '../lib/components/SetCutoffPrompt.svelte';
	import StepButton from '../lib/components/StepButton.svelte';
	import type { GameDate } from '../lib/core/game-date';
	import { nhl } from '../lib/leagues/nhl';
	import { formatGameDate, cutoffWindowText } from '../lib/format';
	import { dataUrl } from '../lib/data/data-url';
	import { groupByGameDay } from '../lib/news/group';
	import { fetchJson } from '../lib/data/fetch-json';
	import { pickNewsDay } from '../lib/news/news-day';
	import { restoreAction, shouldResetDay, type PageMemory } from '../lib/news/page-memory';
	import { daysToLoad, NEWS_DAYS_TO_LOAD, selectVisibleArticles } from '../lib/news/select';
	import { NHL_SOURCE_IDS } from '../lib/news/sources';
	import type { Article } from '../lib/news/types';
	import { isArticle, parseNewsIndex } from '../lib/news/validate';
	import { getCutoffContext } from '../lib/settings/cutoff-state.svelte';
	import { getSettingsContext } from '../lib/settings/settings-state.svelte';
	import { createLatestRequest } from '../lib/latest-request';
	import { pageTitle } from '../lib/page-title';

	const settings = getSettingsContext();
	const cutoffState = getCutoffContext();

	let loaded = $state<Article[]>([]);
	let status = $state<'loading' | 'ready' | 'unavailable'>('loading');
	const latest = createLatestRequest();

	const cutoffInstant = $derived(cutoffState.result === null ? null : cutoffState.result.instant);
	const windowText = $derived(
		cutoffState.cutoff === null || cutoffState.result === null
			? ''
			: cutoffWindowText(cutoffState.cutoff, cutoffState.result)
	);
	const instantMs = $derived(cutoffInstant === null ? null : cutoffInstant.getTime());

	// Always filtered from the current settings, never once at load time.
	const visible = $derived(
		cutoffInstant === null
			? []
			: selectVisibleArticles(
					loaded,
					cutoffInstant,
					settings.current?.disabledSources ?? [],
					NHL_SOURCE_IDS
				)
	);

	const groups = $derived(groupByGameDay(visible, cutoffState.gameDays, nhl.timeZone));

	// Only visible days can be picked, so ?date= never shows anything past the cutoff.
	const day = $derived(pickNewsDay(groups, appPage.url.searchParams.get('date')));

	// `reset` scrolls to the top. A cutoff change keeps focus on the step button (false);
	// coming Back to an entry left with another cutoff must not keep its old scroll (true).
	function goToNewestDay(reset: boolean): void {
		void goto(resolve('/'), { replace: true, reset });
	}

	// A cutoff change goes back to the newest day. The first run only records the cutoff,
	// so arriving with ?date= (including Back from an article) keeps that day.
	let seenCutoff: GameDate | null | undefined = undefined;
	$effect(() => {
		const cutoff = cutoffState.cutoff;
		if (shouldResetDay(seenCutoff, cutoff, appPage.url.searchParams.has('date')))
			goToNewestDay(false);
		seenCutoff = cutoff;
	});

	// Each history entry remembers the cutoff and scroll position it was left with. Coming
	// back with the same cutoff scrolls there once the list has loaded (the browser's own
	// restore runs while "Loading news…" is shown); a cutoff changed meanwhile means the
	// newest day.
	let pendingScroll = $state<number | null>(null);
	snapshot<PageMemory>({
		capture: () => ({ cutoff: cutoffState.cutoff, scrollY: window.scrollY }),
		restore: (saved) => {
			const action = restoreAction(saved, cutoffState.cutoff, appPage.url.searchParams.has('date'));
			if (action.kind === 'reset') goToNewestDay(true);
			else if (action.kind === 'scroll') pendingScroll = action.y;
		}
	});
	$effect(() => {
		if (pendingScroll === null || status === 'loading') return;
		const y = pendingScroll;
		pendingScroll = null;
		if (status === 'ready') void tick().then(() => window.scrollTo(0, y));
	});

	$effect(() => {
		// Wait for the schedule so the list never renders against the looser fallback instant.
		if (instantMs === null || cutoffState.tooOld || !cutoffState.scheduleDone) return;
		const isCurrent = latest.begin();
		status = 'loading';
		void loadNews(isCurrent, new Date(instantMs));
	});

	async function loadNews(isCurrent: () => boolean, instant: Date): Promise<void> {
		const index = parseNewsIndex(await fetchJson(dataUrl('nhl/news/index.json')));
		if (!isCurrent()) return;
		if (index === null) {
			loaded = [];
			status = 'unavailable';
			return;
		}
		const days = daysToLoad(index, instant, NEWS_DAYS_TO_LOAD);
		const files = await Promise.all(days.map((day) => fetchJson(dataUrl(`nhl/news/${day}.json`))));
		if (!isCurrent()) return;
		loaded = files.flatMap((file) => (Array.isArray(file) ? file.filter(isArticle) : []));
		status = 'ready';
	}
</script>

<svelte:head><title>{pageTitle('News')}</title></svelte:head>

<CutoffGate heading="News">
	{#snippet prompt()}
		<NewsHero panel><SetCutoffPrompt /></NewsHero>
	{/snippet}
	{#snippet header(cutoff: GameDate)}
		<NewsHero>
			<div class="through">
				<div class="label">Watched through</div>
				<div class="date">{formatGameDate(cutoff)}</div>
			</div>
			<StepButton />
		</NewsHero>
	{/snippet}
	{#if !cutoffState.scheduleDone || status === 'loading'}
		<p>Loading news…</p>
	{:else if status === 'unavailable'}
		<p>News data isn't available right now.</p>
	{:else}
		<p class="window">{windowText}</p>
		{#if day === null}
			<p>No news up to your game day yet.</p>
		{:else}
			<h2 class="card-head day-head">
				<span>News</span><span>{formatGameDate(day.group.gameDate)}</span>
			</h2>
			<DayNav earlier={day.earlier} later={day.later} label="News days" path="/" />
			<NewsList group={day.group} />
			<DayNav earlier={day.earlier} later={day.later} label="News days, end of list" path="/" />
		{/if}
	{/if}
</CutoffGate>

<style>
	.label {
		font-size: 0.7rem;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		font-weight: 700;
		color: var(--color-on-bar-muted);
	}
	.date {
		font-family: var(--font-display);
		font-weight: 700;
		font-size: 1.6rem;
		line-height: 1.15;
	}
	.window {
		font-size: 0.85rem;
		color: var(--color-muted);
	}
	.day-head {
		display: flex;
		justify-content: space-between;
		gap: var(--space-2);
		margin: var(--space-4) 0 var(--space-3);
	}
</style>
