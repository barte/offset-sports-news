import { getContext, setContext } from 'svelte';
import type { GameDate } from '../core/game-date';
import {
	withCutoff,
	withFollowedTeam,
	withoutCutoff,
	withRacePicks,
	withSourceEnabled,
	type Settings
} from '../core/settings';
import { onSettingsChanged, onSettingsRefresh, readSettings, writeSettings } from './storage';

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

	setSourceEnabled(sourceId: string, enabled: boolean): void {
		this.current = withSourceEnabled(this.current, sourceId, enabled);
		writeSettings(this.#getStorage, this.current);
	}

	setFollowedTeam(leagueId: string, abbrev: string, followed: boolean): void {
		this.current = withFollowedTeam(this.current, leagueId, abbrev, followed);
		writeSettings(this.#getStorage, this.current);
	}

	setRacePicks(leagueId: string, on: boolean): void {
		this.current = withRacePicks(this.current, leagueId, on);
		writeSettings(this.#getStorage, this.current);
	}

	/** Follows changes made in other tabs. Returns an unsubscribe function. */
	connect(target: EventTarget): () => void {
		const offChanged = onSettingsChanged(target, (settings) => {
			this.current = settings;
		});
		// Re-read when a tab comes back (bfcache restore, tab switch): storage events can be missed.
		const offRefresh = onSettingsRefresh(target, () => {
			if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
			this.current = readSettings(this.#getStorage);
		});
		return () => {
			offChanged();
			offRefresh();
		};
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
