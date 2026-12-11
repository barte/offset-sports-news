<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { isCurrentPath, NAV_ITEMS } from '../nav';
	import NavIcon from './NavIcon.svelte';
</script>

<nav aria-label="Main">
	{#each NAV_ITEMS as item (item.path)}
		{@const current = isCurrentPath(page.url.pathname, resolve(item.path), resolve('/'))}
		<a href={resolve(item.path)} class:current aria-current={current ? 'page' : undefined}>
			<NavIcon name={item.icon} />
			<span>{item.label}</span>
		</a>
	{/each}
</nav>

<style>
	nav {
		display: none;
	}

	@media (max-width: 40rem) {
		nav {
			position: fixed;
			inset: auto 0 0 0;
			z-index: 10;
			display: flex;
			height: calc(var(--tabbar-height) + env(safe-area-inset-bottom));
			padding-bottom: env(safe-area-inset-bottom);
			box-sizing: border-box;
			background: var(--color-bar);
			border-top: 1px solid var(--color-line);
		}
	}

	a {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 2px;
		color: var(--color-on-bar-muted);
		font-size: 0.7rem;
		font-weight: 600;
		text-decoration: none;
	}

	a:focus-visible {
		outline-color: var(--color-on-bar);
	}

	a.current {
		color: var(--color-on-bar);
	}

	a.current :global(svg) {
		color: var(--color-accent);
	}
</style>
