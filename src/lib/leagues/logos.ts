export type LogoVariant = 'light' | 'dark';

export function isTeamAbbrev(value: unknown): value is string {
	return typeof value === 'string' && /^[A-Z]{3}$/.test(value);
}

/** Path relative to the data root, or null for an invalid abbreviation. */
export function logoPath(abbrev: string, variant: LogoVariant): string | null {
	return isTeamAbbrev(abbrev) ? `nhl/logos/${abbrev}-${variant}.svg` : null;
}
