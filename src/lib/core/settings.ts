import { isGameDate, type GameDate } from './game-date';

export const SETTINGS_VERSION = 1;

export interface LeagueSettings {
	cutoffGameDate: GameDate;
}

export interface WatchSettings {
	followedTeams: string[];
	racePicks: boolean;
}

export interface Settings {
	version: 1;
	leagues: Partial<Record<string, LeagueSettings>>;
	disabledSources: string[];
	/** Optional, so settings saved before the Watch tab keep their exact shape. */
	watch?: Partial<Record<string, WatchSettings>>;
}

const TEAM_ABBREV = /^[A-Z]{3}$/;

function sortedUnique(values: readonly string[]): string[] {
	return [...new Set(values)].sort();
}

/** Malformed watch data never invalidates the settings: bad entries are dropped, bad fields default. */
function parseWatch(value: unknown): Partial<Record<string, WatchSettings>> | undefined {
	if (!isPlainObject(value)) return undefined;
	const watch: Partial<Record<string, WatchSettings>> = {};
	for (const [id, entry] of Object.entries(value)) {
		if (!isPlainObject(entry)) continue;
		const teams = Array.isArray(entry.followedTeams) ? entry.followedTeams : [];
		watch[id] = {
			followedTeams: sortedUnique(
				teams.filter((team): team is string => typeof team === 'string' && TEAM_ABBREV.test(team))
			),
			racePicks: entry.racePicks === true
		};
	}
	return watch;
}

/** Copies `watch` when present, so writers never add or drop the key. */
function keepWatch(settings: Settings | null): Pick<Settings, 'watch'> {
	return settings?.watch === undefined ? {} : { watch: settings.watch };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseSettings(raw: string | null): Settings | null {
	if (raw === null) return null;
	let data: unknown;
	try {
		data = JSON.parse(raw);
	} catch {
		return null;
	}
	if (!isPlainObject(data) || data.version !== SETTINGS_VERSION) return null;
	const { leagues, disabledSources } = data;
	if (!isPlainObject(leagues)) return null;
	if (!Array.isArray(disabledSources) || !disabledSources.every((s) => typeof s === 'string')) {
		return null;
	}
	const parsedLeagues: Partial<Record<string, LeagueSettings>> = {};
	for (const [id, entry] of Object.entries(leagues)) {
		if (isPlainObject(entry) && isGameDate(entry.cutoffGameDate)) {
			parsedLeagues[id] = { cutoffGameDate: entry.cutoffGameDate };
		}
	}
	const watch = parseWatch(data.watch);
	return {
		version: SETTINGS_VERSION,
		leagues: parsedLeagues,
		disabledSources: [...disabledSources],
		...(watch === undefined ? {} : { watch })
	};
}

export function serializeSettings(settings: Settings): string {
	return JSON.stringify(settings);
}

/**
 * The settings after a page is shown again (back/forward restore, tab switch). A hidden page keeps
 * its settings, and so does a change made this session that couldn't be saved (e.g. storage
 * blocked): re-reading storage would silently undo it. Otherwise storage wins, including when it
 * was cleared elsewhere, and also over an unsaved change once storage has changed since that
 * change (another tab wrote: its choice is newer and may be an earlier cutoff).
 */
export function settingsAfterRefresh(state: {
	current: Settings | null;
	stored: Settings | null;
	unsaved: boolean;
	storedChanged: boolean;
	visible: boolean;
}): Settings | null {
	return state.visible && (!state.unsaved || state.storedChanged) ? state.stored : state.current;
}

export function getCutoffGameDate(
	settings: Settings | null,
	leagueId: string,
	today: GameDate
): GameDate | null {
	const cutoff = settings?.leagues[leagueId]?.cutoffGameDate;
	if (cutoff === undefined || cutoff > today) return null;
	return cutoff;
}

export function withCutoff(
	settings: Settings | null,
	leagueId: string,
	cutoffGameDate: GameDate
): Settings {
	return {
		version: SETTINGS_VERSION,
		leagues: { ...settings?.leagues, [leagueId]: { cutoffGameDate } },
		disabledSources: [...(settings?.disabledSources ?? [])],
		...keepWatch(settings)
	};
}

export function withoutCutoff(settings: Settings | null, leagueId: string): Settings | null {
	if (settings === null) return null;
	const leagues = { ...settings.leagues };
	delete leagues[leagueId];
	return {
		version: SETTINGS_VERSION,
		leagues,
		disabledSources: [...settings.disabledSources],
		...keepWatch(settings)
	};
}

/** Enables or disables one news source. Never touches the cutoff. Unknown ids are kept. */
export function withSourceEnabled(
	settings: Settings | null,
	sourceId: string,
	enabled: boolean
): Settings {
	const disabled = new Set(settings?.disabledSources ?? []);
	if (enabled) disabled.delete(sourceId);
	else disabled.add(sourceId);
	return {
		version: SETTINGS_VERSION,
		leagues: { ...settings?.leagues },
		disabledSources: [...disabled].sort(),
		...keepWatch(settings)
	};
}

export function getWatchSettings(settings: Settings | null, leagueId: string): WatchSettings {
	const entry = settings?.watch?.[leagueId];
	return entry === undefined
		? { followedTeams: [], racePicks: false }
		: { followedTeams: [...entry.followedTeams], racePicks: entry.racePicks };
}

function withWatch(settings: Settings | null, leagueId: string, entry: WatchSettings): Settings {
	return {
		version: SETTINGS_VERSION,
		leagues: { ...settings?.leagues },
		disabledSources: [...(settings?.disabledSources ?? [])],
		watch: { ...settings?.watch, [leagueId]: entry }
	};
}

/** Follows or unfollows one team. Never touches the cutoff. */
export function withFollowedTeam(
	settings: Settings | null,
	leagueId: string,
	abbrev: string,
	followed: boolean
): Settings {
	const current = getWatchSettings(settings, leagueId);
	const teams = current.followedTeams.filter((team) => team !== abbrev);
	if (followed) teams.push(abbrev);
	return withWatch(settings, leagueId, { ...current, followedTeams: sortedUnique(teams) });
}

/** Turns the wild-card race picks on or off. Never touches the cutoff. */
export function withRacePicks(settings: Settings | null, leagueId: string, on: boolean): Settings {
	return withWatch(settings, leagueId, { ...getWatchSettings(settings, leagueId), racePicks: on });
}
