import { describe, expect, it } from 'vitest';
import { parseThemeChoice, resolveTheme, themeAfterRefresh } from './theme';

describe('parseThemeChoice', () => {
	it.each([
		['light', 'light'],
		['dark', 'dark'],
		['system', 'system'],
		[null, 'system'],
		['', 'system'],
		['Dark', 'system'],
		['{"x":1}', 'system']
	] as const)('%j → %s', (raw, expected) => expect(parseThemeChoice(raw)).toBe(expected));
});

describe('resolveTheme', () => {
	it.each([
		['light', true, 'light'],
		['light', false, 'light'],
		['dark', true, 'dark'],
		['dark', false, 'dark'],
		['system', true, 'dark'],
		['system', false, 'light']
	] as const)('%s with systemDark=%s → %s', (c, d, e) => expect(resolveTheme(c, d)).toBe(e));
});

describe('themeAfterRefresh', () => {
	it('takes the stored choice when the page is visible and the last choice was saved', () =>
		expect(
			themeAfterRefresh({ current: 'light', stored: 'dark', unsaved: false, visible: true })
		).toBe('dark'));
	it('keeps the current choice while the page is hidden', () =>
		expect(
			themeAfterRefresh({ current: 'light', stored: 'dark', unsaved: false, visible: false })
		).toBe('light'));
	it('keeps an in-session choice that could not be saved', () =>
		expect(
			themeAfterRefresh({ current: 'dark', stored: 'system', unsaved: true, visible: true })
		).toBe('dark'));
});
