const HEX_COLOR = /^#[0-9a-f]{6}$/i;

/** WCAG 2.x relative luminance of a `#rrggbb` color. */
function relativeLuminance(hex: string): number {
	if (!HEX_COLOR.test(hex)) throw new Error(`Not a #rrggbb color: ${hex}`);
	const [r, g, b] = [1, 3, 5].map((start) => {
		const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
		return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2.x contrast ratio (1–21) between two `#rrggbb` colors. Throws on any other format. */
export function contrastRatio(a: string, b: string): number {
	const la = relativeLuminance(a);
	const lb = relativeLuminance(b);
	return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
