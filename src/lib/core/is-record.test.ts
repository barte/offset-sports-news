import { describe, expect, it } from 'vitest';
import { isRecord } from './is-record';

describe('isRecord', () => {
	it('accepts plain objects', () => expect(isRecord({ a: 1 })).toBe(true));
	it('accepts an empty object', () => expect(isRecord({})).toBe(true));
	it('rejects arrays', () => expect(isRecord([])).toBe(false));
	it.each([null, undefined, 0, 'x', true])('rejects %s', (value) =>
		expect(isRecord(value)).toBe(false)
	);
});
