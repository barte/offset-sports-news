import { asset } from '$app/paths';

/** URL of a generated data file such as `nhl/news/index.json`, honouring BASE_PATH. */
export function dataUrl(path: string): string {
	// Kit types asset() as the union of files currently in static/; day files are dynamic.
	return asset(`data/${path}` as Parameters<typeof asset>[0]);
}
