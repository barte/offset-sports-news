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

/**
 * The theme choice after a page is shown again. A hidden page keeps its choice, and so does a
 * choice made this session that couldn't be saved: re-reading storage would silently undo it.
 */
export function themeAfterRefresh(state: {
	current: ThemeChoice;
	stored: ThemeChoice;
	unsaved: boolean;
	visible: boolean;
}): ThemeChoice {
	return state.visible && !state.unsaved ? state.stored : state.current;
}
