<script lang="ts">
	import { tick } from 'svelte';
	import { goto, snapshot } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page as appPage } from '$app/state';
	import NewsHero from '../lib/components/NewsHero.svelte';
	import NewsList from '../lib/components/NewsList.svelte';
	import NewsPager from '../lib/components/NewsPager.svelte';
	import OldCutoffNotice from '../lib/components/OldCutoffNotice.svelte';
	import SetCutoffPrompt from '../lib/components/SetCutoffPrompt.svelte';
	import StepButton from '../lib/components/StepButton.svelte';
	import type { GameDate } from '../lib/core/game-date';
	import { isOlderThanWindow } from '../lib/core/games';
	import { validGameDays } from '../lib/core/schedule-cutoff';
	import { nhl } from '../lib/leagues/nhl';
	import { formatGameDate, cutoffWindowText } from '../lib/format';
	import { dataUrl } from '../lib/news/data-url';
	import { groupByGameDay } from '../lib/news/group';
	import { fetchJson } from '../lib/news/load';
	import {
		NEWS_PAGE_SIZE,
		pageOfGroups,
		parsePageParam,
		restoreAction,
		shouldResetPage,
		type PageMemory
	} from '../lib/news/paging';
	import { daysToLoad, NEWS_DAYS_TO_LOAD, selectVisibleArticles } from '../lib/news/select';
	import { NHL_SOURCE_IDS } from '../lib/news/sources';
	import type { Article } from '../lib/news/types';
	import { isArticle, parseNewsIndex } from '../lib/news/validate';
	import { getCutoffContext } from '../lib/settings/cutoff-state.svelte';
	import { getSettingsContext } from '../lib/settings/settings-state.svelte';
	import { pageTitle } from '../lib/page-title';

	const settings = getSettingsContext();
	const cutoffState = getCutoffContext();

	let loaded = $state<Article[]>([]);
	let status = $state<'loading' | 'ready' | 'unavailable'>('loading');
	let requestCounter = 0;

	const tooOld = $derived(
		cutoffState.cutoff !== null && isOlderThanWindow(cutoffState.cutoff, cutoffState.today)
	);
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

	const groups = $derived(
		groupByGameDay(visible, validGameDays(cutoffState.schedule), nhl.timeZone)
	);

	const pageNumber = $derived(parsePageParam(appPage.url.searchParams.get('page')));
	const paged = $derived(pageOfGroups(groups, pageNumber, NEWS_PAGE_SIZE));

	function goToPageOne(): void {
		void goto(resolve('/'), { replace: true, reset: false });
	}

	// A cutoff change goes back to page 1. The first run only records the cutoff, so
	// arriving with ?page=N (including Back from an article) keeps that page.
	let seenCutoff: GameDate | null | undefined = undefined;
	$effect(() => {
		const cutoff = cutoffState.cutoff;
		if (shouldResetPage(seenCutoff, cutoff, appPage.url.searchParams.has('page'))) goToPageOne();
		seenCutoff = cutoff;
	});

	// Each history entry remembers the cutoff and scroll position it was left with. Coming
	// back with the same cutoff scrolls there once the list has loaded (the browser's own
	// restore runs while "Loading news…" is shown); a cutoff changed meanwhile means page 1.
	let pendingScroll = $state<number | null>(null);
	snapshot<PageMemory>({
		capture: () => ({ cutoff: cutoffState.cutoff, scrollY: window.scrollY }),
		restore: (saved) => {
			const action = restoreAction(saved, cutoffState.cutoff, appPage.url.searchParams.has('page'));
			if (action.kind === 'reset') goToPageOne();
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
		if (instantMs === null || tooOld || !cutoffState.scheduleDone) return;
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
</script>

<svelte:head><title>{pageTitle('News')}</title></svelte:head>

{#if cutoffState.cutoff !== null}
	<h1 class="visually-hidden">News</h1>
{/if}

{#if cutoffState.cutoff === null}
	<NewsHero panel><SetCutoffPrompt /></NewsHero>
{:else}
	<NewsHero>
		<div class="through">
			<div class="label">Watched through</div>
			<div class="date">{formatGameDate(cutoffState.cutoff)}</div>
		</div>
		<StepButton />
	</NewsHero>
	{#if tooOld}
		<OldCutoffNotice />
	{:else if !cutoffState.scheduleDone || status === 'loading'}
		<p>Loading news…</p>
	{:else if status === 'unavailable'}
		<p>News data isn't available right now.</p>
	{:else}
		<p class="window">{windowText}</p>
		<NewsList groups={paged.groups} page={paged.page} />
		<NewsPager page={paged.page} pageCount={paged.pageCount} />
	{/if}
{/if}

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
</style>
