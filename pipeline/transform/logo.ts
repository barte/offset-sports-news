export const MAX_LOGO_CHARS = 100_000;

/** Shape check for a downloaded logo. The site shows logos only through <img>; rejecting active content is defence in depth. */
export function isSvgLogo(text: string): boolean {
	if (text.length > MAX_LOGO_CHARS) return false;
	const trimmed = text.trim();
	if (!/^(<\?xml[\s\S]*?\?>\s*)?<svg[\s>]/.test(trimmed)) return false;
	if (!trimmed.includes('</svg>')) return false;
	return !/<script|<foreignObject/i.test(trimmed);
}
