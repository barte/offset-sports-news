import { getContext, setContext } from 'svelte';
import type { GameDate } from '../core/game-date';
import {
	withCutoff,
	withFollowedTeam,
	withoutCutoff,
	withRacePicks,
	settingsAfterRefresh,
	withSourceEnabled,
	type Settings
} from '../core/settings';
import { onSettingsChanged, onSettingsRefresh, readSettings, writeSettings } from './storage';

export class SettingsState {
	current = $state<Settings | null>(null);
	readonly #getStorage: () => Storage | null;
	/** The last change couldn't be stored (e.g. storage blocked), so storage doesn't reflect it. */
	#unsaved = false;

	constructor(getStorage: () => Storage | null) {
		this.#getStorage = getStorage;
		this.current = readSettings(getStorage);
	}

	// If the write fails, the in-memory value is kept for this session: the user acted.
	setCutoff(leagueId: string, date: GameDate): void {
		this.current = withCutoff(this.current, leagueId, date);
		this.#save();
	}

	clearCutoff(leagueId: string): void {
		this.current = withoutCutoff(this.current, leagueId);
		this.#save();
	}

	setSourceEnabled(sourceId: string, enabled: boolean): void {
		this.current = withSourceEnabled(this.current, sourceId, enabled);
		this.#save();
	}

	setFollowedTeam(leagueId: string, abbrev: string, followed: boolean): void {
		this.current = withFollowedTeam(this.current, leagueId, abbrev, followed);
		this.#save();
	}

	setRacePicks(leagueId: string, on: boolean): void {
		this.current = withRacePicks(this.current, leagueId, on);
		this.#save();
	}

	#save(): void {
		this.#unsaved = !writeSettings(this.#getStorage, this.current);
	}

	/** Follows changes made in other tabs. Returns an unsubscribe function. */
	connect(target: EventTarget): () => void {
		const offChanged = onSettingsChanged(target, (settings) => {
			this.current = settings;
			// Another tab stored settings, so storage is the source of truth again.
			this.#unsaved = false;
		});
		// Re-read when a tab comes back (bfcache restore, tab switch): storage events can be missed.
		const offRefresh = onSettingsRefresh(target, () => {
			this.current = settingsAfterRefresh({
				current: this.current,
				stored: readSettings(this.#getStorage),
				unsaved: this.#unsaved,
				visible: typeof document === 'undefined' || document.visibilityState === 'visible'
			});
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
