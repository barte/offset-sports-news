import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameDate } from '../core/game-date';
import { nhl } from '../leagues/nhl';
import { CutoffState } from './cutoff-state.svelte';
import { SettingsState } from './settings-state.svelte';

// dataUrl reads $app/paths; the state only needs a stable URL here.
vi.mock('../data/data-url', () => ({ dataUrl: (path: string) => `/data/${path}` }));

const gd = (s: string): GameDate => s as GameDate;

const schedule = {
	generatedAt: '2026-12-20T00:00:00Z',
	coverage: { from: '2026-12-01', to: '2026-12-31' },
	gameDays: [
		{ gameDate: '2026-12-10', firstStartUTC: '2026-12-11T00:00:00Z' },
		{ gameDate: '2026-12-12', firstStartUTC: '2026-12-13T00:30:00Z' },
		{ gameDate: '2026-12-16', firstStartUTC: '2026-12-17T00:00:00Z' },
		{ gameDate: '2026-12-22', firstStartUTC: '2026-12-23T00:00:00Z' }
	]
};

let fetchMock: ReturnType<typeof vi.fn>;

function serve(response: () => Response): void {
	fetchMock = vi.fn(() => Promise.resolve(response()));
	vi.stubGlobal('fetch', fetchMock);
}

function setup(
	cutoff: string | null,
	now: () => number = () => 0
): {
	settings: SettingsState;
	state: CutoffState;
} {
	const settings = new SettingsState(() => null);
	if (cutoff !== null) settings.setCutoff(nhl.id, gd(cutoff));
	return { settings, state: new CutoffState(settings, nhl, now) };
}

async function loaded(cutoff: string, now?: () => number): Promise<ReturnType<typeof setup>> {
	serve(() => Response.json(schedule));
	const result = setup(cutoff, now);
	await result.state.loadSchedule();
	return result;
}

beforeEach(() => {
	vi.useFakeTimers({ toFake: ['Date'] });
	vi.setSystemTime(new Date('2026-12-20T17:00:00Z'));
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('CutoffState', () => {
	it("today is the league's local date", () => {
		vi.setSystemTime(new Date('2026-12-20T03:00:00Z'));
		expect(setup(null).state.today).toBe('2026-12-19');
	});

	it('has no cutoff until settings have one', () => {
		const { state } = setup(null);
		expect(state.cutoff).toBeNull();
		expect(state.result).toBeNull();
		expect(state.stepTarget).toBeNull();
	});

	it('ignores a future-dated cutoff', () => {
		expect(setup('2026-12-21').state.cutoff).toBeNull();
	});

	it('uses the D+1 noon fallback before the schedule loads', () => {
		const { state } = setup('2026-12-10');
		expect(state.result).toEqual({
			instant: new Date('2026-12-11T12:00:00Z'),
			nextGameDate: null
		});
		expect(state.scheduleDone).toBe(false);
		expect(state.stepTarget).toBeNull();
	});

	it('uses the loaded schedule and offers the next game day', async () => {
		const { state } = await loaded('2026-12-10');
		expect(fetchMock).toHaveBeenCalledWith('/data/nhl/schedule.json');
		expect(state.scheduleDone).toBe(true);
		expect(state.result).toEqual({
			instant: new Date('2026-12-13T00:30:00Z'),
			nextGameDate: '2026-12-12'
		});
		expect(state.stepTarget).toBe('2026-12-12');
	});

	it('offers no step when the next game day is after today', async () => {
		const { state } = await loaded('2026-12-16');
		expect(state.result?.nextGameDate).toBe('2026-12-22');
		expect(state.stepTarget).toBeNull();
	});

	it('falls back when the schedule cannot be loaded', async () => {
		serve(() => new Response('down', { status: 500 }));
		const { state } = setup('2026-12-10');
		await state.loadSchedule();
		expect(state.scheduleDone).toBe(true);
		expect(state.gameDays).toBeNull();
		expect(state.result).toEqual({
			instant: new Date('2026-12-11T12:00:00Z'),
			nextGameDate: null
		});
		expect(state.stepTarget).toBeNull();
	});

	it('falls back for a malformed schedule', async () => {
		const broken = {
			...schedule,
			gameDays: [...schedule.gameDays, { gameDate: '2026-12-14', firstStartUTC: 5 }]
		};
		serve(() => Response.json(broken));
		const { state } = setup('2026-12-10');
		await state.loadSchedule();
		expect(state.result).toEqual({
			instant: new Date('2026-12-11T12:00:00Z'),
			nextGameDate: null
		});
		expect(state.stepTarget).toBeNull();
	});

	it('is not too old without a cutoff', () => {
		expect(setup(null).state.tooOld).toBe(false);
	});

	it('is too old one day past the data window', () => {
		expect(setup('2026-11-19').state.tooOld).toBe(true);
	});

	it("is not too old on the window's first day", () => {
		expect(setup('2026-11-20').state.tooOld).toBe(false);
	});

	it('has no game days before the schedule loads', () => {
		expect(setup('2026-12-12').state.gameDays).toBeNull();
	});

	it('exposes the game days of a loaded schedule', async () => {
		expect((await loaded('2026-12-12')).state.gameDays).toEqual(schedule.gameDays);
	});

	it('has no game days for a malformed schedule', async () => {
		serve(() => Response.json({ ...schedule, coverage: null }));
		const { state } = setup('2026-12-12');
		await state.loadSchedule();
		expect(state.gameDays).toBeNull();
	});

	it('stepForward moves the cutoff one game day', async () => {
		const { settings, state } = await loaded('2026-12-10');
		state.stepForward();
		expect(settings.current?.leagues.nhl?.cutoffGameDate).toBe('2026-12-12');
		expect(state.cutoff).toBe('2026-12-12');
	});

	it('ignores a second step within the cooldown', async () => {
		const times = [1000, 1999, 2000];
		const { state } = await loaded('2026-12-10', () => times.shift() ?? 0);
		state.stepForward();
		state.stepForward();
		expect(state.cutoff).toBe('2026-12-12');
		state.stepForward();
		expect(state.cutoff).toBe('2026-12-16');
	});

	it('does nothing before the schedule loads', () => {
		const { state } = setup('2026-12-10');
		state.stepForward();
		expect(state.cutoff).toBe('2026-12-10');
	});
});
