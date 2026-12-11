import { describe, expect, it } from 'vitest';
import { isTeamAbbrev, logoPath } from './logos';

describe('logoPath', () => {
	it('builds a path relative to the data root', () => {
		expect(logoPath('EDM', 'dark')).toBe('nhl/logos/EDM-dark.svg');
		expect(logoPath('EDM', 'light')).toBe('nhl/logos/EDM-light.svg');
	});
	it.each(['edm', 'ED', 'EDMX', '../x', ''])('is null for %j', (abbrev) => {
		expect(logoPath(abbrev, 'dark')).toBeNull();
	});
});

describe('isTeamAbbrev', () => {
	it('accepts three capital letters only', () => {
		expect(isTeamAbbrev('EDM')).toBe(true);
		expect(isTeamAbbrev('edm')).toBe(false);
		expect(isTeamAbbrev(42)).toBe(false);
	});
});
