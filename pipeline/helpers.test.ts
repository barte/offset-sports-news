import { describe, expect, it } from 'vitest';
import { errorMessage, tryParse } from './helpers';

describe('tryParse', () => {
	it('parses JSON', () => expect(tryParse('{"a":[1]}')).toEqual({ a: [1] }));
	it('parses a JSON null', () => expect(tryParse('null')).toBeNull());
	it.each(['', '{', 'undefined'])('returns undefined for %j', (text) =>
		expect(tryParse(text)).toBeUndefined()
	);
});

describe('errorMessage', () => {
	it('uses an Error message', () => expect(errorMessage(new Error('boom'))).toBe('boom'));
	it.each([
		['text', 'text'],
		[42, '42'],
		[null, 'null']
	])('stringifies %j', (value, out) => expect(errorMessage(value)).toBe(out));
});
