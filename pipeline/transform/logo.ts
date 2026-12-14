import { isRecord } from '../../src/lib/core/is-record';
import { isTeamAbbrev } from '../../src/lib/leagues/logos';

export const MAX_LOGO_CHARS = 100_000;

/** What NHL logos use today; anything else rejects the logo (it is then simply not shown). */
const ALLOWED_ELEMENTS = new Set(['svg', 'path']);
const ALLOWED_ATTRIBUTES = new Set(['d', 'fill', 'fill-rule', 'viewBox', 'xmlns']);

const PROLOG = /^<\?xml\s[^?]*\?>\s*/;
const WHITESPACE = /\s*/y;
const CLOSING_TAG = /<\/([A-Za-z][A-Za-z0-9:-]*)\s*>/y;
const OPENING_TAG = /<([A-Za-z][A-Za-z0-9:-]*)((?:\s+[A-Za-z][A-Za-z0-9:-]*="[^"<>]*")*)\s*(\/?)>/y;
const ATTRIBUTE = /\s+([A-Za-z][A-Za-z0-9:-]*)="[^"<>]*"/g;

interface Tag {
	name: string;
	closing: boolean;
	selfClosing: boolean;
}

/** The next tag at `pos` (after whitespace) and where it ends, or null for anything that is not an allowed tag. */
function nextTag(text: string, pos: number): { tag: Tag; end: number } | null {
	WHITESPACE.lastIndex = pos;
	WHITESPACE.exec(text);
	const start = WHITESPACE.lastIndex;
	CLOSING_TAG.lastIndex = start;
	const closing = CLOSING_TAG.exec(text);
	if (closing !== null) {
		if (!ALLOWED_ELEMENTS.has(closing[1])) return null;
		return {
			tag: { name: closing[1], closing: true, selfClosing: false },
			end: CLOSING_TAG.lastIndex
		};
	}
	OPENING_TAG.lastIndex = start;
	const opening = OPENING_TAG.exec(text);
	if (opening === null || !ALLOWED_ELEMENTS.has(opening[1])) return null;
	for (const [, name] of opening[2].matchAll(ATTRIBUTE)) {
		if (!ALLOWED_ATTRIBUTES.has(name)) return null;
	}
	return {
		tag: { name: opening[1], closing: false, selfClosing: opening[3] === '/' },
		end: OPENING_TAG.lastIndex
	};
}

/**
 * Allowlist check for a downloaded logo: one <svg> root holding only the
 * elements and attributes in ALLOWED_ELEMENTS and ALLOWED_ATTRIBUTES, with
 * double-quoted values and nothing but whitespace between tags. Comments,
 * doctypes, CDATA, processing instructions (other than a leading XML prolog)
 * and text are rejected. The site shows logos only through <img>; this is
 * defence in depth for a file served from the site's own origin.
 */
export function isSvgLogo(text: string): boolean {
	if (text.length > MAX_LOGO_CHARS) return false;
	const body = text.trim().replace(PROLOG, '');
	const tags: Tag[] = [];
	let pos = 0;
	while (pos < body.length) {
		const next = nextTag(body, pos);
		if (next === null) return false;
		tags.push(next.tag);
		pos = next.end;
	}
	const first = tags[0];
	const last = tags[tags.length - 1];
	if (first === undefined || first.name !== 'svg' || first.closing || first.selfClosing)
		return false;
	if (last.name !== 'svg' || !last.closing) return false;
	return tags.slice(1, -1).every((tag) => tag.name !== 'svg');
}

/** The per-run list of teams that have logos, written next to the logos. */
export interface LogoIndex {
	generatedAt: string;
	abbrevs: string[];
}

/** The abbreviations in a previous logo index, sorted and deduplicated; `null` for anything malformed. */
export function parseLogoIndex(raw: unknown): string[] | null {
	if (!isRecord(raw)) return null;
	const { generatedAt, abbrevs } = raw;
	if (typeof generatedAt !== 'string' || !Array.isArray(abbrevs)) return null;
	if (!abbrevs.every(isTeamAbbrev)) return null;
	return [...new Set(abbrevs)].sort();
}
