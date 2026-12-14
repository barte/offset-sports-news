/** What a page knows when it is shown again (back/forward restore, tab switch). */
export interface RefreshState<T> {
	/** What the page shows now. */
	current: T;
	/** What storage holds now, parsed. */
	stored: T;
	/** Canonical text of `stored`, or null when nothing is stored. */
	storedText: string | null;
	/** The last change couldn't be saved (e.g. storage blocked), so storage doesn't reflect it. */
	unsaved: boolean;
	/** Canonical stored text when that save failed. Only read while `unsaved` is true. */
	storedAtFailure: string | null;
	/** The page is visible now; a hidden page changes nothing. */
	visible: boolean;
}

/**
 * The value to show after a page is shown again, and whether its last change is still unsaved.
 * A hidden page keeps everything as is. Otherwise storage wins, including when it was cleared
 * elsewhere, except over a change made this session that couldn't be saved: re-reading storage
 * would silently undo it. That exception ends once storage has changed since the failed save:
 * another tab wrote, its choice is newer (and may be an earlier cutoff), so storage is the
 * source of truth again.
 */
export function afterRefresh<T>(state: RefreshState<T>): { value: T; unsaved: boolean } {
	if (!state.visible) return { value: state.current, unsaved: state.unsaved };
	if (!state.unsaved || state.storedText !== state.storedAtFailure) {
		return { value: state.stored, unsaved: false };
	}
	return { value: state.current, unsaved: true };
}
