import { describe, expect, it } from 'vitest';
import type { GameDay } from '../core/cutoff';
import type { GameDate } from '../core/game-date';
import { groupByGameDay } from './group';
import type { Article } from './types';

const TZ = 'America/New_York';

function art(id: string, iso: string): Article {
	return {
		id,
		sourceId: 's',
		title: id,
		link: 'https://example.com',
		summary: '',
		contentHtml: null,
		published: iso,
		updated: null,
		firstSeen: iso
	};
}

function day(date: string, start: string): GameDay {
	return { gameDate: date as GameDate, firstStartUTC: start };
}

const DAYS = [day('2026-12-08', '2026-12-09T00:00:00Z'), day('2026-12-09', '2026-12-10T00:00:00Z')];

describe('groupByGameDay', () => {
	it('puts a recap posted after midnight in Europe under the game day it is about', () => {
		expect(groupByGameDay([art('a', '2026-12-10T04:12:00Z')], DAYS, TZ)).toEqual([
			{ gameDate: '2026-12-09', articles: [art('a', '2026-12-10T04:12:00Z')] }
		]);
	});
	it("puts an article before a game day's first puck drop under the previous game day", () => {
		expect(groupByGameDay([art('a', '2026-12-09T20:00:00Z')], DAYS, TZ)[0].gameDate).toBe(
			'2026-12-08'
		);
	});
	it('folds days without games into the game day before them', () => {
		const days = [
			day('2026-12-23', '2026-12-24T00:00:00Z'),
			day('2026-12-27', '2026-12-28T00:00:00Z')
		];
		expect(groupByGameDay([art('a', '2026-12-25T15:00:00Z')], days, TZ)[0].gameDate).toBe(
			'2026-12-23'
		);
	});
	it('orders groups newest first and keeps the input order inside a group', () => {
		const input = [
			art('n2', '2026-12-10T05:00:00Z'),
			art('o', '2026-12-09T12:00:00Z'),
			art('n1', '2026-12-10T03:00:00Z')
		];
		expect(
			groupByGameDay(input, DAYS, TZ).map((g) => [g.gameDate, g.articles.map((a) => a.id)])
		).toEqual([
			['2026-12-09', ['n2', 'n1']],
			['2026-12-08', ['o']]
		]);
	});
	it('falls back to the US Eastern date without a schedule', () => {
		expect(groupByGameDay([art('a', '2026-12-10T03:00:00Z')], null, TZ)[0].gameDate).toBe(
			'2026-12-09'
		);
	});
	it('falls back to the US Eastern date before the first known game day', () => {
		expect(groupByGameDay([art('a', '2026-12-01T15:00:00Z')], DAYS, TZ)[0].gameDate).toBe(
			'2026-12-01'
		);
	});
	it('ignores game days with an invalid start', () => {
		const days = [...DAYS, day('2026-12-10', 'not a time')];
		expect(groupByGameDay([art('a', '2026-12-11T01:00:00Z')], days, TZ)[0].gameDate).toBe(
			'2026-12-09'
		);
	});
	it('keeps every article exactly once', () => {
		const input = [
			art('before1', '2026-11-30T15:00:00Z'),
			art('before2', '2026-12-05T12:00:00Z'),
			art('day1', '2026-12-09T10:00:00Z'),
			art('day2', '2026-12-10T05:00:00Z'),
			art('after', '2026-12-15T12:00:00Z'),
			art('offday', '2026-12-12T18:00:00Z')
		];
		const out = groupByGameDay(input, DAYS, TZ).flatMap((g) => g.articles.map((a) => a.id));
		expect(out.sort()).toEqual(input.map((a) => a.id).sort());
		expect(groupByGameDay(input, null, TZ).flatMap((g) => g.articles)).toHaveLength(input.length);
	});
	it('drops an article without an effective timestamp', () => {
		const bad = { ...art('x', '2026-12-10T03:00:00Z'), published: 'garbage' };
		expect(groupByGameDay([bad], DAYS, TZ)).toEqual([]);
	});
	it('puts an article exactly at a first puck drop into that game day', () => {
		expect(groupByGameDay([art('a', '2026-12-10T00:00:00Z')], DAYS, TZ)[0].gameDate).toBe(
			'2026-12-09'
		);
	});
	it('keeps each article once and correct with duplicate and unsorted game days', () => {
		const days = [DAYS[1], DAYS[0], DAYS[1], DAYS[0]];
		const input = [art('a', '2026-12-09T12:00:00Z'), art('b', '2026-12-10T12:00:00Z')];
		const groups = groupByGameDay(input, days, TZ);
		expect(groups.map((g) => [g.gameDate, g.articles.map((x) => x.id)])).toEqual([
			['2026-12-09', ['b']],
			['2026-12-08', ['a']]
		]);
	});
});
