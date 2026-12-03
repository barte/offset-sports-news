<script lang="ts">
	import { resolve } from '$app/paths';
	import favicon from '#lib/assets/favicon.svg';
	import { SettingsState, setSettingsContext } from '../lib/settings/settings-state.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const settings = new SettingsState(() => window.localStorage);
	setSettingsContext(settings);

	$effect(() => settings.connect(window));
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<header>
	<strong>Offset Sports News</strong>
	<nav>
		<a href={resolve('/')}>News</a>
		<a href={resolve('/settings')}>Settings</a>
	</nav>
</header>

<main>
	{@render children()}
</main>

<style>
	:global(body) {
		margin: 0;
		font-family: system-ui, sans-serif;
		line-height: 1.5;
	}

	header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem 1rem;
		padding: 0.75rem 1rem;
		border-bottom: 1px solid #ccc;
	}

	nav {
		display: flex;
		gap: 1rem;
	}

	main {
		max-width: 40rem;
		margin: 0 auto;
		padding: 1rem;
	}
</style>
