const RFC_822 =
	/^(?:[A-Z][a-z]{2}, )?(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{4}) (\d{2}):(\d{2})(?::(\d{2}))? (GMT|UT|UTC|Z|EST|EDT|CST|CDT|MST|MDT|PST|PDT|[+-]\d{4})$/;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const ZONE_OFFSET_MINUTES: Record<string, number> = {
	GMT: 0,
	UT: 0,
	UTC: 0,
	Z: 0,
	EST: -300,
	EDT: -240,
	CST: -360,
	CDT: -300,
	MST: -420,
	MDT: -360,
	PST: -480,
	PDT: -420
};

function offsetMinutes(zone: string): number | null {
	if (zone in ZONE_OFFSET_MINUTES) return ZONE_OFFSET_MINUTES[zone];
	const sign = zone[0] === '-' ? -1 : 1;
	const hours = Number(zone.slice(1, 3));
	const minutes = Number(zone.slice(3, 5));
	if (hours > 23 || minutes > 59) return null;
	return sign * (hours * 60 + minutes);
}

/**
 * Parses an RFC 822 date (as used in RSS) into a UTC ISO instant ending in .000Z.
 * The weekday is optional and ignored. Anything unrecognized or impossible returns null.
 */
export function parseFeedDate(value: string | undefined): string | null {
	if (value === undefined) return null;
	const match = RFC_822.exec(value.trim());
	if (!match) return null;
	const day = Number(match[1]);
	const month = MONTHS.indexOf(match[2]);
	const year = Number(match[3]);
	const hour = Number(match[4]);
	const minute = Number(match[5]);
	const second = match[6] === undefined ? 0 : Number(match[6]);
	const offset = offsetMinutes(match[7]);
	if (offset === null) return null;

	const local = new Date(Date.UTC(year, month, day, hour, minute, second));
	if (
		local.getUTCFullYear() !== year ||
		local.getUTCMonth() !== month ||
		local.getUTCDate() !== day ||
		local.getUTCHours() !== hour ||
		local.getUTCMinutes() !== minute ||
		local.getUTCSeconds() !== second
	) {
		return null;
	}
	return new Date(local.getTime() - offset * 60_000).toISOString();
}
