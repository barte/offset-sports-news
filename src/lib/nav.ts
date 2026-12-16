export type NavIconName = 'news' | 'results' | 'watch' | 'standings' | 'trades' | 'settings';

export interface NavItem {
	path: '/' | '/results' | '/watch' | '/standings' | '/trades' | '/settings';
	label: string;
	icon: NavIconName;
}

export const NAV_ITEMS: readonly NavItem[] = [
	{ path: '/', label: 'News', icon: 'news' },
	{ path: '/results', label: 'Results', icon: 'results' },
	{ path: '/watch', label: 'Watch', icon: 'watch' },
	{ path: '/standings', label: 'Standings', icon: 'standings' },
	{ path: '/trades', label: 'Trades', icon: 'trades' },
	{ path: '/settings', label: 'Settings', icon: 'settings' }
];

function stripTrailingSlash(path: string): string {
	return path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path;
}

/** True on the News root only (not on /article). `newsHref` is the resolved '/'. */
export function isNewsRoot(pathname: string, newsHref: string): boolean {
	return stripTrailingSlash(pathname) === stripTrailingSlash(newsHref);
}

/**
 * True if `pathname` belongs to the nav item at `itemHref` (both resolved, so they carry the
 * base path). Trailing slashes are ignored; News (`itemHref` equal to `newsHref`) also owns /article.
 */
export function isCurrentPath(pathname: string, itemHref: string, newsHref: string): boolean {
	const current = stripTrailingSlash(pathname);
	const item = stripTrailingSlash(itemHref);
	if (current === item) return true;
	if (item !== stripTrailingSlash(newsHref)) return false;
	const articleRoot = `${item === '/' ? '' : item}/article`;
	return current === articleRoot || current.startsWith(`${articleRoot}/`);
}
