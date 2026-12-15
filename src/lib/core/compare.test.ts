import { describe, expect, it } from 'vitest';
import { compareStrings } from './compare';

describe('compareStrings', () => {
	it.each([
		['a', 'b', -1],
		['b', 'a', 1],
		['a', 'a', 0],
		['2026-12-09', '2026-12-10', -1],
		// Code-unit order, not locale order: upper case sorts before lower case.
		['B', 'a', -1]
	])('compareStrings(%j, %j) is %d', (a, b, out) => expect(compareStrings(a, b)).toBe(out));
});
