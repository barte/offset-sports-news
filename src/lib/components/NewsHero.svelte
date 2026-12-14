<script lang="ts">
	import type { Snippet } from 'svelte';
	import heroUrl from '../assets/hero.jpg';

	/** panel: put the content on a dark panel, for longer content such as a form. */
	let { children, panel = false }: { children: Snippet; panel?: boolean } = $props();
</script>

<section class="hero">
	<img src={heroUrl} alt="" />
	<div class="shade"></div>
	<div class="content" class:panel>{@render children()}</div>
</section>

<style>
	.hero {
		position: relative;
		overflow: hidden;
		min-height: 18rem;
		display: flex;
		align-items: flex-start;
		border-radius: calc(var(--radius-card) * 1.25);
		/* The hero is dark in both themes (it sits on a photo): one navy for its base, shades and panel. */
		--hero-shade-rgb: 5, 11, 22;
		background: rgb(var(--hero-shade-rgb));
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
	.hero :global(a:focus-visible),
	.hero :global(button:focus-visible),
	.hero :global(input:focus-visible) {
		outline-color: var(--color-on-bar);
	}
	.hero :global(input) {
		background: rgba(255, 255, 255, 0.08);
		color: #fff;
		border-color: var(--color-on-bar-muted);
	}
	@media (max-width: 40rem) {
		.hero :global(button) {
			white-space: normal;
			text-align: left;
		}
	}
	img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: center 36%;
		filter: grayscale(1) contrast(1.05);
	}
	/* The photo's top-left corner is dark; a soft corner shade keeps the text
	   readable while the lit ice, spray and shadows stay at full strength. */
	.shade {
		position: absolute;
		inset: 0;
		background: radial-gradient(
			ellipse 60% 90% at 0% 0%,
			rgba(var(--hero-shade-rgb), 0.85) 0%,
			rgba(var(--hero-shade-rgb), 0.5) 45%,
			rgba(var(--hero-shade-rgb), 0) 75%
		);
	}
	.content {
		position: relative;
		width: 100%;
		min-width: 0;
		padding: var(--space-4);
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: flex-start;
		gap: var(--space-3);
		text-shadow: 0 1px 3px rgba(var(--hero-shade-rgb), 0.6);
	}
	.content.panel {
		display: block;
		width: auto;
		max-width: 30rem;
		margin: var(--space-4);
		background: rgba(var(--hero-shade-rgb), 0.82);
		border-radius: var(--radius-card);
	}
	@media (max-width: 40rem) {
		.hero {
			min-height: 15rem;
		}
		.content.panel {
			margin: var(--space-3);
			padding: var(--space-3);
		}
		/* On a narrow hero the text spans the bright spray, so fade from the top. */
		.shade {
			background: linear-gradient(
				180deg,
				rgba(var(--hero-shade-rgb), 0.88) 0%,
				rgba(var(--hero-shade-rgb), 0.72) 45%,
				rgba(var(--hero-shade-rgb), 0) 80%
			);
		}
	}
</style>
