/** True for a non-null object that is not an array, i.e. something with named fields to check. */
export function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}
