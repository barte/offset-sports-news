<script lang="ts">
	import { resolve } from '$app/paths';
	import { formatArticleTime, formatGameDate } from '../format';
	import { articleDayKey } from '../news/day-key';
	import type { NewsGroup } from '../news/group';
	import { NHL_SOURCES } from '../news/sources';
	import type { Article } from '../news/types';

	let { groups }: { groups: readonly NewsGroup[] } = $props();

	function sourceName(sourceId: string): string {
		return NHL_SOURCES.find((source) => source.id === sourceId)?.name ?? sourceId;
	}

	// Day files are keyed by the UTC date of the effective timestamp.
	function articleQuery(article: Article): string {
		const day = articleDayKey(article) ?? '';
		const query = new URLSearchParams({ day, id: article.id });
		return query.toString();
	}
</script>

{#if groups.length === 0}
	<p>No news before your cutoff yet. Run the data pipeline or move your cutoff forward.</p>
{:else}
	{#each groups as group (group.gameDate)}
		<section class="group">
			<h2>{formatGameDate(group.gameDate)}</h2>
			<ul class="card">
				{#each group.articles as article (article.id)}
					<li>
						<a class="title" href={resolve(`article/?${articleQuery(article)}`)}>{article.title}</a>
						<div class="meta">
							{sourceName(article.sourceId)} · {formatArticleTime(article.published)}
						</div>
						<p>{article.summary}</p>
					</li>
				{/each}
			</ul>
		</section>
	{/each}
{/if}

<style>
	.group {
		margin-bottom: var(--space-4);
	}
	h2 {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		margin: 0 0 var(--space-2);
		font-family: var(--font-display);
		font-weight: 700;
		font-size: 1rem;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--color-heading);
	}
	h2::after {
		content: '';
		flex: 1;
		height: 2px;
		background: var(--color-accent);
	}
	.card {
		list-style: none;
		margin: 0;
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
