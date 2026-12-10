import type { StandingsViewKind } from './standings-views';

export interface StandingsQuery {
	view: StandingsViewKind;
	conference: 'E' | 'W';
}

export const STANDINGS_VIEWS: readonly { kind: StandingsViewKind; label: string }[] = [
	{ kind: 'wildcard', label: 'Wild card' },
	{ kind: 'division', label: 'Division' },
	{ kind: 'conference', label: 'Conference' },
	{ kind: 'league', label: 'League' }
];

/**
 * Reads the Standings page's `view` and `conference` parameters. Anything missing or unknown
 * falls back to the wild-card view of the East, so old and hand-edited links still work.
 */
export function parseStandingsQuery(params: Pick<URLSearchParams, 'get'>): StandingsQuery {
	const view = STANDINGS_VIEWS.find((entry) => entry.kind === params.get('view'))?.kind;
	return {
		view: view ?? 'wildcard',
		conference: params.get('conference') === 'W' ? 'W' : 'E'
	};
}

/** The query string for a view; it always carries the conference so it survives League. */
export function standingsQueryString(query: StandingsQuery): string {
	return `view=${query.view}&conference=${query.conference}`;
}
