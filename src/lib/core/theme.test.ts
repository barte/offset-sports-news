import { describe, expect, it } from 'vitest';
import { parseThemeChoice, resolveTheme } from './theme';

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
