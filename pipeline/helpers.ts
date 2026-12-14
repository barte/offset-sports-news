/** The parsed JSON value, or undefined when the text is not valid JSON. */
export function tryParse(text: string): unknown {
	try {
		return JSON.parse(text) as unknown;
	} catch {
		return undefined;
	}
}

/** A readable message for anything thrown: an Error's message, otherwise its string form. */
export function errorMessage(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}
