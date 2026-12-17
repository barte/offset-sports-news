<script lang="ts">
	import { resolve } from '$app/paths';
	import { formatArticleTime } from '../format';
	import { articleQuery } from '../news/article-link';
	import type { NewsGroup } from '../news/group';
	import SourceName from './SourceName.svelte';

	let { group }: { group: NewsGroup } = $props();
</script>

<ul class="card">
	{#each group.articles as article (article.id)}
		<li>
			<a class="title" href={resolve(`article/?${articleQuery(article, group.gameDate)}`)}>
				{article.title}
			</a>
			<div class="meta">
				<SourceName sourceId={article.sourceId} /> · {formatArticleTime(article.published)}
			</div>
			<p>{article.summary}</p>
		</li>
	{/each}
</ul>

<style>
	.card {
		list-style: none;
		margin: 0 0 var(--space-2);
		padding: 0;
		background: var(--color-card);
		border: 1px solid var(--color-line);
		border-radius: var(--radius-card);
	}
	li {
		padding: var(--space-3);
		min-width: 0;
	}
	li + li {
		border-top: 1px solid var(--color-line);
	}
	.title {
		font-family: var(--font-display);
		font-weight: 700;
		font-size: 1.15rem;
		line-height: 1.2;
		color: var(--color-heading);
		overflow-wrap: anywhere;
	}
	.meta {
		margin-top: var(--space-1);
		font-size: 0.85rem;
		color: var(--color-muted);
	}
	p {
		margin: var(--space-1) 0 0;
		max-width: var(--measure);
	}
</style>
