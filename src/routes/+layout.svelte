<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import favicon from '../lib/assets/favicon.svg';
	import '../lib/styles/global.css';
	import { isCurrentPath, isNewsRoot, NAV_ITEMS } from '../lib/nav';
	import CutoffBanner from '../lib/components/CutoffBanner.svelte';
	import TabBar from '../lib/components/TabBar.svelte';
	import { nhl } from '../lib/leagues/nhl';
	import { CutoffState, setCutoffContext } from '../lib/settings/cutoff-state.svelte';
	import { SettingsState, setSettingsContext } from '../lib/settings/settings-state.svelte';
	import { ThemeState, setThemeContext } from '../lib/settings/theme-state.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const settings = new SettingsState(() => window.localStorage);
	setSettingsContext(settings);

	const theme = new ThemeState(
		() => window.localStorage,
		() => window.matchMedia('(prefers-color-scheme: dark)')
	);
	setThemeContext(theme);

	const cutoffState = new CutoffState(settings, nhl, () => Date.now());
	setCutoffContext(cutoffState);

	$effect(() => settings.connect(window));
	$effect(() => theme.connect(window));
	$effect(() => {
		void cutoffState.loadSchedule();
	});
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<header>
	<div class="inner">
		<a class="brand" href={resolve('/')}>Offset <span>Sports</span> News</a>
		<nav aria-label="Main">
			{#each NAV_ITEMS as item (item.path)}
				{@const current = isCurrentPath(page.url.pathname, resolve(item.path), resolve('/'))}
				<a href={resolve(item.path)} class:current aria-current={current ? 'page' : undefined}>
					{item.label}
				</a>
			{/each}
		</nav>
	</div>
</header>

{#if !isNewsRoot(page.url.pathname, resolve('/'))}
	<CutoffBanner />
{/if}

<main>
	{@render children()}
</main>

<TabBar />

<style>
	header {
		background: var(--color-bar);
	}

	.inner {
		display: flex;
		align-items: stretch;
		justify-content: space-between;
		gap: var(--space-2) var(--space-4);
		max-width: var(--container);
		margin: 0 auto;
		padding: 0 var(--space-4);
		box-sizing: border-box;
	}

	.brand {
		align-self: center;
		padding: var(--space-3) 0;
		color: var(--color-on-bar);
		font-family: var(--font-display);
		font-weight: 700;
		font-size: 1.5rem;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		text-decoration: none;
	}

	.brand span {
		color: var(--color-brand-accent);
	}

	header a:focus-visible {
		outline-color: var(--color-on-bar);
	}

	nav {
		display: flex;
		gap: var(--space-4);
	}

	nav a {
		display: flex;
		align-items: center;
		border-bottom: 3px solid transparent;
		color: var(--color-on-bar-muted);
		font-weight: 600;
		text-decoration: none;
	}

	nav a.current {
		color: var(--color-on-bar);
		border-bottom-color: var(--color-accent);
	}

	main {
		max-width: var(--container);
		margin: 0 auto;
		padding: var(--space-4);
		box-sizing: border-box;
	}

	@media (max-width: 40rem) {
		nav {
			display: none;
		}

		main {
			padding-bottom: calc(var(--tabbar-height) + env(safe-area-inset-bottom) + var(--space-4));
		}
	}
</style>
