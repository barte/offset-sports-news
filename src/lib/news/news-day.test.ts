import { describe, expect, it } from 'vitest';
import type { GameDay } from '../core/cutoff';
import type { GameDate } from '../core/game-date';
import { groupByGameDay, type NewsGroup } from './group';
import { pickNewsDay } from './news-day';
import { selectVisibleArticles } from './select';
import type { Article } from './types';

function article(id: string, sourceId: string, iso: string): Article {
	return {
		id,
		sourceId,
		title: id,
		link: `https://example.test/${id}`,
		summary: '',
		contentHtml: null,
		published: iso,
		updated: null,
		firstSeen: iso
	};
}

function group(gameDate: string, ...ids: string[]): NewsGroup {
	return {
		gameDate: gameDate as GameDate,
		articles: ids.map((id) => article(id, 'dailyfaceoff', `${gameDate}T20:00:00.000Z`))
	};
}

const G16 = group('2026-12-16', 'a', 'b');
const G15 = group('2026-12-15', 'c');
const G13 = group('2026-12-13', 'd');
// Newest first, as groupByGameDay returns them; the 14th has no articles.
const GROUPS = [G16, G15, G13];

describe('pickNewsDay', () => {
	it('shows the requested day with its neighbours', () =>
		expect(pickNewsDay(GROUPS, '2026-12-15')).toEqual({
			group: G15,
			earlier: '2026-12-13',
			later: '2026-12-16'
		}));
	it('opens on the newest day without a request', () =>
		expect(pickNewsDay(GROUPS, null)).toEqual({ group: G16, earlier: '2026-12-15', later: null }));
	it('has no later day on the newest day', () =>
		expect(pickNewsDay(GROUPS, '2026-12-16')?.later).toBeNull());
	it('has no earlier day on the oldest day', () =>
		expect(pickNewsDay(GROUPS, '2026-12-13')).toEqual({
			group: G13,
			earlier: null,
			later: '2026-12-15'
		}));
	it.each([
		'',
		'2026-12-14',
		'2026-12-17',
		'2026-02-30',
		'12/15/2026',
		' 2026-12-15',
		'2026-12-15T00:00:00Z',
		'3'
	])('shows the newest day for %j', (requested) =>
		expect(pickNewsDay(GROUPS, requested)?.group).toBe(G16)
	);
	it('returns null without days', () => expect(pickNewsDay([], '2026-12-15')).toBeNull());
	it('has no neighbours for a single day', () =>
		expect(pickNewsDay([G15], null)).toEqual({ group: G15, earlier: null, later: null }));

	describe('with the real filter', () => {
		const gameDays: GameDay[] = ['14', '15', '16', '17'].map((d) => ({
			gameDate: `2026-12-${d}` as GameDate,
			firstStartUTC: `2026-12-${Number(d) + 1}T00:00:00Z`
		}));
		// The cutoff for game date 2026-12-15: the first start of game date 2026-12-16.
		const instant = new Date('2026-12-17T00:00:00Z');
		const articles = [
			article('a', 'dailyfaceoff', '2026-12-16T03:00:00Z'), // game day 15
			article('b', 'cbs', '2026-12-15T05:00:00Z'), // game day 14
			article('c', 'dailyfaceoff', '2026-12-18T03:00:00Z') // game day 17, after the cutoff
		];
		function groupsFor(disabled: string[]): NewsGroup[] {
			const visible = selectVisibleArticles(articles, instant, disabled, ['dailyfaceoff', 'cbs']);
			return groupByGameDay(visible, gameDays, 'America/New_York');
		}

		it('never shows a day after the cutoff', () => {
			const day = pickNewsDay(groupsFor([]), '2026-12-17');
			expect(day?.group.gameDate).toBe('2026-12-15');
			expect(day?.later).toBeNull();
			expect(day?.group.articles.map((a) => a.id)).not.toContain('c');
		});
		it('drops a day whose only source is switched off', () => {
			const groups = groupsFor(['cbs']);
			expect(pickNewsDay(groups, null)?.earlier).toBeNull();
			expect(pickNewsDay(groups, '2026-12-14')?.group.gameDate).toBe('2026-12-15');
		});
	});
});
