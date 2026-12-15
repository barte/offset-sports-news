export interface LatestRequest {
	/** Starts a request; the returned check stays true until a later begin() on the same helper. */
	begin(): () => boolean;
}

/** Tracks which load is the latest, so a slower earlier load never overwrites a newer one. */
export function createLatestRequest(): LatestRequest {
	let latest = 0;
	return {
		begin(): () => boolean {
			const id = ++latest;
			return () => id === latest;
		}
	};
}
