import type { LeagueConfig } from './types';

export const nhl: LeagueConfig = {
	id: 'nhl',
	name: 'NHL',
	timeZone: 'America/New_York',
	// 84 from the 2026-27 season (was 82).
	regularSeasonGames: 84
};
