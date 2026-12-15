import { describe, expect, it, vi } from 'vitest';
import { createFailureLimit } from './failure-limit';

describe('createFailureLimit', () => {
	it('is not stopped before max failures in a row', () => {
		const limit = createFailureLimit(3, () => {});
		limit.record(false);
		limit.record(false);
		expect(limit.stopped).toBe(false);
	});

	it('stops at max failures in a row and calls onTrip once', () => {
		const onTrip = vi.fn();
		const limit = createFailureLimit(3, onTrip);
		for (let i = 0; i < 4; i++) limit.record(false);
		expect(limit.stopped).toBe(true);
		expect(onTrip).toHaveBeenCalledTimes(1);
	});

	it('resets the count after a success', () => {
		const onTrip = vi.fn();
		const limit = createFailureLimit(3, onTrip);
		for (const ok of [false, false, true, false, false]) limit.record(ok);
		expect(limit.stopped).toBe(false);
		expect(onTrip).not.toHaveBeenCalled();
	});
});
