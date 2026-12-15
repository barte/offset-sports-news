<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { GameDate } from '../core/game-date';
	import { getCutoffContext } from '../settings/cutoff-state.svelte';
	import OldCutoffNotice from './OldCutoffNotice.svelte';
	import SetCutoffPrompt from './SetCutoffPrompt.svelte';

	/**
	 * The one place a data page decides whether to show anything: no cutoff shows only the
	 * prompt, a cutoff older than the data window only the notice, and otherwise the content.
	 */
	let {
		heading,
		prompt,
		header,
		children
	}: {
		/** The page's visually hidden h1, shown once a cutoff is set. */
		heading: string;
		/** Replaces the default setup prompt. */
		prompt?: Snippet;
		/** Shown whenever a cutoff is set, also when it is too old. */
		header?: Snippet<[GameDate]>;
		/** The page content: only with a cutoff inside the data window. */
		children: Snippet<[GameDate]>;
	} = $props();

	const cutoffState = getCutoffContext();
</script>

{#if cutoffState.cutoff === null}
	{#if prompt}
		{@render prompt()}
	{:else}
		<SetCutoffPrompt />
	{/if}
{:else}
	<h1 class="visually-hidden">{heading}</h1>
	{@render header?.(cutoffState.cutoff)}
	{#if cutoffState.tooOld}
		<OldCutoffNotice />
	{:else}
		{@render children(cutoffState.cutoff)}
	{/if}
{/if}
