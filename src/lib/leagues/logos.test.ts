import { describe, expect, it } from 'vitest';
import { isTeamAbbrev, logoPath } from './logos';

describe('logoPath', () => {
	it('builds a path relative to the data root', () => {
		expect(logoPath('nhl', 'EDM', 'dark')).toBe('nhl/logos/EDM-dark.svg');
		expect(logoPath('nhl', 'EDM', 'light')).toBe('nhl/logos/EDM-light.svg');
	});
	it('puts the league id first', () =>
		expect(logoPath('epl', 'ARS', 'light')).toBe('epl/logos/ARS-light.svg'));
	it.each(['edm', 'ED', 'EDMX', '../x', ''])('is null for abbreviation %j', (abbrev) => {
		expect(logoPath('nhl', abbrev, 'dark')).toBeNull();
	});
	it.each(['', '../x', 'NHL', 'n/hl'])('is null for league id %j', (leagueId) => {
		expect(logoPath(leagueId, 'EDM', 'dark')).toBeNull();
	});
});

describe('isTeamAbbrev', () => {
	it('accepts three capital letters only', () => {
		expect(isTeamAbbrev('EDM')).toBe(true);
		expect(isTeamAbbrev('edm')).toBe(false);
		expect(isTeamAbbrev(42)).toBe(false);
	});
});
