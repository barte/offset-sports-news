import { isGameDate, type GameDate } from '../../src/lib/core/game-date';
import { isRecord } from '../../src/lib/core/is-record';
import { NHL_TEAMS } from '../../src/lib/leagues/nhl-teams';
import type { ParsedTrade, TradeItem, TradeSide } from '../../src/lib/trades/types';
import { tryParse } from '../helpers';
import { toPlainText } from './sanitize';

const LD_JSON_BLOCK =
	/<script[^>]*type=["']application\/ld(?:\+|&#x2B;|&#43;|&plus;)json["'][^>]*>([\s\S]*?)<\/script>/gi;

/**
 * The articleBody of the page's NewsArticle ld+json block. NHL.com entity-encodes the type
 * attribute (`ld&#x2B;json`), so both spellings match. Null when there is no such block.
 */
export function extractArticleBody(html: string): string | null {
	for (const match of html.matchAll(LD_JSON_BLOCK)) {
		const json = tryParse(match[1]);
		const candidates: unknown[] = Array.isArray(json) ? json : [json];
		for (const candidate of candidates) {
			if (
				isRecord(candidate) &&
				candidate['@type'] === 'NewsArticle' &&
				typeof candidate.articleBody === 'string'
			) {
				return candidate.articleBody;
			}
		}
	}
	return null;
}

function normalizeName(name: string): string {
	return name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

const TEAMS_BY_NAME = new Map(NHL_TEAMS.map((team) => [normalizeName(team.name), team.abbrev]));

/** The team's abbreviation for its full name, ignoring case and accents ("Montreal" = "Montréal"). */
export function teamAbbrevByName(name: string): string | null {
	return TEAMS_BY_NAME.get(normalizeName(name)) ?? null;
}

function teamsMentioned(sentence: string): number {
	const normalized = normalizeName(sentence);
	let count = 0;
	for (const name of TEAMS_BY_NAME.keys()) if (normalized.includes(name)) count++;
	return count;
}

const SENTENCE = /^(.+?) acquire[sd]? (.+) from the (.+?) (?:in exchange for|for) (.+?)\.?$/;
const ITEM_SEPARATOR = /,\s*(?:and\s+)?|\s+and\s+/;
const NON_PLAYER = /\bpicks?\b|\bround\b|future considerations|\bcash\b/i;
// Clauses the two-sided pattern can't hold, such as retained salary.
const EXTRA_CLAUSE = /\bretain/i;

// An item opening a clause about the previous one ("which becomes a 2nd if…") isn't an item.
const CLAUSE_START = /^(?:which|who|that|if|unless|provided)\b/i;

/** Splits on commas and "and", but never inside parentheses. Null on unbalanced parentheses. */
function splitItems(list: string): string[] | null {
	const masked = list.replace(/\([^()]*\)/g, (group) => '\u0001'.repeat(group.length));
	if (/[()]/.test(masked)) return null;
	const texts: string[] = [];
	let start = 0;
	for (const separator of masked.matchAll(new RegExp(ITEM_SEPARATOR, 'g'))) {
		texts.push(list.slice(start, separator.index));
		start = separator.index + separator[0].length;
	}
	texts.push(list.slice(start));
	return texts.map((text) => text.trim());
}

function parseItems(list: string): TradeItem[] | null {
	const texts = splitItems(list);
	if (texts === null || texts.some((text) => text === '' || CLAUSE_START.test(text))) return null;
	return texts.map((text) => ({ text, player: !NON_PLAYER.test(text) }));
}

/**
 * Splits "<Team A> acquire(s|d) <items> from the <Team B> (for|in exchange for) <items>." into
 * what each team gets. Null when the sentence doesn't fit that two-team pattern: an unknown team,
 * a third team, an extra clause, an empty item, a clause about an item or unbalanced parentheses.
 */
export function parseTradeSentence(
	sentence: string
): { sides: [TradeSide, TradeSide]; playerCount: number } | null {
	if (EXTRA_CLAUSE.test(sentence) || teamsMentioned(sentence) > 2) return null;
	const match = SENTENCE.exec(sentence);
	if (match === null) return null;
	const [, teamAName, itemsA, teamBName, itemsB] = match;
	const teamA = teamAbbrevByName(teamAName);
	const teamB = teamAbbrevByName(teamBName);
	if (teamA === null || teamB === null || teamA === teamB) return null;
	const getsA = parseItems(itemsA);
	const getsB = parseItems(itemsB);
	if (getsA === null || getsB === null) return null;
	const playerCount = [...getsA, ...getsB].filter((item) => item.player).length;
	return {
		sides: [
			{ team: teamA, gets: getsA },
			{ team: teamB, gets: getsB }
		],
		playerCount
	};
}

const MONTHS = [
	'JANUARY',
	'FEBRUARY',
	'MARCH',
	'APRIL',
	'MAY',
	'JUNE',
	'JULY',
	'AUGUST',
	'SEPTEMBER',
	'OCTOBER',
	'NOVEMBER',
	'DECEMBER'
];
const FIRST_SEASON_MONTH = 7;

const DATE_LABEL = /\*\*([A-Z]+) (\d{1,2}):\*\*/;
const MARKDOWN_LINK = /\[([^\]]*)\]\([^)]*\)/g;
const LINK_URL = /\]\((https:\/\/[^)\s]+)\)/;

