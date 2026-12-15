import { getContext, setContext } from 'svelte';
import type { Cutoff, GameDay } from '../core/cutoff';
import { canStepForward, isOlderThanWindow, stepForwardTarget } from '../core/games';
import { todayInTimeZone, type GameDate } from '../core/game-date';
import { cutoffFor, validGameDays } from '../core/schedule-cutoff';
import { getCutoffGameDate } from '../core/settings';
import type { LeagueConfig } from '../leagues/types';
import { dataUrl } from '../data/data-url';
import { fetchJson } from '../data/fetch-json';
import type { SettingsState } from './settings-state.svelte';

/** The cutoff for one league, derived from settings and the schedule, shared by all pages. */
export class CutoffState {
	readonly today: GameDate;
	readonly cutoff: GameDate | null;
	/** True when the cutoff is older than the data the site keeps: pages show a notice, not content. */
	readonly tooOld: boolean;
	readonly result: Cutoff | null;
	readonly stepTarget: GameDate | null;
	/** The loaded schedule's game days, or null until a well-formed schedule has loaded. */
	readonly gameDays: GameDay[] | null;

	/** Untrusted JSON: cutoffFor and validGameDays validate it on every read. */
	#schedule = $state<unknown>(null);
	#scheduleDone = $state(false);
	#lastStepAt: number | null = null;

	readonly #settings: SettingsState;
	readonly #league: LeagueConfig;
	readonly #now: () => number;

	constructor(settings: SettingsState, league: LeagueConfig, now: () => number) {
		this.#settings = settings;
		this.#league = league;
		this.#now = now;
		// Read once at construction, like the pages did before.
		// eslint-disable-next-line svelte/prefer-svelte-reactivity
		this.today = todayInTimeZone(new Date(), league.timeZone);
		const today = this.today;
		this.cutoff = $derived(getCutoffGameDate(settings.current, league.id, today));
		this.tooOld = $derived(this.cutoff !== null && isOlderThanWindow(this.cutoff, today));
		// cutoffFor validates the schedule and falls back conservatively when it is null.
		this.result = $derived(this.cutoff === null ? null : cutoffFor(this.cutoff, this.#schedule));
		// Only once the schedule is known: the fallback instant never offers a step.
		this.stepTarget = $derived(this.#scheduleDone ? stepForwardTarget(this.result, today) : null);
		this.gameDays = $derived(validGameDays(this.#schedule));
	}

	get scheduleDone(): boolean {
		return this.#scheduleDone;
	}

	async loadSchedule(): Promise<void> {
		const file = await fetchJson(dataUrl(`${this.#league.id}/schedule.json`));
		this.#schedule = file;
		this.#scheduleDone = true;
	}

	/** Moves the cutoff one game day, at most once per cooldown so a double click cannot skip a day. */
	stepForward(): void {
		const now = this.#now();
		if (this.stepTarget === null || !canStepForward(this.#lastStepAt, now)) return;
		this.#lastStepAt = now;
		this.#settings.setCutoff(this.#league.id, this.stepTarget);
	}
}

const CONTEXT_KEY = Symbol('cutoff-state');

export function setCutoffContext(state: CutoffState): void {
	setContext(CONTEXT_KEY, state);
}

export function getCutoffContext(): CutoffState {
	const state = getContext<CutoffState | undefined>(CONTEXT_KEY);
	if (!state)
		throw new Error('Cutoff context is not set. Call setCutoffContext in a parent component.');
	return state;
}
