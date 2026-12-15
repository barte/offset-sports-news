/**
 * Orders strings by UTF-16 code units (not locale), for stable sorts of ids,
 * names and YYYY-MM-DD game dates, where string order is date order.
 */
export function compareStrings(a: string, b: string): number {
	return a < b ? -1 : a > b ? 1 : 0;
}
