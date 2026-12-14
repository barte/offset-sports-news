import { describe, expect, it } from 'vitest';
import { NHL_TEAMS } from './nhl-teams';

describe('NHL_TEAMS', () => {
	it('lists 32 teams with unique three-letter abbreviations', () => {
		expect(NHL_TEAMS).toHaveLength(32);
		const abbrevs = NHL_TEAMS.map((team) => team.abbrev);
		expect(new Set(abbrevs).size).toBe(32);
		for (const abbrev of abbrevs) expect(abbrev).toMatch(/^[A-Z]{3}$/);
	});
	it('is sorted by full name', () => {
		const names = NHL_TEAMS.map((team) => team.name);
		expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'en')));
	});
	it('includes the Red Wings and the Golden Knights', () => {
		expect(NHL_TEAMS).toContainEqual({ abbrev: 'DET', name: 'Detroit Red Wings' });
		expect(NHL_TEAMS).toContainEqual({ abbrev: 'VGK', name: 'Vegas Golden Knights' });
	});
});
