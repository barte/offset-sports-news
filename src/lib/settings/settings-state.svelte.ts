import { getContext, setContext } from 'svelte';
import type { GameDate } from '../core/game-date';
import { withCutoff, withoutCutoff, type Settings } from '../core/settings';
import { onSettingsChanged, readSettings, writeSettings } from './storage';

export class SettingsState {
	current = $state<Settings | null>(null);
	readonly #getStorage: () => Storage | null;

	constructor(getStorage: () => Storage | null) {
		this.#getStorage = getStorage;
		this.current = readSettings(getStorage);
	}

	// If the write fails, the in-memory value is kept for this session: the user acted.
	setCutoff(leagueId: string, date: GameDate): void {
		this.current = withCutoff(this.current, leagueId, date);
		writeSettings(this.#getStorage, this.current);
	}

	clearCutoff(leagueId: string): void {
		this.current = withoutCutoff(this.current, leagueId);
		writeSettings(this.#getStorage, this.current);
	}

	/** Follows changes made in other tabs. Returns an unsubscribe function. */
	connect(target: EventTarget): () => void {
		return onSettingsChanged(target, (settings) => {
			this.current = settings;
		});
	}
}

const CONTEXT_KEY = Symbol('settings-state');

export function setSettingsContext(state: SettingsState): void {
	setContext(CONTEXT_KEY, state);
}

export function getSettingsContext(): SettingsState {
	const state = getContext<SettingsState | undefined>(CONTEXT_KEY);
	if (!state)
		throw new Error('Settings context is not set. Call setSettingsContext in a parent component.');
	return state;
}
