<script lang="ts">
	import NewsList from '../lib/components/NewsList.svelte';
	import OldCutoffNotice from '../lib/components/OldCutoffNotice.svelte';
	import SetCutoffPrompt from '../lib/components/SetCutoffPrompt.svelte';
	import { isOlderThanWindow } from '../lib/core/games';
	import { cutoffWindowText } from '../lib/format';
	import { dataUrl } from '../lib/news/data-url';
	import { fetchJson } from '../lib/news/load';
	import { daysToLoad, NEWS_DAYS_TO_LOAD, selectVisibleArticles } from '../lib/news/select';
	import type { Article } from '../lib/news/types';
	import { isArticle, parseNewsIndex } from '../lib/news/validate';
	import { getCutoffContext } from '../lib/settings/cutoff-state.svelte';
	import { getSettingsContext } from '../lib/settings/settings-state.svelte';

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
			: selectVisibleArticles(loaded, cutoffInstant, settings.current?.disabledSources ?? [])
	);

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

{#if cutoffState.cutoff === null}
	<SetCutoffPrompt />
{:else if tooOld}
	<OldCutoffNotice />
{:else if !cutoffState.scheduleDone || status === 'loading'}
	<p>Loading news…</p>
{:else if status === 'unavailable'}
	<p>News data isn't available right now.</p>
{:else}
	<p class="window">{windowText}</p>
	<NewsList articles={visible} />
{/if}

<style>
	.window {
		font-size: 0.85rem;
		color: #555;
	}
</style>
