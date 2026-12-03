import { isGameDate, type GameDate } from './game-date';

export const SETTINGS_VERSION = 1;

export interface LeagueSettings {
	cutoffGameDate: GameDate;
}

export interface Settings {
	version: 1;
	leagues: Partial<Record<string, LeagueSettings>>;
	disabledSources: string[];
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
	return {
		version: SETTINGS_VERSION,
		leagues: parsedLeagues,
		disabledSources: [...disabledSources]
	};
}

export function serializeSettings(settings: Settings): string {
	return JSON.stringify(settings);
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
		disabledSources: [...(settings?.disabledSources ?? [])]
	};
}

export function withoutCutoff(settings: Settings | null, leagueId: string): Settings | null {
	if (settings === null) return null;
	const leagues = { ...settings.leagues };
	delete leagues[leagueId];
	return { version: SETTINGS_VERSION, leagues, disabledSources: [...settings.disabledSources] };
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
		disabledSources: [...disabled].sort()
	};
}
