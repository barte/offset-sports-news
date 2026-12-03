<script lang="ts">
	import { resolve } from '$app/paths';
	import { effectiveTimestamp } from '../core/article-time';
	import { formatArticleTime } from '../format';
	import { articleDayKey } from '../news/day-key';
	import { NHL_SOURCES } from '../news/sources';
	import type { Article } from '../news/types';

	let { articles }: { articles: readonly Article[] } = $props();

	function sourceName(sourceId: string): string {
		return NHL_SOURCES.find((source) => source.id === sourceId)?.name ?? sourceId;
	}

	function timeText(article: Article): string {
		const timestamp = effectiveTimestamp(article);
		return timestamp === null ? '' : formatArticleTime(timestamp.toISOString());
	}

	// Day files are keyed by the UTC date of the effective timestamp.
	function articleQuery(article: Article): string {
		const day = articleDayKey(article) ?? '';
		const query = new URLSearchParams({ day, id: article.id });
		return query.toString();
	}
</script>

{#if articles.length === 0}
	<p>No news before your cutoff yet. Run the data pipeline or move your cutoff forward.</p>
{:else}
	<ul class="news">
		{#each articles as article (article.id)}
			<li>
				<a href={resolve(`article/?${articleQuery(article)}`)}>{article.title}</a>
				<div class="meta">{sourceName(article.sourceId)} · {timeText(article)}</div>
				<p>{article.summary}</p>
			</li>
		{/each}
	</ul>
{/if}

<style>
	.news {
		list-style: none;
		padding: 0;
	}
	li {
		margin-bottom: 1.25rem;
	}
	.meta {
		font-size: 0.85rem;
		color: #555;
	}
	p {
		margin: 0.25rem 0 0;
	}
</style>
