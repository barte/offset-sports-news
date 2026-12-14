import type { GameDayPick, UpcomingGame } from '../core/games';
import { parseInstant } from '../core/instant';
import { wildCardView } from './nhl-wild-card';
import type { StandingsRow, StandingsSnapshot } from './types';

/**
 * The NHL wild-card race as of one game day, for ranking the next game day's games. Every input
 * is fixed at the user's game day (the standings for exactly D and the next day's matchups), so
 * the picks never change once those games are played.
 */

export interface RaceStatus {
	abbrev: string;
	conference: string;
	inPlayoffSpot: boolean;
	/** In teams: 'WC1', 'WC2' or e.g. '3rd Atlantic' (divisionRank ordinal + divisionName). Out teams: ''. */
	spot: string;
	/** Points to the line, never negative: in teams vs the first team out (wildCardRank 3), out teams vs WC2. */
	distance: number;
	/** An in team with fewer points than the first team out (distance clamped to 0). */
	behindOnPoints: boolean;
	gamesPlayed: number;
	/** Games played by the team this one is measured against, minus this team's. */
	gamesInHand: number;
}

export interface WatchGame extends UpcomingGame {
	reason: string | null;
}

export type RaceList =
	{ kind: 'off' } | { kind: 'unavailable' } | { kind: 'ready'; games: WatchGame[] };

export type GamesToWatch =
	| { kind: 'nothingChosen' }
	| { kind: 'unavailable' }
	| { kind: 'notYetPublished' }
	| { kind: 'notRegularSeason' }
	| {
			kind: 'ready';
			/** True when any team is followed, so a day without their games can say so. */
			followsTeams: boolean;
			yourTeams: WatchGame[];
			race: RaceList;
	  };

export interface GamesToWatchInput {
	/**
	 * null when the next game day's file is missing or invalid; notYetPublished when that day is
	 * further ahead than the games data reaches (a long break), so its file can't exist yet.
	 */
	day: GameDayPick | { kind: 'notYetPublished' } | null;
	standings: StandingsSnapshot | null;
	followedTeams: readonly string[];
	racePicks: boolean;
	seasonGames: number;
}

const RACE_LIST_SIZE = 3;
/** A team at least this many games ahead of its reference team gets "N games in hand". */
const GAMES_IN_HAND_SHOWN = 2;
const ORDINALS = ['1st', '2nd', '3rd'];

/** Points window for "in the race": shrinks as games run out, never wider than what can be caught. */
export function raceWindow(gamesLeft: number): number {
	const left = Math.max(0, gamesLeft);
	return Math.min(2 * left, Math.ceil(0.4 * left) + 2);
}

function inStatus(team: StandingsRow, spot: string, firstOut: StandingsRow): RaceStatus {
	const cushion = team.points - firstOut.points;
	return {
		abbrev: team.teamAbbrev,
		conference: team.conference,
		inPlayoffSpot: true,
		spot,
		distance: Math.max(0, cushion),
		behindOnPoints: cushion < 0,
		gamesPlayed: team.gamesPlayed,
		gamesInHand: firstOut.gamesPlayed - team.gamesPlayed
	};
}

function outStatus(team: StandingsRow, wc2: StandingsRow): RaceStatus {
	return {
		abbrev: team.teamAbbrev,
		conference: team.conference,
		inPlayoffSpot: false,
		spot: '',
		distance: Math.max(0, wc2.points - team.points),
		behindOnPoints: false,
		gamesPlayed: team.gamesPlayed,
		gamesInHand: wc2.gamesPlayed - team.gamesPlayed
	};
}

/** Every team's position relative to its conference's playoff line, or null if the table is unusable. */
export function raceStatuses(snapshot: StandingsSnapshot): Map<string, RaceStatus> | null {
	const statuses = new Map<string, RaceStatus>();
	for (const conference of ['E', 'W']) {
		const view = wildCardView(snapshot, conference);
		if (view === null || view.rest.length === 0) return null;
		const [wc1, wc2] = view.wildCard;
		const firstOut = view.rest[0];
		for (const division of view.divisions) {
			for (const team of division.teams) {
				const spot = `${ORDINALS[team.divisionRank - 1]} ${division.name}`;
				statuses.set(team.teamAbbrev, inStatus(team, spot, firstOut));
			}
		}
		statuses.set(wc1.teamAbbrev, inStatus(wc1, 'WC1', firstOut));
		statuses.set(wc2.teamAbbrev, inStatus(wc2, 'WC2', firstOut));
		for (const team of view.rest) statuses.set(team.teamAbbrev, outStatus(team, wc2));
	}
	return statuses;
}

