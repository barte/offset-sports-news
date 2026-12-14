<script lang="ts">
	import type { Snippet } from 'svelte';
	import { isGameDate, type GameDate } from '../core/game-date';

	interface Props {
		value: GameDate | null;
		max: GameDate;
		onSave: (date: GameDate) => void;
		/** Extra buttons shown beside Save; they must be type="button" so they don't submit. */
		actions?: Snippet;
	}

	let { value, max, onSave, actions }: Props = $props();

	// null means "the user has not typed anything yet": show the saved value.
	let edited = $state<string | null>(null);
	const draft = $derived(edited ?? value ?? '');
	const valid = $derived(isGameDate(draft) && draft <= max);

	function save(event: SubmitEvent): void {
		event.preventDefault();
		if (isGameDate(draft) && draft <= max) {
			onSave(draft);
			edited = null;
		}
	}
</script>

<form class="picker" onsubmit={save}>
	<label>
		Last game day you have watched
		<input
			type="date"
			{max}
			value={draft}
			oninput={(event) => (edited = event.currentTarget.value)}
			required
		/>
	</label>
	<p class="hint">
		Game days use North American dates. Games played overnight in Europe count as the previous day.
	</p>
	<div class="actions">
		<button type="submit" disabled={!valid}>Save</button>
		{@render actions?.()}
	</div>
</form>

<style>
	.picker {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		max-width: 20rem;
	}

	label {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
		font-weight: 600;
	}

	/* Inherits its colour so it reads on the dark news hero and on page cards. */
	.hint {
		margin: 0;
		font-size: 0.875rem;
	}

	input,
	button {
		font: inherit;
		padding: var(--space-2) var(--space-3);
		border-radius: var(--radius-card);
	}

	input {
		border: 1px solid var(--color-line);
		background: var(--color-card);
		color: var(--color-text);
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-3);
	}

	button {
		/* Same 1px border as outline buttons, so buttons side by side have the same height. */
		border: 1px solid var(--color-button);
		background: var(--color-button);
		color: var(--color-on-button);
		font-weight: 700;
		cursor: pointer;
	}

	button:disabled {
		opacity: 0.55;
		cursor: not-allowed;
	}
</style>
