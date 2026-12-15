<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import SetCutoffPrompt from '../../lib/components/SetCutoffPrompt.svelte';
	import SourceName from '../../lib/components/SourceName.svelte';
	import { formatArticleTime } from '../../lib/format';
	import { dataUrl } from '../../lib/data/data-url';
	import { fetchJson } from '../../lib/data/fetch-json';
	import { parsePageParam } from '../../lib/news/paging';
	import { findReadableArticle } from '../../lib/news/select';
	import { NHL_SOURCE_IDS, sourceName } from '../../lib/news/sources';
	import type { Article } from '../../lib/news/types';
	import { isDayKey } from '../../lib/news/validate';
	import { getCutoffContext } from '../../lib/settings/cutoff-state.svelte';
	import { createLatestRequest } from '../../lib/latest-request';
	import { pageTitle } from '../../lib/page-title';

	const cutoffState = getCutoffContext();

	const cutoff = $derived(cutoffState.cutoff);
	const day = $derived(page.url.searchParams.get('day'));
	const id = $derived(page.url.searchParams.get('id'));
	// The News page this article was opened from; a stale or bad value is clamped there.
	const newsPage = $derived(parsePageParam(page.url.searchParams.get('page')));

	let articles = $state<unknown[]>([]);
	let loadedDay = $state<string | null>(null);
	const latest = createLatestRequest();

	const cutoffInstant = $derived(cutoffState.result === null ? null : cutoffState.result.instant);
	const invalidQuery = $derived(id === null || id === '' || !isDayKey(day));
	const loading = $derived(!invalidQuery && (!cutoffState.scheduleDone || loadedDay !== day));

	// Always checked against the current cutoff, never once at load time.
	const article = $derived<Article | null>(
		cutoffInstant === null || invalidQuery || loading || id === null
			? null
			: findReadableArticle(articles as Article[], id, cutoffInstant, NHL_SOURCE_IDS)
	);

	const readOnName = $derived(article === null ? '' : sourceName(article.sourceId));
	const timeText = $derived(article === null ? '' : formatArticleTime(article.published));

	$effect(() => {
		if (cutoff === null || !isDayKey(day)) return;
		const requestedDay = day;
		const isCurrent = latest.begin();
		void fetchJson(dataUrl(`nhl/news/${requestedDay}.json`)).then((file) => {
			if (!isCurrent()) return;
			articles = Array.isArray(file) ? file : [];
			loadedDay = requestedDay;
		});
	});
</script>

<svelte:head>
	<!-- Only the cutoff-filtered article may name the tab: a hidden headline must not leak. -->
	<title>{pageTitle(cutoff !== null && article !== null ? article.title : 'Article')}</title>
</svelte:head>

{#if cutoff === null}
	<SetCutoffPrompt />
	<p><a href={resolve('/')}>Go to the start page</a></p>
{:else if loading}
	<p>Loading article…</p>
{:else if article === null}
	<p>This article isn't available for your cutoff.</p>
	<p>
		<a href={newsPage === 1 ? resolve('/') : resolve(`/?page=${newsPage}`)}>Back to news</a>
	</p>
{:else}
	<p class="back">
		<a href={newsPage === 1 ? resolve('/') : resolve(`/?page=${newsPage}`)}>‹ Back to news</a>
	</p>
	<article class="card">
		<h1>{article.title}</h1>
		<p class="meta"><SourceName sourceId={article.sourceId} /> · {timeText}</p>
		{#if article.contentHtml !== null}
			<p class="note">Links in the article open other sites, which may show spoilers.</p>
			<div class="content">
				<!-- The HTML was sanitized by the pipeline's allowlist before it was written to JSON. -->
				<!-- eslint-disable-next-line svelte/no-at-html-tags -->
				{@html article.contentHtml}
			</div>
		{:else}
			<p class="content">{article.summary}</p>
		{/if}
		{#if article.link.startsWith('https://')}
			<p class="read">
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
				<a class="button" href={article.link} target="_blank" rel="noopener noreferrer">
					Read on {readOnName}
				</a>
			</p>
			<p class="note">Opens the original site, which may show spoilers.</p>
		{/if}
	</article>
{/if}

<style>
	.back {
		margin: 0 0 var(--space-3);
		font-weight: 600;
	}
	.card {
		max-width: var(--measure);
		padding: var(--space-4);
		background: var(--color-card);
		border: 1px solid var(--color-line);
		border-radius: var(--radius-card);
		margin-bottom: var(--space-4);
		min-width: 0;
	}
	h1 {
		font-family: var(--font-display);
		font-weight: 700;
		font-size: 2rem;
		line-height: 1.15;
		margin: 0 0 var(--space-2);
		color: var(--color-heading);
		overflow-wrap: anywhere;
	}
	.meta,
	.note {
		font-size: 0.85rem;
		color: var(--color-muted);
		margin: 0 0 var(--space-3);
	}
	.content {
		font-size: 1.05rem;
		line-height: 1.65;
		overflow-wrap: anywhere;
	}
	.content :global(a) {
		color: var(--color-accent-text);
	}
	.content :global(img) {
		max-width: 100%;
		height: auto;
	}
	.read {
		margin: var(--space-4) 0 var(--space-2);
	}
	.button {
		display: inline-block;
		padding: var(--space-2) var(--space-4);
		border-radius: var(--radius-card);
		background: var(--color-button);
		color: var(--color-on-button);
		font-weight: 700;
		text-decoration: none;
	}
</style>
