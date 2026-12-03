const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

/**
 * Parses a strict ISO-8601 instant with an explicit Z or +-hh:mm offset.
 * Zone-less or loose formats return null, since they would be parsed as local time.
 */
export function parseInstant(value: string): Date | null {
	if (!ISO_INSTANT.test(value)) return null;
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? null : date;
}