function tradeDate(monthName: string, day: string, firstYear: number): GameDate | null {
	const month = MONTHS.indexOf(monthName) + 1;
	if (month === 0) return null;
	const year = month >= FIRST_SEASON_MONTH ? firstYear : firstYear + 1;
	const date = `${year}-${String(month).padStart(2, '0')}-${day.padStart(2, '0')}`;
	return isGameDate(date) ? date : null;
}

function plainSentence(raw: string): string {
	const text = toPlainText(raw.replace(MARKDOWN_LINK, '$1'));
	return text.replace(/\*/g, '').replace(/\s+/g, ' ').trim();
}

// A "." that can't end a trade sentence: after a lone capital initial ("J." or "J.J.") or "St."
// (St. Ivany), or a decimal point ($1.5 million). "Jr." and "Sr." can end one, so they're allowed.
const ENDS_IN_ABBREVIATION = /(?:(?:^|[\s.])\p{Lu}|\bSt)\.$/u;

/**
 * The shortest piece of the sentence, ending at a "." that can end a sentence, that parses as a
 * two-team trade. Null when there's none, so the caller can leave the entry out.
 */
function cutFinalSentence(
	sentence: string
): { text: string; parsed: NonNullable<ReturnType<typeof parseTradeSentence>> } | null {
	for (let end = sentence.indexOf('.'); end !== -1; end = sentence.indexOf('.', end + 1)) {
		const text = sentence.slice(0, end + 1);
		if (ENDS_IN_ABBREVIATION.test(text) || /\d/.test(sentence.charAt(end + 1))) continue;
		const parsed = parseTradeSentence(text);
		if (parsed !== null) return { text, parsed };
	}
	return null;
}

/**
 * The trades in NHL.com's trade-list article body, in page order (newest first). Each entry starts
 * with a bold "MONTH D:" label; the sentence runs up to the first "|", and the headline link after
 * it gives the id. July–December dates fall in firstYear, January–June in the year after. Entries
 * with an unknown month or an impossible date are dropped and counted. Repeated ids keep the first.
 * An entry with neither a link nor parsed teams gets a positional id counted from the bottom of
 * its date (oldest = #0), since the page inserts new trades above older ones.
 *
 * The final entry without a "|" runs to the end of the body, so it could carry text after the
 * list. It's cut after the first "." that ends a clean two-team trade, never inside an initial,
 * "St." or a decimal number; when there's none, it's left out and unclearEnd is true.
 */
export function parseTradeEntries(
	body: string,
	firstYear: number
): { trades: ParsedTrade[]; dropped: number; unclearEnd: boolean } {
	const parts = body.split(DATE_LABEL);
	// An empty id marks an entry that gets a positional id below.
	const entries: ParsedTrade[] = [];
	let dropped = 0;
	let unclearEnd = false;
	// split with two capture groups gives [intro, month, day, segment, month, day, segment, ...].
	for (let i = 1; i + 2 < parts.length; i += 3) {
		const date = tradeDate(parts[i], parts[i + 1], firstYear);
		if (date === null) {
			dropped++;
			continue;
		}
		const segment = parts[i + 2];
		const bar = segment.indexOf('|');
		const sentenceRaw = bar === -1 ? segment : segment.slice(0, bar);
		const linkMatch =
			(bar === -1 ? null : LINK_URL.exec(segment.slice(bar))) ?? LINK_URL.exec(segment);
		let text = plainSentence(sentenceRaw);
		let parsed = parseTradeSentence(text);
		if (bar === -1 && i + 3 === parts.length) {
			const cut = cutFinalSentence(text);
			if (cut === null) {
				unclearEnd = true;
				continue;
			}
			({ text, parsed } = cut);
		}
		let id = '';
		if (linkMatch !== null) id = `${date}|${linkMatch[1]}`;
		else if (parsed !== null) id = `${date}|${parsed.sides[0].team}-${parsed.sides[1].team}`;
		entries.push({
			id,
			date,
			text,
			sides: parsed?.sides ?? null,
			playerCount: parsed?.playerCount ?? null
		});
	}
	const positionalCount = new Map<string, number>();
	for (let i = entries.length - 1; i >= 0; i--) {
		const entry = entries[i];
		if (entry.id !== '') continue;
		const n = positionalCount.get(entry.date) ?? 0;
		positionalCount.set(entry.date, n + 1);
		entry.id = `${entry.date}|#${n}`;
	}
	const trades: ParsedTrade[] = [];
	const seen = new Set<string>();
	for (const trade of entries) {
		if (seen.has(trade.id)) continue;
		seen.add(trade.id);
		trades.push(trade);
	}
	return { trades, dropped, unclearEnd };
}
