import { describe, expect, it } from 'vitest';
import { STANDINGS_VIEWS, parseStandingsQuery, standingsQueryString } from './standings-query';

describe('parseStandingsQuery', () => {
	it('defaults to wild card / East', () => {
		expect(parseStandingsQuery(new URLSearchParams(''))).toEqual({
			view: 'wildcard',
			conference: 'E'
		});
	});

	it('reads every view and W', () => {
		for (const v of ['wildcard', 'division', 'conference', 'league'] as const) {
			expect(parseStandingsQuery(new URLSearchParams(`view=${v}&conference=W`))).toEqual({
				view: v,
				conference: 'W'
			});
		}
	});

	it('falls back on unknown or differently cased values', () => {
		expect(parseStandingsQuery(new URLSearchParams('view=LEAGUE&conference=w'))).toEqual({
			view: 'wildcard',
			conference: 'E'
		});
		expect(parseStandingsQuery(new URLSearchParams('view=&conference=X'))).toEqual({
			view: 'wildcard',
			conference: 'E'
		});
	});

	it("keeps today's links working", () => {
		expect(parseStandingsQuery(new URLSearchParams('conference=W'))).toEqual({
			view: 'wildcard',
			conference: 'W'
		});
	});
});

describe('standingsQueryString', () => {
	it('always carries the conference, so League and back keeps it', () => {
		const q = { view: 'league', conference: 'W' } as const;
		expect(standingsQueryString(q)).toBe('view=league&conference=W');
		expect(parseStandingsQuery(new URLSearchParams(standingsQueryString(q)))).toEqual(q);
	});
});

describe('STANDINGS_VIEWS', () => {
	it('lists the four views in order with their labels', () => {
		expect(STANDINGS_VIEWS).toEqual([
			{ kind: 'wildcard', label: 'Wild card' },
			{ kind: 'division', label: 'Division' },
			{ kind: 'conference', label: 'Conference' },
			{ kind: 'league', label: 'League' }
		]);
	});
});
