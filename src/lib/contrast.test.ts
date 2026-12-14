import { describe, expect, it } from 'vitest';
import { contrastRatio } from './contrast';

describe('contrastRatio', () => {
	it('is 21 for black on white', () =>
		expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5));
	it('is 1 for identical colors', () =>
		expect(contrastRatio('#131c2e', '#131c2e')).toBeCloseTo(1, 5));
	it('is symmetric', () =>
		expect(contrastRatio('#1d4ed8', '#ffffff')).toBeCloseTo(
			contrastRatio('#ffffff', '#1d4ed8'),
			10
		));
	it('matches a known value', () =>
		expect(contrastRatio('#5b6370', '#ffffff')).toBeCloseTo(6.06, 2));
	it('accepts upper-case hex', () =>
		expect(contrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21, 5));
	it('throws on a non-#rrggbb value', () => {
		expect(() => contrastRatio('#fff', '#000000')).toThrow();
		expect(() => contrastRatio('red', '#000000')).toThrow();
	});
});
