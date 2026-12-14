import { isTeamAbbrev } from '../../src/lib/leagues/logos';

export const MAX_LOGO_CHARS = 100_000;

/** Shape check for a downloaded logo. The site shows logos only through <img>; rejecting active content is defence in depth. */
export function isSvgLogo(text: string): boolean {
	if (text.length > MAX_LOGO_CHARS) return false;
	const trimmed = text.trim();
	if (!/^(<\?xml[\s\S]*?\?>\s*)?<svg[\s>]/.test(trimmed)) return false;
	if (!trimmed.includes('</svg>')) return false;
	return !/<script|<foreignObject/i.test(trimmed);
}

/** The per-run list of teams that have logos, written next to the logos. */
export interface LogoIndex {
	generatedAt: string;
	abbrevs: string[];
}

/** The abbreviations in a previous logo index, sorted and deduplicated; `null` for anything malformed. */
export function parseLogoIndex(raw: unknown): string[] | null {
	if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
	const { generatedAt, abbrevs } = raw as Record<string, unknown>;
	if (typeof generatedAt !== 'string' || !Array.isArray(abbrevs)) return null;
	if (!abbrevs.every(isTeamAbbrev)) return null;
	return [...new Set(abbrevs)].sort();
}
