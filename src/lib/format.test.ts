import { describe, expect, it } from 'vitest';
import type { GameDate } from './core/game-date';
import {
	cutoffWindowText,
	formatArticleTime,
	formatGameDate,
	formatGameTime,
	formatPointPct,
	formatShortGameDate,
	formatWeekdayShortDate,
	formatSigned,
	resultStatusLabel
} from './format';

describe('formatGameDate', () => {
	it('formats a game date for display', () => {
		expect(formatGameDate('2026-12-02' as GameDate)).toBe('Wed, Dec 2, 2026');
	});
});

describe('formatArticleTime', () => {
	it('formats article time in a given zone', () => {
		expect(
			formatArticleTime('2026-12-02T20:00:00.000Z', 'Europe/Stockholm').replace(/\s/g, ' ')
		).toBe('Wed, Dec 2, 21:00');
	});
	it('uses a 24-hour clock with 00 for the midnight hour', () => {
		expect(
			formatArticleTime('2026-12-02T23:05:00.000Z', 'Europe/Stockholm').replace(/\s/g, ' ')
		).toBe('Thu, Dec 3, 00:05');
	});
	it('returns an empty string for an unparseable ISO string', () => {
		expect(formatArticleTime('not a date', 'UTC')).toBe('');
	});
});

describe('cutoffWindowText', () => {
	it('names the next game day when it is known', () => {
		expect(
			cutoffWindowText('2026-12-07' as GameDate, {
				instant: new Date('2026-12-09T00:00:00Z'),
				nextGameDate: '2026-12-08' as GameDate
			})
		).toBe(
			"Game dates follow North American time. You'll see news from before the games of Tue, Dec 8, 2026 start."
		);
	});

	it('explains the fallback without clock times', () => {
		expect(
			cutoffWindowText('2026-12-07' as GameDate, {
				instant: new Date('2026-12-08T12:00:00Z'),
				nextGameDate: null
			})
		).toBe(
			"The schedule after Mon, Dec 7, 2026 isn't known yet, so you'll see news up to the morning after it (North American time)."
		);
	});
});

describe('formatPointPct', () => {
	it('drops the leading zero below 1', () => {
		expect(formatPointPct(0.6724)).toBe('.672');
		expect(formatPointPct(0.5)).toBe('.500');
		expect(formatPointPct(0)).toBe('.000');
	});
	it('keeps 1.000', () => {
		expect(formatPointPct(1)).toBe('1.000');
	});
	it('returns an empty string for non-finite input', () => {
		expect(formatPointPct(NaN)).toBe('');
		expect(formatPointPct(Infinity)).toBe('');
	});
});

describe('formatSigned', () => {
	it('adds a plus sign to positive numbers only', () => {
		expect(formatSigned(14)).toBe('+14');
		expect(formatSigned(-3)).toBe('-3');
		expect(formatSigned(0)).toBe('0');
		expect(formatSigned(-0)).toBe('0');
	});
	it('returns an empty string for non-finite input', () => {
		expect(formatSigned(NaN)).toBe('');
		expect(formatSigned(-Infinity)).toBe('');
	});
});

describe('formatGameTime', () => {
	it('formats a start time in a given zone', () => {
		expect(formatGameTime('2026-12-02T00:00:00Z', 'America/New_York').replace(/\s/g, ' ')).toBe(
			'19:00'
		);
	});
	it('uses a 24-hour clock: two-digit hours and 00 for the midnight hour', () => {
		expect(formatGameTime('2026-12-08T00:00:00Z', 'Europe/Stockholm')).toBe('01:00');
		expect(formatGameTime('2026-12-07T23:30:00Z', 'Europe/Stockholm')).toBe('00:30');
		expect(formatGameTime('2026-12-07T18:00:00Z', 'Europe/Stockholm')).toBe('19:00');
	});
	it('returns an empty string for an unparseable ISO string', () => {
		expect(formatGameTime('not a date', 'UTC')).toBe('');
	});
});

describe('formatShortGameDate', () => {
	it.each([
		['2026-12-09', 'Dec 9'],
		['2027-01-01', 'Jan 1'],
		['2026-12-31', 'Dec 31']
	] as const)('%s → %s', (d, e) => expect(formatShortGameDate(d as GameDate)).toBe(e));
});

describe('formatWeekdayShortDate', () => {
	it.each([
		['2027-03-01', 'Mon, Mar 1'],
		['2026-12-19', 'Sat, Dec 19']
	] as const)('%s → %s', (d, e) => expect(formatWeekdayShortDate(d as GameDate)).toBe(e));
});

describe('resultStatusLabel', () => {
	it.each([
		[{ kind: 'final', awayScore: 1, homeScore: 2, end: 'REG' }, 'Final'],
		[{ kind: 'final', awayScore: 3, homeScore: 2, end: 'OT' }, 'Final/OT'],
		[{ kind: 'final', awayScore: 2, homeScore: 3, end: 'SO' }, 'Final/SO'],
		[{ kind: 'postponed' }, 'Postponed'],
		[{ kind: 'notFinal' }, 'Not final']
	] as const)('labels %o as %s', (outcome, expected) =>
		expect(resultStatusLabel(outcome)).toBe(expected)
	);
});
