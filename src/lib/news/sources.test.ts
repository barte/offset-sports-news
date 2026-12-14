import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contrastRatio } from '../contrast';
import { findSource, NHL_SOURCE_IDS, NHL_SOURCES, sourceStyle } from './sources';

// Read from disk: Vitest turns a `?raw` CSS import into an empty string.
const css = readFileSync(new URL('../styles/global.css', import.meta.url), 'utf8');
const THEMES = ['light', 'dark'] as const;
const THEME_BLOCK_START: Record<(typeof THEMES)[number], string> = {
	light: ":root,\n:root[data-theme='light'] {",
	dark: ":root[data-theme='dark'] {"
};

/** The `#rrggbb` value of `--<name>` in a theme block of global.css, or '' if it isn't there. */
function themeVar(theme: (typeof THEMES)[number], name: string): string {
	const start = css.indexOf(THEME_BLOCK_START[theme]);
	if (start === -1) return '';
	const block = css.slice(start, css.indexOf('}', start));
	return new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})\\s*;`).exec(block)?.[1] ?? '';
}

const APPROVED: [string, boolean][] = [
	['dailyfaceoff', true],
	['yahoo', true],
	['thehockeynews', true],
	['sportsnet', false],
	['cbs', false]
];

describe('NHL_SOURCES', () => {
	it('has unique ids', () =>
		expect(new Set(NHL_SOURCES.map((s) => s.id)).size).toBe(NHL_SOURCES.length));
	it('uses https feed urls', () =>
		NHL_SOURCES.forEach((s) => expect(s.url.startsWith('https://')).toBe(true)));
	it('matches the approved source list', () =>
		expect(NHL_SOURCES.map((s) => [s.id, s.fullText])).toEqual(APPROVED));
	it('takes every item from The Hockey News', () => {
		const thn = NHL_SOURCES.find((s) => s.id === 'thehockeynews');
		expect(thn?.nhlRule).toEqual({ kind: 'all' });
		expect(thn?.url).toBe('https://thehockeynews.com/.rss/full/');
	});
	it('lists the ids of every source in order', () =>
		expect(NHL_SOURCE_IDS).toEqual(APPROVED.map(([id]) => id)));

	it('reads real theme backgrounds from global.css', () => {
		for (const theme of THEMES)
			for (const name of ['color-card', 'color-bg'])
				expect(themeVar(theme, name), `${theme} --${name}`).toMatch(/^#[0-9a-f]{6}$/i);
	});
	it('gives every source a #rrggbb color for both themes', () =>
		NHL_SOURCES.forEach((s) => {
			expect(s.color.light).toMatch(/^#[0-9a-f]{6}$/i);
			expect(s.color.dark).toMatch(/^#[0-9a-f]{6}$/i);
		}));
	it('keeps every source color readable (>= 4.5:1) on card and page background', () => {
		for (const s of NHL_SOURCES)
			for (const theme of THEMES)
				for (const bg of ['color-card', 'color-bg'])
					expect(
						contrastRatio(s.color[theme], themeVar(theme, bg)),
						`${s.id} ${theme} on --${bg}`
					).toBeGreaterThanOrEqual(4.5);
	});
	it('gives each source a distinct color within a theme', () => {
		for (const theme of THEMES)
			expect(new Set(NHL_SOURCES.map((s) => s.color[theme].toLowerCase())).size).toBe(
				NHL_SOURCES.length
			);
	});
	it('uses the approved palette', () =>
		expect(NHL_SOURCES.map((s) => [s.id, s.color.light, s.color.dark])).toEqual([
			['dailyfaceoff', '#b45309', '#f5a524'],
			['yahoo', '#6d28d9', '#b69cff'],
			['thehockeynews', '#0f766e', '#2dd4bf'],
			['sportsnet', '#1d4ed8', '#60a5fa'],
			['cbs', '#15803d', '#4ade80']
		]));
});

describe('findSource', () => {
	it('finds a listed source and returns null for an unknown id', () => {
		expect(findSource('sportsnet')?.name).toBe('Sportsnet');
		expect(findSource('hockeysverige')).toBeNull();
		expect(findSource('')).toBeNull();
	});
});

describe('sourceStyle', () => {
	it('builds the inline style for a listed source', () =>
		expect(sourceStyle('cbs')).toBe('--source-light: #15803d; --source-dark: #4ade80'));
	it('gives no inline style for an unknown source', () => expect(sourceStyle('nope')).toBeNull());
});
