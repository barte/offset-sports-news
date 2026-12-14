import { isRecord } from '../../src/lib/core/is-record';
import { isTeamAbbrev } from '../../src/lib/leagues/logos';

export const MAX_LOGO_CHARS = 100_000;

// XML whitespace only: JavaScript's \s also matches no-break spaces and line separators.
const WS = '[ \\t\\r\\n]';
const NAME = '[A-Za-z][A-Za-z0-9:-]*';
const NUMBER = '[-+]?(?:\\d+\\.?\\d*|\\.\\d+)(?:[eE][-+]?\\d+)?';
const SEPARATOR = `(?:${WS}*,${WS}*|${WS}+)`;

/** What NHL logos use today; anything else rejects the logo (it is then simply not shown). */
const ALLOWED_ELEMENTS = new Set(['svg', 'path']);
const ALLOWED_ATTRIBUTES = new Map<string, RegExp>([
	['d', /^[MmLlHhVvCcSsQqTtAaZz0-9eE.,+\- \t\r\n]*$/],
	['fill', /^(?:#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6}|none)$/],
	['fill-rule', /^(?:nonzero|evenodd)$/],
	['viewBox', new RegExp(`^${NUMBER}(?:${SEPARATOR}${NUMBER}){3}$`)],
	['xmlns', /^http:\/\/www\.w3\.org\/2000\/svg$/]
]);

const PROLOG = new RegExp(`^<\\?xml${WS}[^?]*\\?>${WS}*`);

/** Trims XML whitespace from both ends, in linear time. */
function trimXmlWhitespace(text: string): string {
	const isWhitespace = (char: string | undefined): boolean =>
		char === ' ' || char === '\t' || char === '\r' || char === '\n';
	let start = 0;
	let end = text.length;
	while (start < end && isWhitespace(text[start])) start++;
	while (end > start && isWhitespace(text[end - 1])) end--;
	return text.slice(start, end);
}

interface Tag {
	name: string;
	closing: boolean;
	selfClosing: boolean;
}

/** True when every attribute in an opening tag's attribute text is allowed, with an allowed value. */
function allowedAttributes(attributes: string): boolean {
	const attribute = new RegExp(`${WS}+(${NAME})="([^"<>]*)"`, 'g');
	for (const [, name, value] of attributes.matchAll(attribute)) {
		const pattern = ALLOWED_ATTRIBUTES.get(name);
		if (pattern === undefined || !pattern.test(value)) return false;
	}
	return true;
}

/**
 * Splits a logo body into tags, or returns null at the first thing that is not
 * an allowed tag (text, comments, doctypes, CDATA, other elements or attributes).
 * The sticky patterns are created per call, so no regex state outlives it.
 */
function scanTags(body: string): Tag[] | null {
	const whitespace = new RegExp(`${WS}*`, 'y');
	const closingTag = new RegExp(`</(${NAME})${WS}*>`, 'y');
	const openingTag = new RegExp(`<(${NAME})((?:${WS}+${NAME}="[^"<>]*")*)${WS}*(/?)>`, 'y');
	const tags: Tag[] = [];
	let pos = 0;
	while (pos < body.length) {
		whitespace.lastIndex = pos;
		whitespace.exec(body);
		const start = whitespace.lastIndex;
		closingTag.lastIndex = start;
		const closing = closingTag.exec(body);
		if (closing !== null) {
			if (!ALLOWED_ELEMENTS.has(closing[1])) return null;
			tags.push({ name: closing[1], closing: true, selfClosing: false });
			pos = closingTag.lastIndex;
			continue;
		}
		openingTag.lastIndex = start;
		const opening = openingTag.exec(body);
		if (opening === null || !ALLOWED_ELEMENTS.has(opening[1])) return null;
		if (!allowedAttributes(opening[2])) return null;
		tags.push({ name: opening[1], closing: false, selfClosing: opening[3] === '/' });
		pos = openingTag.lastIndex;
	}
	return tags;
}

/**
 * Allowlist check for a downloaded logo: one <svg> root holding only the
 * elements in ALLOWED_ELEMENTS and the attributes in ALLOWED_ATTRIBUTES (each
 * with a value of the expected form), double-quoted, with nothing but XML
 * whitespace between tags. Comments, doctypes, CDATA, processing instructions
 * (other than a leading XML prolog) and text are rejected. The site shows logos
 * only through <img>; this is defence in depth for a file served from the
 * site's own origin.
 */
export function isSvgLogo(text: string): boolean {
	if (text.length > MAX_LOGO_CHARS) return false;
	const tags = scanTags(trimXmlWhitespace(text).replace(PROLOG, ''));
	if (tags === null) return false;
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
