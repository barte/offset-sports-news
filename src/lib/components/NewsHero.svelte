<script lang="ts">
	import type { Snippet } from 'svelte';
	import heroUrl from '../assets/hero.jpg';

	let { children }: { children: Snippet } = $props();
</script>

<section class="hero">
	<img src={heroUrl} alt="" />
	<div class="shade"></div>
	<div class="content">{@render children()}</div>
</section>

<style>
	.hero {
		position: relative;
		overflow: hidden;
		min-height: 8rem;
		display: flex;
		align-items: flex-end;
		border-radius: calc(var(--radius-card) * 1.25);
		background: #050b16;
		color: #fff;
		color-scheme: dark;
		margin-bottom: var(--space-3);
	}
	.hero :global(h1) {
		color: #fff;
	}
	.hero :global(p) {
		color: var(--color-on-bar-muted);
	}
	img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: center 40%;
		filter: grayscale(1) contrast(1.1);
		opacity: 0.35;
	}
	.shade {
		position: absolute;
		inset: 0;
		background: linear-gradient(0deg, rgba(5, 11, 22, 0.95) 0%, rgba(5, 11, 22, 0.2) 100%);
	}
	.content {
		position: relative;
		width: 100%;
		min-width: 0;
		padding: var(--space-5) var(--space-4) var(--space-3);
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: flex-end;
		gap: var(--space-3);
	}
</style>
