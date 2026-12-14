import { describe, expect, it } from 'vitest';
import type { GameDate } from '../core/game-date';
import { SettingsState } from './settings-state.svelte';

describe('SettingsState', () => {
	it('exposes the current settings for reading', () => {
		const state = new SettingsState(() => null);
		state.setCutoff('nhl', '2026-12-10' as GameDate);
		expect(state.current?.leagues.nhl?.cutoffGameDate).toBe('2026-12-10');
	});

	it('cannot be assigned from outside', () => {
		const state = new SettingsState(() => null);
		expect(() => {
			// @ts-expect-error current is read-only outside the class
			state.current = null;
		}).toThrow(TypeError);
	});

	it('cannot be changed in place from outside', () => {
		const state = new SettingsState(() => null);
		state.setCutoff('nhl', '2026-12-10' as GameDate);
		state.setSourceEnabled('sportsnet', false);
		const current = state.current;
		if (current === null) throw new Error('expected settings');
		expect(() => {
			current.leagues.nhl = { cutoffGameDate: '2026-12-20' as GameDate };
		}).toThrow(TypeError);
		expect(() => current.disabledSources.push('x')).toThrow(TypeError);
		expect(state.current?.leagues.nhl?.cutoffGameDate).toBe('2026-12-10');
	});
});