export function isInRace(status: RaceStatus, seasonGames: number): boolean {
	const gamesLeft = Math.max(0, seasonGames - status.gamesPlayed);
	return gamesLeft > 0 && status.distance <= raceWindow(gamesLeft);
}

function points(n: number): string {
	return `${n} ${n === 1 ? 'pt' : 'pts'}`;
}

function inHand(status: RaceStatus): string {
	return status.gamesInHand >= GAMES_IN_HAND_SHOWN ? `, ${status.gamesInHand} games in hand` : '';
}

/** Short status, e.g. "WC2, 3 pts clear" or "1 pt out"; `long` spells out what an out team is out of. */
function statusText(status: RaceStatus, long = false): string {
	if (status.inPlayoffSpot) {
		const where = status.behindOnPoints
			? 'behind the first team out on points'
			: status.distance === 0
				? 'level with the first team out'
				: `${points(status.distance)} clear`;
		return `${status.spot}, ${where}${inHand(status)}`;
	}
	if (status.distance === 0) return `level with WC2${inHand(status)}`;
	return `${points(status.distance)} out${long ? ' of a wild-card spot' : ''}${inHand(status)}`;
}

interface Ranked {
	tier: 1 | 2 | 3;
	distance: number;
	reason: string;
}

/** Tier, distance and reason for a game with at least one team in the race; null otherwise. */
function rankGame(
	game: UpcomingGame,
	statuses: Map<string, RaceStatus>,
	seasonGames: number
): Ranked | null {
	const racing = (abbrev: string): RaceStatus | null => {
		const status = statuses.get(abbrev);
		return status !== undefined && isInRace(status, seasonGames) ? status : null;
	};
	const away = racing(game.away.abbrev);
	const home = racing(game.home.abbrev);
	if (away !== null && home !== null) {
		const [a, h] = [away, home].map((status) => `${status.abbrev} (${statusText(status)})`);
		const distance = away.distance + home.distance;
		return away.conference === home.conference
			? { tier: 1, distance, reason: `Four-point game: ${a} vs ${h}` }
			: { tier: 3, distance, reason: `Both in the race: ${a} · ${h}` };
	}
	const one = away ?? home;
	if (one === null) return null;
	return { tier: 2, distance: one.distance, reason: `${one.abbrev}: ${statusText(one, true)}` };
}

function startMs(game: UpcomingGame): number {
	return parseInstant(game.startTimeUTC)?.getTime() ?? Number.POSITIVE_INFINITY;
}

function byStart(a: UpcomingGame, b: UpcomingGame): number {
	return startMs(a) - startMs(b) || a.id - b.id;
}

function toWatchGame(game: UpcomingGame, reason: string | null): WatchGame {
	return {
		id: game.id,
		startTimeUTC: game.startTimeUTC,
		away: { abbrev: game.away.abbrev, name: game.away.name },
		home: { abbrev: game.home.abbrev, name: game.home.name },
		reason
	};
}

/** The followed teams' games plus the top race games for one game day, each with its reason. */
export function gamesToWatch(input: GamesToWatchInput): GamesToWatch {
	const { day, standings, followedTeams, racePicks, seasonGames } = input;
	if (followedTeams.length === 0 && !racePicks) return { kind: 'nothingChosen' };
	if (day === null) return { kind: 'unavailable' };
	if (day.kind === 'notYetPublished') return { kind: 'notYetPublished' };
	if (day.kind === 'notRegularSeason') return { kind: 'notRegularSeason' };

	const statuses = standings === null ? null : raceStatuses(standings);
	const rank = (game: UpcomingGame): Ranked | null =>
		statuses === null ? null : rankGame(game, statuses, seasonGames);
	const followed = new Set(followedTeams);
	const isFollowed = (game: UpcomingGame): boolean =>
		followed.has(game.away.abbrev) || followed.has(game.home.abbrev);

	const games = [...day.games].sort(byStart);
	const yourTeams = games
		.filter(isFollowed)
		.map((game) => toWatchGame(game, rank(game)?.reason ?? null));

	let race: RaceList;
	if (!racePicks) race = { kind: 'off' };
	else if (statuses === null) race = { kind: 'unavailable' };
	else {
		const ranked = games
			.filter((game) => !isFollowed(game))
			.flatMap((game) => {
				const r = rank(game);
				return r === null ? [] : [{ game, ...r }];
			})
			.sort((a, b) => a.tier - b.tier || a.distance - b.distance || byStart(a.game, b.game));
		race = {
			kind: 'ready',
			games: ranked.slice(0, RACE_LIST_SIZE).map(({ game, reason }) => toWatchGame(game, reason))
		};
	}
	return { kind: 'ready', followsTeams: followedTeams.length > 0, yourTeams, race };
}
