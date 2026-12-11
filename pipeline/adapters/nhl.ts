import { addDays, type GameDate } from '../../src/lib/core/game-date';
import { nhl } from '../../src/lib/leagues/nhl';
import { isTeamAbbrev, type LogoVariant } from '../../src/lib/leagues/logos';
import type { StandingsSnapshot } from '../../src/lib/leagues/types';
import { isSvgLogo } from '../transform/logo';
import { parseNhlGames } from '../transform/nhl-games';
import { parseNhlStandings } from '../transform/nhl-standings';
import { buildGameDays } from '../transform/schedule';
import type { LeagueAdapter, LeagueSchedule } from './league';

const SCHEDULE_URL = 'https://api-web.nhle.com/v1/schedule/';
const STANDINGS_URL = 'https://api-web.nhle.com/v1/standings/';
const LOGO_URL = 'https://assets.nhle.com/logos/nhl/svg/';

export interface NhlAdapterDeps {
	fetchText(url: string): Promise<string>;
	log(message: string): void;
}

function tryParse(text: string): unknown {
	try {
		return JSON.parse(text) as unknown;
	} catch {
		return undefined;
	}
}

function errorMessage(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}

/** From `from`, stepping 7 days while <= `to`. */
function weekStarts(from: GameDate, to: GameDate): GameDate[] {
	const starts: GameDate[] = [];
	for (let d = from; d <= to; d = addDays(d, 7)) starts.push(d);
	return starts;
}

export function createNhlAdapter(deps: NhlAdapterDeps): LeagueAdapter {
	async function fetchSchedule(from: GameDate, to: GameDate): Promise<LeagueSchedule | null> {
		try {
			const responses: unknown[] = [];
			for (const start of weekStarts(from, to)) {
				let text: string;
				try {
					text = await deps.fetchText(`${SCHEDULE_URL}${start}`);
				} catch (error) {
					deps.log(`schedule: week ${start} fetch failed (${errorMessage(error)})`);
					return null;
				}
				const json = tryParse(text);
				if (json === undefined) {
					deps.log(`schedule: week ${start} is not valid JSON`);
					return null;
				}
				responses.push(json);
			}
			const gameDays = buildGameDays(responses);
			if (gameDays === null) {
				deps.log('schedule: malformed or empty response');
				return null;
			}
			const present = new Set<string>();
			for (const response of responses) {
				for (const day of (response as { gameWeek: { date: string }[] }).gameWeek) {
					present.add(day.date);
				}
			}
			for (let d = from; d <= to; d = addDays(d, 1)) {
				if (!present.has(d)) {
					deps.log(`schedule: gap check failed, ${d} is missing`);
					return null;
				}
			}
			const games = parseNhlGames(responses, from, to);
			if (games === null) deps.log('schedule: games are malformed, results unavailable');
			return { gameDays, games };
		} catch (error) {
			deps.log(`schedule: failed (${errorMessage(error)})`);
			return null;
		}
	}

	async function fetchStandings(date: GameDate): Promise<StandingsSnapshot | null> {
		try {
			let text: string;
			try {
				text = await deps.fetchText(`${STANDINGS_URL}${date}`);
			} catch (error) {
				deps.log(`standings: ${date} fetch failed (${errorMessage(error)})`);
				return null;
			}
			const json = tryParse(text);
			if (json === undefined) {
				deps.log(`standings: ${date} is not valid JSON`);
				return null;
			}
			const snapshot = parseNhlStandings(json, date);
			if (snapshot === null) deps.log(`standings: ${date} is malformed or empty`);
			return snapshot;
		} catch (error) {
			deps.log(`standings: ${date} failed (${errorMessage(error)})`);
			return null;
		}
	}

	async function fetchLogo(abbrev: string, variant: LogoVariant): Promise<string | null> {
		if (!isTeamAbbrev(abbrev)) return null;
		try {
			const text = await deps.fetchText(`${LOGO_URL}${abbrev}_${variant}.svg`);
			if (!isSvgLogo(text)) {
				deps.log(`logos: ${abbrev} ${variant} is not a valid SVG`);
				return null;
			}
			return text;
		} catch (error) {
			deps.log(`logos: ${abbrev} ${variant} fetch failed (${errorMessage(error)})`);
			return null;
		}
	}

	return { league: nhl, fetchSchedule, fetchStandings, fetchLogo };
}
