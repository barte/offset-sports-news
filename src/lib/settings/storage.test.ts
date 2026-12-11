import { describe, expect, it } from 'vitest';
import { parseSettings, type Settings } from '../core/settings';
import { THEME_KEY } from '../core/theme';
import {
	SETTINGS_KEY,
	onSettingsChanged,
	onSettingsRefresh,
	readSettings,
	readThemeChoice,
	writeSettings,
	writeThemeChoice
} from './storage';

const valid =
	'{"version":1,"leagues":{"nhl":{"cutoffGameDate":"2026-12-02"}},"disabledSources":[]}';

function fakeStorage(initial: Record<string, string>): Storage {
	const map = new Map(Object.entries(initial));
	return {
		get length() {
			return map.size;
		},
		clear: () => map.clear(),
		getItem: (key) => map.get(key) ?? null,
		key: (index) => [...map.keys()][index] ?? null,
		removeItem: (key) => {
			map.delete(key);
		},
		setItem: (key, value) => {
			map.set(key, String(value));
		}
	};
}

describe('storage adapter', () => {
	it('reads stored settings', () => {
		const st = fakeStorage({ [SETTINGS_KEY]: valid });
		expect(readSettings(() => st)?.leagues.nhl?.cutoffGameDate).toBe('2026-12-02');
	});
	it('returns null when storage is missing', () => expect(readSettings(() => null)).toBeNull());
	it('returns null when accessing storage throws', () =>
		expect(
			readSettings(() => {
				throw new DOMException('denied', 'SecurityError');
			})
		).toBeNull());
	it('returns null for corrupt data', () =>
		expect(readSettings(() => fakeStorage({ [SETTINGS_KEY]: '{oops' }))).toBeNull());
	it('writes and reports success', () => {
		const st = fakeStorage({});
		expect(writeSettings(() => st, parseSettings(valid))).toBe(true);
		expect(st.getItem(SETTINGS_KEY)).toBe(valid);
	});
	it('removes the key for null', () => {
		const st = fakeStorage({ [SETTINGS_KEY]: valid });
		writeSettings(() => st, null);
		expect(st.getItem(SETTINGS_KEY)).toBeNull();
	});
	it('reports failure when setItem throws', () => {
		const st = fakeStorage({});
		st.setItem = () => {
			throw new DOMException('full', 'QuotaExceededError');
		};
		expect(writeSettings(() => st, parseSettings(valid))).toBe(false);
	});
});

describe('onSettingsChanged', () => {
	const storageEvent = (key: string | null, newValue: string | null): Event =>
		Object.assign(new Event('storage'), { key, newValue });
	it('notifies on changes to our key', () => {
		const target = new EventTarget();
		const seen: (Settings | null)[] = [];
		onSettingsChanged(target, (s) => seen.push(s));
		target.dispatchEvent(storageEvent(SETTINGS_KEY, valid));
		expect(seen[0]?.leagues.nhl?.cutoffGameDate).toBe('2026-12-02');
	});
	it('notifies null when storage is cleared', () => {
		const target = new EventTarget();
		const seen: (Settings | null)[] = ['x' as never];
		onSettingsChanged(target, (s) => (seen[0] = s));
		target.dispatchEvent(storageEvent(null, null));
		expect(seen[0]).toBeNull();
	});
	it('ignores other keys and stops after unsubscribe', () => {
		const target = new EventTarget();
		let calls = 0;
		const off = onSettingsChanged(target, () => calls++);
		target.dispatchEvent(storageEvent('other', 'x'));
		off();
		target.dispatchEvent(storageEvent(SETTINGS_KEY, valid));
		expect(calls).toBe(0);
	});
});

describe('onSettingsRefresh', () => {
	it('refreshes on pageshow and visibilitychange, and stops after unsubscribe', () => {
		const target = new EventTarget();
		let calls = 0;
		const off = onSettingsRefresh(target, () => calls++);
		target.dispatchEvent(new Event('pageshow'));
		target.dispatchEvent(new Event('visibilitychange'));
		expect(calls).toBe(2);
		off();
		target.dispatchEvent(new Event('pageshow'));
		expect(calls).toBe(2);
	});
});

describe('theme choice storage', () => {
	it('reads the stored choice', () =>
		expect(readThemeChoice(() => fakeStorage({ [THEME_KEY]: 'dark' }))).toBe('dark'));
	it('falls back to system for a missing key', () =>
		expect(readThemeChoice(() => fakeStorage({}))).toBe('system'));
	it('falls back to system for garbage', () =>
		expect(readThemeChoice(() => fakeStorage({ [THEME_KEY]: 'purple' }))).toBe('system'));
	it('falls back to system when storage is missing', () =>
		expect(readThemeChoice(() => null)).toBe('system'));
	it('falls back to system when reading throws', () =>
		expect(
			readThemeChoice(() => {
				throw new Error('blocked');
			})
		).toBe('system'));
	it('writes the raw choice and reports success', () => {
		const st = fakeStorage({});
		expect(writeThemeChoice(() => st, 'light')).toBe(true);
		expect(st.getItem(THEME_KEY)).toBe('light');
	});
	it('reports failure when writing throws', () => {
		const st = fakeStorage({});
		st.setItem = () => {
			throw new Error('quota');
		};
		expect(writeThemeChoice(() => st, 'dark')).toBe(false);
	});
});
