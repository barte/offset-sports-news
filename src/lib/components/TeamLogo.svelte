<script lang="ts">
	import { logoPath } from '../leagues/logos';
	import { nhl } from '../leagues/nhl';
	import { dataUrl } from '../news/data-url';
	import { getThemeContext } from '../settings/theme-state.svelte';

	let { abbrev, size = 22 }: { abbrev: string; size?: number } = $props();

	const theme = getThemeContext();

	const path = $derived(logoPath(nhl.id, abbrev, theme.resolved));
	const src = $derived(path === null ? null : dataUrl(path));
	// Remembering the failed src (not a boolean) resets the error when abbrev or theme changes.
	let failedSrc = $state<string | null>(null);
	const showBadge = $derived(src === null || failedSrc === src);
</script>

{#if showBadge}
	<span
		class="badge"
		style:width="{size}px"
		style:height="{size}px"
		style:font-size="{size * 0.4}px"
		aria-hidden="true"
	>
		{abbrev}
	</span>
{:else}
	<img
		{src}
		alt=""
		width={size * 1.5}
		height={size}
		loading="lazy"
		decoding="async"
		onerror={() => (failedSrc = src)}
	/>
{/if}

<style>
	img {
		object-fit: contain;
		flex: none;
	}

	.badge {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex: none;
		box-sizing: border-box;
		border: 1px solid var(--color-line);
		border-radius: 50%;
		font-family: var(--font-display);
		font-weight: 700;
		color: var(--color-muted);
		line-height: 1;
		overflow: hidden;
	}
</style>
