export const SITE_NAME = 'Offset Sports News';

/** Browser tab title for a page: "<name> · Offset Sports News", or the site name alone. */
export function pageTitle(name: string): string {
	const trimmed = name.trim();
	return trimmed === '' ? SITE_NAME : `${trimmed} · ${SITE_NAME}`;
}
