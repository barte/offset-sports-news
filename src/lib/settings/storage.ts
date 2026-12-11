import { parseSettings, serializeSettings, type Settings } from '../core/settings';
import { THEME_KEY, parseThemeChoice, type ThemeChoice } from '../core/theme';

export const SETTINGS_KEY = 'offset-sports-news:settings';

/** Reads stored settings. Never throws; anything missing or unreadable is `null`. */
export function readSettings(getStorage: () => Storage | null): Settings | null {
	try {
		const storage = getStorage();
		if (!storage) return null;
		return parseSettings(storage.getItem(SETTINGS_KEY));
	} catch {
		return null;
	}
}

/** Writes settings (`null` removes the key). Returns `false` on any failure. */
export function writeSettings(
	getStorage: () => Storage | null,
	settings: Settings | null
): boolean {
	try {
		const storage = getStorage();
		if (!storage) return false;
		if (settings === null) storage.removeItem(SETTINGS_KEY);
		else storage.setItem(SETTINGS_KEY, serializeSettings(settings));
		return true;
	} catch {
		return false;
	}
}

/** Calls `refresh` when a page is shown again or its tab becomes visible. Returns an unsubscribe function. */
export function onSettingsRefresh(target: EventTarget, refresh: () => void): () => void {
	const listener = (): void => refresh();
	target.addEventListener('pageshow', listener);
	target.addEventListener('visibilitychange', listener);
	return () => {
		target.removeEventListener('pageshow', listener);
		target.removeEventListener('visibilitychange', listener);
	};
}

/** Subscribes to cross-tab `storage` events for our key. Returns an unsubscribe function. */
export function onSettingsChanged(
	target: EventTarget,
	onChange: (settings: Settings | null) => void
): () => void {
	const listener = (event: Event): void => {
		const { key, newValue } = event as Event & { key: string | null; newValue: string | null };
		if (key !== null && key !== SETTINGS_KEY) return;
		onChange(key === null ? null : parseSettings(newValue ?? null));
	};
	target.addEventListener('storage', listener);
	return () => target.removeEventListener('storage', listener);
}

/** Reads the stored theme choice. Never throws; anything missing or unreadable is `'system'`. */
export function readThemeChoice(getStorage: () => Storage | null): ThemeChoice {
	try {
		const storage = getStorage();
		if (!storage) return 'system';
		return parseThemeChoice(storage.getItem(THEME_KEY));
	} catch {
		return 'system';
	}
}

/** Stores the theme choice. Returns `false` on any failure. */
export function writeThemeChoice(getStorage: () => Storage | null, choice: ThemeChoice): boolean {
	try {
		const storage = getStorage();
		if (!storage) return false;
		storage.setItem(THEME_KEY, choice);
		return true;
	} catch {
		return false;
	}
}
