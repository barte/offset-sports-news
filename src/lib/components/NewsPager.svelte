<script lang="ts">
	import { resolve } from '$app/paths';

	// Page 1 has no parameter, so its link is the plain News page.
	let { page, pageCount }: { page: number; pageCount: number } = $props();
</script>

{#if pageCount > 1}
	<nav aria-label="News pages">
		<span class="side">
			{#if page > 1}
				<a href={page - 1 === 1 ? resolve('/') : resolve(`/?page=${page - 1}`)}>
					<span aria-hidden="true">‹</span> Newer
				</a>
			{/if}
		</span>
		<span class="position">Page {page} of {pageCount}</span>
		<span class="side end">
			{#if page < pageCount}
				<a href={resolve(`/?page=${page + 1}`)}>Older <span aria-hidden="true">›</span></a>
			{/if}
		</span>
	</nav>
{/if}

<style>
	nav {
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: center;
		gap: var(--space-2);
		margin-bottom: var(--space-4);
	}
	.end {
		text-align: end;
	}
	.position {
		font-size: 0.85rem;
		color: var(--color-muted);
		white-space: nowrap;
	}
	a {
		display: inline-block;
		padding: var(--space-1) var(--space-3);
		border: 1px solid var(--color-line);
		border-radius: var(--radius-pill);
		background: var(--color-card);
		color: var(--color-accent-text);
		font-weight: 600;
		text-decoration: none;
		white-space: nowrap;
	}
</style>
