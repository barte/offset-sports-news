<script lang="ts">
	import { findSource, sourceStyle } from '../news/sources';

	let { sourceId }: { sourceId: string } = $props();

	const source = $derived(findSource(sourceId));
</script>

{#if source !== null}
	<span class="source" style={sourceStyle(source)}>{source.name}</span>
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
