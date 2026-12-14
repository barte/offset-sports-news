import { getContext, setContext } from 'svelte';
import type { GameDate } from '../core/game-date';
import { afterRefresh } from '../core/refresh';
import {
	serializeSettings,
	withCutoff,
	withFollowedTeam,
	withoutCutoff,
	withRacePicks,
	withSourceEnabled,
	type Settings
} from '../core/settings';
import { onSettingsChanged, onSettingsRefresh, readSettings, writeSettings } from './storage';

/** Freezes a plain JSON-like value and everything inside it, so it can't be changed in place. */
function deepFreeze<T>(value: T): T {
	if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
		for (const child of Object.values(value)) deepFreeze(child);
		Object.freeze(value);
	}
	return value;
}

export class SettingsState {
	/** Not proxied and deep-frozen: every change replaces the whole object through the methods. */
	#current = $state.raw<Settings | null>(null);
	readonly #getStorage: () => Storage | null;
	/** The last change couldn't be stored (e.g. storage blocked), so storage doesn't reflect it. */
	#unsaved = false;
	/** What storage held when that save failed; a later difference means another tab wrote. */
	#storedAtFailure: string | null = null;

	/** Read-only outside the class: changes go through the methods, which keep storage in step. */
	get current(): Settings | null {
		return this.#current;
	}

	constructor(getStorage: () => Storage | null) {
		this.#getStorage = getStorage;
		this.#replace(readSettings(getStorage));
	}

	// If the write fails, the in-memory value is kept for this session: the user acted.
	setCutoff(leagueId: string, date: GameDate): void {
		this.#replace(withCutoff(this.#current, leagueId, date));
		this.#save();
	}

	clearCutoff(leagueId: string): void {
		this.#replace(withoutCutoff(this.#current, leagueId));
		this.#save();
	}

	setSourceEnabled(sourceId: string, enabled: boolean): void {
		this.#replace(withSourceEnabled(this.#current, sourceId, enabled));
		this.#save();
	}

	setFollowedTeam(leagueId: string, abbrev: string, followed: boolean): void {
		this.#replace(withFollowedTeam(this.#current, leagueId, abbrev, followed));
		this.#save();
	}

	setRacePicks(leagueId: string, on: boolean): void {
		this.#replace(withRacePicks(this.#current, leagueId, on));
		this.#save();
	}

	#replace(next: Settings | null): void {
		this.#current = deepFreeze(next);
	}

	#save(): void {
		this.#unsaved = !writeSettings(this.#getStorage, this.#current);
		if (this.#unsaved) this.#storedAtFailure = this.#readStoredText();
	}

	/** Stored settings in canonical form, or null when there are none (or they can't be read). */
	#readStoredText(): string | null {
		const stored = readSettings(this.#getStorage);
		return stored === null ? null : serializeSettings(stored);
	}

	/** Follows changes made in other tabs. Returns an unsubscribe function. */
	connect(target: EventTarget): () => void {
		const offChanged = onSettingsChanged(target, (settings) => {
			this.#replace(settings);
			// Another tab stored settings, so storage is the source of truth again.
			this.#unsaved = false;
		});
		// Re-read when a tab comes back (bfcache restore, tab switch): storage events can be missed.
		const offRefresh = onSettingsRefresh(target, () => {
			const stored = readSettings(this.#getStorage);
			const result = afterRefresh({
				current: this.#current,
				stored,
				storedText: stored === null ? null : serializeSettings(stored),
				unsaved: this.#unsaved,
				storedAtFailure: this.#storedAtFailure,
				visible: typeof document === 'undefined' || document.visibilityState === 'visible'
			});
			this.#replace(result.value);
			this.#unsaved = result.unsaved;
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
