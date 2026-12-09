<script lang="ts">
	import SetCutoffPrompt from '../../lib/components/SetCutoffPrompt.svelte';
	import { getCutoffContext } from '../../lib/settings/cutoff-state.svelte';

	const cutoffState = getCutoffContext();
</script>

{#if cutoffState.cutoff === null}
	<SetCutoffPrompt />
{:else}
	<p>Coming soon</p>
{/if}
