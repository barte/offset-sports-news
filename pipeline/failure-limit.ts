export interface FailureLimit {
	/** True once max failures in a row were recorded; it stays true for the rest of the run. */
	readonly stopped: boolean;
	record(ok: boolean): void;
}

/** Counts failures in a row; a success resets the count. onTrip runs once, when it stops. */
export function createFailureLimit(max: number, onTrip: () => void): FailureLimit {
	let failures = 0;
	let stopped = false;
	return {
		get stopped(): boolean {
			return stopped;
		},
		record(ok: boolean): void {
			if (stopped) return;
			failures = ok ? 0 : failures + 1;
			if (failures >= max) {
				stopped = true;
				onTrip();
			}
		}
	};
}
