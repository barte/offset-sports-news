import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { THEME_KEY } from './lib/core/theme';

const html = readFileSync(new URL('./app.html', import.meta.url), 'utf8');

describe('app.html', () => {
	it('reads the same theme key as the app, so the first paint uses the stored theme', () =>
		expect(html).toContain(THEME_KEY));
	it('sets the theme attribute before the app loads', () =>
		expect(html).toMatch(/data-theme|dataset\.theme/));
	it('covers the full screen on notched phones', () =>
		expect(html).toContain('viewport-fit=cover'));
});
