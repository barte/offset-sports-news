import { describe, expect, it } from 'vitest';
import type { GameDate } from '../core/game-date';
import { restoreAction, shouldResetDay } from './page-memory';

const D10 = '2026-12-10' as GameDate;
const D11 = '2026-12-11' as GameDate;

describe('shouldResetDay', () => {
	it('only records on the first run', () =>
		expect(shouldResetDay(undefined, D10, true)).toBe(false));
	it('resets when the cutoff moves', () => expect(shouldResetDay(D10, D11, true)).toBe(true));
	it('resets when the cutoff is cleared', () => expect(shouldResetDay(D10, null, true)).toBe(true));
	it('resets when a cutoff is set', () => expect(shouldResetDay(null, D10, true)).toBe(true));
	it('keeps the day for an unchanged cutoff', () =>
		expect(shouldResetDay(D10, D10, true)).toBe(false));
	it('does nothing without a date parameter', () =>
		expect(shouldResetDay(D10, D11, false)).toBe(false));
});

describe('restoreAction', () => {
	it('restores the scroll position for the same cutoff', () =>
		expect(restoreAction({ cutoff: D10, scrollY: 1315 }, D10, true)).toEqual({
			kind: 'scroll',
			y: 1315
		}));
	it('restores the top of the page too', () =>
		expect(restoreAction({ cutoff: D10, scrollY: 0 }, D10, false)).toEqual({
			kind: 'scroll',
			y: 0
		}));
	it('goes to the newest day when the cutoff changed since the page was left', () =>
		expect(restoreAction({ cutoff: D10, scrollY: 900 }, D11, true)).toEqual({ kind: 'reset' }));
	it('does nothing on the newest day when the cutoff changed', () =>
		expect(restoreAction({ cutoff: D10, scrollY: 900 }, D11, false)).toEqual({ kind: 'none' }));
	it('compares a cleared cutoff like any other', () =>
		expect(restoreAction({ cutoff: null, scrollY: 10 }, D10, true)).toEqual({ kind: 'reset' }));
	it.each([
		null,
		undefined,
		42,
		'x',
		[],
		{},
		{ cutoff: D10 },
		{ cutoff: D10, scrollY: '5' },
		{ cutoff: D10, scrollY: -5 },
		{ cutoff: D10, scrollY: Number.NaN },
		{ cutoff: D10, scrollY: Number.POSITIVE_INFINITY },
		{ cutoff: 7, scrollY: 5 }
	])('does nothing for an unreadable saved value %j', (saved) =>
		expect(restoreAction(saved, D10, true)).toEqual({ kind: 'none' })
	);
});
