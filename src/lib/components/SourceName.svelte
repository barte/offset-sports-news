<script lang="ts">
	import { findSource, sourceStyle } from '../news/sources';

	let { sourceId }: { sourceId: string } = $props();

	const source = $derived(findSource(sourceId));
	const style = $derived(sourceStyle(sourceId));
</script>

{#if source !== null && style !== null}
	<span class="source" {style}>{source.name}</span>
{:else}
	<span>{sourceId}</span>
{/if}

<style>
	.source {
		font-weight: 700;
		color: var(--source-light);
	}
	:global(:root[data-theme='dark']) .source {
		color: var(--source-dark);
	}
</style>
