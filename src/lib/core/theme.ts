export type ThemeChoice = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_KEY = 'offset-sports-news:theme';

/** Anything other than a known choice means "follow the system". */
export function parseThemeChoice(raw: string | null): ThemeChoice {
	return raw === 'light' || raw === 'dark' || raw === 'system' ? raw : 'system';
}

export function resolveTheme(choice: ThemeChoice, systemDark: boolean): ResolvedTheme {
	if (choice === 'system') return systemDark ? 'dark' : 'light';
	return choice;
}
