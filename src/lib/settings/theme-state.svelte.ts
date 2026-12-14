import { getContext, setContext } from 'svelte';
import { afterRefresh } from '../core/refresh';
import { THEME_KEY, parseThemeChoice, resolveTheme, type ThemeChoice } from '../core/theme';
import { onSettingsRefresh, readThemeChoice, writeThemeChoice } from './storage';

export class ThemeState {
	choice = $state<ThemeChoice>('system');
	#systemDark = $state(false);
	/** The last choice couldn't be stored (e.g. storage blocked), so storage doesn't reflect it. */
	#unsaved = false;
	/** What storage held when that save failed; a later difference means another tab wrote. */
	#storedAtFailure: string | null = null;
	readonly #getStorage: () => Storage | null;
	readonly #getMedia: () => MediaQueryList | null;

	constructor(getStorage: () => Storage | null, getMedia: () => MediaQueryList | null) {
		this.#getStorage = getStorage;
		this.#getMedia = getMedia;
		this.choice = readThemeChoice(getStorage);
		this.#systemDark = this.#readSystemDark();
	}

	readonly resolved = $derived(resolveTheme(this.choice, this.#systemDark));

	// If the write fails, the in-memory value is kept for this session: the user acted.
	setChoice(choice: ThemeChoice): void {
		this.choice = choice;
		this.#unsaved = !writeThemeChoice(this.#getStorage, choice);
		if (this.#unsaved) this.#storedAtFailure = readThemeChoice(this.#getStorage);
	}

	/** Follows the system setting and other tabs, and mirrors `resolved` onto `<html>`. */
	connect(win: Window): () => void {
		const media = this.#getMedia();
		const onMedia = (): void => {
			this.#systemDark = this.#readSystemDark();
		};
		const onStorage = (event: StorageEvent): void => {
			if (event.key !== null && event.key !== THEME_KEY) return;
			this.choice = event.key === null ? 'system' : parseThemeChoice(event.newValue);
			// Another tab stored a choice, so storage is the source of truth again.
			this.#unsaved = false;
		};
		media?.addEventListener('change', onMedia);
		win.addEventListener('storage', onStorage);
		// A page restored from the back/forward cache missed any storage events while it was frozen.
		const stopRefresh = onSettingsRefresh(win, () => {
			const stored = readThemeChoice(this.#getStorage);
			const result = afterRefresh({
				current: this.choice,
				stored,
				storedText: stored,
				unsaved: this.#unsaved,
				storedAtFailure: this.#storedAtFailure,
				visible: win.document.visibilityState === 'visible'
			});
			this.choice = result.value;
			this.#unsaved = result.unsaved;
			onMedia();
		});
		// The system setting may have changed while no listener was attached.
		onMedia();

		const stopEffect = $effect.root(() => {
			$effect(() => {
				win.document.documentElement.dataset.theme = this.resolved;
			});
		});

		return () => {
			stopEffect();
			stopRefresh();
			media?.removeEventListener('change', onMedia);
			win.removeEventListener('storage', onStorage);
		};
	}

	#readSystemDark(): boolean {
		try {
			return this.#getMedia()?.matches ?? false;
		} catch {
			return false;
		}
	}
}

const CONTEXT_KEY = Symbol('theme-state');

export function setThemeContext(state: ThemeState): void {
	setContext(CONTEXT_KEY, state);
}

export function getThemeContext(): ThemeState {
	const state = getContext<ThemeState | undefined>(CONTEXT_KEY);
	if (!state)
		throw new Error('Theme context is not set. Call setThemeContext in a parent component.');
	return state;
}
