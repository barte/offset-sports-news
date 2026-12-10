<script lang="ts">
	import { resolve } from '$app/paths';
	import favicon from '#lib/assets/favicon.svg';
	import '../lib/styles/global.css';
	import CutoffBanner from '../lib/components/CutoffBanner.svelte';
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
	<strong>Offset Sports News</strong>
	<nav>
		<a href={resolve('/')}>News</a>
		<a href={resolve('/results')}>Results</a>
		<a href={resolve('/standings')}>Standings</a>
		<a href={resolve('/settings')}>Settings</a>
	</nav>
</header>

<CutoffBanner />

<main>
	{@render children()}
</main>

<style>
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
