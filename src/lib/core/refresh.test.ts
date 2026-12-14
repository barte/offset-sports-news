import { describe, expect, it } from 'vitest';
import type { GameDate } from './game-date';
import { afterRefresh, type RefreshState } from './refresh';
import { serializeSettings, withCutoff, type Settings } from './settings';
import type { ThemeChoice } from './theme';

const A = withCutoff(null, 'nhl', '2026-12-10' as GameDate);
const B = withCutoff(null, 'nhl', '2026-12-12' as GameDate);
const text = (settings: Settings): string => serializeSettings(settings);

describe('afterRefresh', () => {
	const base: RefreshState<Settings | null> = {
		current: A,
		stored: B,
		storedText: text(B),
		unsaved: false,
		storedAtFailure: null,
		visible: true
	};

	it('takes storage when visible and the last change was saved', () => {
		const result = afterRefresh(base);
		expect(result).toEqual({ value: B, unsaved: false });
		expect(result.value).toBe(B);
	});

	it('clears here when storage was cleared elsewhere', () =>
		expect(afterRefresh({ ...base, stored: null, storedText: null })).toEqual({
			value: null,
			unsaved: false
		}));

	it('keeps the current value while hidden', () => {
		const result = afterRefresh({ ...base, visible: false });
		expect(result).toEqual({ value: A, unsaved: false });
		expect(result.value).toBe(A);
	});

	it('keeps an unsaved change when storage is unchanged since the failure', () => {
		const result = afterRefresh({ ...base, unsaved: true, storedAtFailure: text(B) });
		expect(result).toEqual({ value: A, unsaved: true });
		expect(result.value).toBe(A);
	});

	it('keeps an unsaved change when storage was and is empty', () =>
		expect(
			afterRefresh({
				...base,
				stored: null,
				storedText: null,
				unsaved: true,
				storedAtFailure: null
			})
		).toEqual({ value: A, unsaved: true }));

	it('takes storage over an unsaved change once another tab wrote', () => {
		const earlier = withCutoff(null, 'nhl', '2026-12-08' as GameDate);
		const result = afterRefresh({
			...base,
			current: B,
			stored: earlier,
			storedText: text(earlier),
			unsaved: true,
			storedAtFailure: text(A)
		});
		expect(result).toEqual({ value: earlier, unsaved: false });
		expect(result.value).toBe(earlier);
	});

	it('takes cleared storage over an unsaved change', () =>
		expect(
			afterRefresh({
				...base,
				stored: null,
				storedText: null,
				unsaved: true,
				storedAtFailure: text(B)
			})
		).toEqual({ value: null, unsaved: false }));

	it('keeps an unsaved change while hidden', () =>
		expect(
			afterRefresh({ ...base, unsaved: true, storedAtFailure: text(B), visible: false })
		).toEqual({ value: A, unsaved: true }));

	it('keeps unsaved while hidden even when storage changed', () =>
		expect(
			afterRefresh({ ...base, unsaved: true, storedAtFailure: text(A), visible: false })
		).toEqual({ value: A, unsaved: true }));

	it('ignores storedAtFailure when the last change was saved', () =>
		expect(afterRefresh({ ...base, unsaved: false, storedAtFailure: text(B) })).toEqual({
			value: B,
			unsaved: false
		}));

	describe('with a theme choice', () => {
		const theme: RefreshState<ThemeChoice> = {
			current: 'dark',
			stored: 'system',
			storedText: 'system',
			unsaved: true,
			storedAtFailure: 'system',
			visible: true
		};

		it('keeps an unsaved theme choice while storage is unchanged', () =>
			expect(afterRefresh(theme)).toEqual({ value: 'dark', unsaved: true }));

		it("takes another tab's theme choice after a failed save", () =>
			expect(afterRefresh({ ...theme, stored: 'light', storedText: 'light' })).toEqual({
				value: 'light',
				unsaved: false
			}));
	});
});
