export type LogoVariant = 'light' | 'dark';

export function isTeamAbbrev(value: unknown): value is string {
	return typeof value === 'string' && /^[A-Z]{3}$/.test(value);
}

const LEAGUE_ID = /^[a-z]+$/;

/** Path relative to the data root, or null for an invalid league id or abbreviation. */
export function logoPath(leagueId: string, abbrev: string, variant: LogoVariant): string | null {
	return LEAGUE_ID.test(leagueId) && isTeamAbbrev(abbrev)
		? `${leagueId}/logos/${abbrev}-${variant}.svg`
		: null;
}
