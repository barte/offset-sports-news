import { getContext, setContext } from 'svelte';
import type { Cutoff } from '../core/cutoff';
import { stepForwardTarget } from '../core/games';
import { todayInTimeZone, type GameDate } from '../core/game-date';
import { cutoffFor } from '../core/schedule-cutoff';
import { getCutoffGameDate } from '../core/settings';
import type { LeagueConfig, ScheduleFile } from '../leagues/types';
import { dataUrl } from '../news/data-url';
import { fetchJson } from '../news/load';
import type { SettingsState } from './settings-state.svelte';

/** The cutoff for one league, derived from settings and the schedule, shared by all pages. */
export class CutoffState {
	readonly today: GameDate;
	schedule = $state<ScheduleFile | null>(null);
	scheduleDone = $state(false);

	readonly #settings: SettingsState;
	readonly #league: LeagueConfig;

	cutoff: GameDate | null;
	result: Cutoff | null;
	stepTarget: GameDate | null;

	constructor(settings: SettingsState, league: LeagueConfig) {
		this.#settings = settings;
		this.#league = league;
		// Read once at construction, like the pages did before.
		// eslint-disable-next-line svelte/prefer-svelte-reactivity
		this.today = todayInTimeZone(new Date(), league.timeZone);
		const today = this.today;
		this.cutoff = $derived(getCutoffGameDate(settings.current, league.id, today));
		// cutoffFor validates the schedule and falls back conservatively when it is null.
		this.result = $derived(this.cutoff === null ? null : cutoffFor(this.cutoff, this.schedule));
		// Only once the schedule is known: the fallback instant never offers a step.
		this.stepTarget = $derived(this.scheduleDone ? stepForwardTarget(this.result, today) : null);
	}

	async loadSchedule(): Promise<void> {
		const file = await fetchJson<ScheduleFile>(dataUrl('nhl/schedule.json'));
		this.schedule = file;
		this.scheduleDone = true;
	}

	stepForward(): void {
		if (this.stepTarget === null) return;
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
