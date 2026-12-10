<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import SetCutoffPrompt from '../../lib/components/SetCutoffPrompt.svelte';
	import { formatArticleTime } from '../../lib/format';
	import { dataUrl } from '../../lib/news/data-url';
	import { fetchJson } from '../../lib/news/load';
	import { findReadableArticle } from '../../lib/news/select';
	import { NHL_SOURCES } from '../../lib/news/sources';
	import type { Article } from '../../lib/news/types';
	import { isDayKey } from '../../lib/news/validate';
	import { getCutoffContext } from '../../lib/settings/cutoff-state.svelte';

	const cutoffState = getCutoffContext();

	const cutoff = $derived(cutoffState.cutoff);
	const day = $derived(page.url.searchParams.get('day'));
	const id = $derived(page.url.searchParams.get('id'));

	let articles = $state<unknown[]>([]);
	let loadedDay = $state<string | null>(null);
	let requestCounter = 0;

	const cutoffInstant = $derived(cutoffState.result === null ? null : cutoffState.result.instant);
	const invalidQuery = $derived(id === null || id === '' || !isDayKey(day));
	const loading = $derived(!invalidQuery && (!cutoffState.scheduleDone || loadedDay !== day));

	// Always checked against the current cutoff, never once at load time.
	const article = $derived<Article | null>(
		cutoffInstant === null || invalidQuery || loading || id === null
			? null
			: findReadableArticle(articles as Article[], id, cutoffInstant)
	);

	const sourceName = $derived(
		article === null
			? ''
			: (NHL_SOURCES.find((source) => source.id === article.sourceId)?.name ?? article.sourceId)
	);
	const timeText = $derived(article === null ? '' : formatArticleTime(article.published));

	$effect(() => {
		if (cutoff === null || !isDayKey(day)) return;
		const requestedDay = day;
		const token = ++requestCounter;
		void fetchJson<unknown>(dataUrl(`nhl/news/${requestedDay}.json`)).then((file) => {
			if (token !== requestCounter) return;
			articles = Array.isArray(file) ? file : [];
			loadedDay = requestedDay;
		});
	});
</script>

{#if cutoff === null}
	<SetCutoffPrompt />
	<p><a href={resolve('/')}>Go to the start page</a></p>
{:else if loading}
	<p>Loading article…</p>
{:else if article === null}
	<p>This article isn't available for your cutoff.</p>
	<p><a href={resolve('/')}>Back to news</a></p>
{:else}
	<article>
		<h1>{article.title}</h1>
		<p class="meta">{sourceName} · {timeText}</p>
		{#if article.contentHtml !== null}
			<p class="note">Links in the article open other sites, which may show newer scores.</p>
			<div class="content">
				<!-- The HTML was sanitized by the pipeline's allowlist before it was written to JSON. -->
				<!-- eslint-disable-next-line svelte/no-at-html-tags -->
				{@html article.contentHtml}
			</div>
		{:else}
			<p>{article.summary}</p>
		{/if}
		{#if article.link.startsWith('https://')}
			<p>
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
				<a href={article.link} target="_blank" rel="noopener noreferrer">Read on {sourceName}</a>
			</p>
			<p class="note">Opens the original site, which may show newer scores.</p>
		{/if}
	</article>
	<p><a href={resolve('/')}>Back to news</a></p>
{/if}

<style>
	.meta,
	.note {
		font-size: 0.85rem;
		color: #555;
	}
	.content {
		overflow-wrap: anywhere;
	}
	.content :global(img) {
		max-width: 100%;
		height: auto;
	}
</style>
