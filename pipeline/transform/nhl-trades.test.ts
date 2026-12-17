import { describe, expect, it } from 'vitest';
import {
	extractArticleBody,
	parseTradeEntries,
	parseTradeSentence,
	teamAbbrevByName
} from './nhl-trades';

const LINK = 'https://www.nhl.com/news/x';

function entry(dateLabel: string, sentence: string, link: string | null = LINK): string {
	const tail = link === null ? '' : ` | **[Headline here](${link})**`;
	return `**${dateLabel}:** ${sentence}${tail}`;
}

function body(...entries: string[]): string {
	return `*Welcome to the trade tracker, the official list.*${entries.join('')}`;
}

describe('extractArticleBody', () => {
	it('extracts articleBody from encoded ld+json', () => {
		const html = `<html><head>
<script type="application/ld&#x2B;json">{"@type":"Organization","name":"NHL"}</script>
<script type="application/ld&#x2B;json">{"@type":"NewsArticle","articleBody":"the body"}</script>
</head></html>`;
		expect(extractArticleBody(html)).toBe('the body');
	});

	it('reads a plain ld+json array', () => {
		const html = `<script type="application/ld+json">[{"@type":"Website"},{"@type":"NewsArticle","articleBody":"b"}]</script>`;
		expect(extractArticleBody(html)).toBe('b');
	});

	it('returns null without a NewsArticle', () => {
		expect(
			extractArticleBody('<script type="application/ld+json">{"@type":"Organization"}</script>')
		).toBeNull();
		expect(extractArticleBody('<script type="application/ld+json">{bad</script>')).toBeNull();
		expect(extractArticleBody('<p>nothing</p>')).toBeNull();
	});
});

describe('parseTradeSentence', () => {
	it('one-for-one', () => {
		expect(
			parseTradeSentence(
				'Buffalo Sabres acquire defenseman Braden Schneider from the New York Rangers for forward Ryan McLeod.'
			)
		).toEqual({
			sides: [
				{ team: 'BUF', gets: [{ text: 'defenseman Braden Schneider', player: true }] },
				{ team: 'NYR', gets: [{ text: 'forward Ryan McLeod', player: true }] }
			],
			playerCount: 2
		});
	});

	it('in exchange for, picks', () => {
		const result = parseTradeSentence(
			'Los Angeles Kings acquire Riley Thompson and a 4th-round pick in the 2027 NHL Draft from the Philadelphia Flyers in exchange for Erik Portillo and a 5th-round pick in the 2027 NHL Draft.'
		);
		expect(result?.sides).toEqual([
			{
				team: 'LAK',
				gets: [
					{ text: 'Riley Thompson', player: true },
					{ text: 'a 4th-round pick in the 2027 NHL Draft', player: false }
				]
			},
			{
				team: 'PHI',
				gets: [
					{ text: 'Erik Portillo', player: true },
					{ text: 'a 5th-round pick in the 2027 NHL Draft', player: false }
				]
			}
		]);
		expect(result?.playerCount).toBe(2);
	});

	it('acquired, plural position', () => {
		const result = parseTradeSentence(
			'Toronto Maple Leafs acquired forward Aatu Räty from the Vancouver Canucks for forwards Brandon Buhr and Jacob Quillan.'
		);
		expect(result?.sides[1].gets.map((g) => g.text)).toEqual([
			'forwards Brandon Buhr',
			'Jacob Quillan'
		]);
		expect(result?.playerCount).toBe(3);
	});

	it('commas and a serial and', () => {
		const result = parseTradeSentence(
			'Ottawa Senators acquire forward A, defenseman B, and a conditional 2028 3rd-round pick from the Calgary Flames for goalie C.'
		);
		expect(result?.sides[0].gets).toEqual([
			{ text: 'forward A', player: true },
			{ text: 'defenseman B', player: true },
			{ text: 'a conditional 2028 3rd-round pick', player: false }
		]);
		expect(result?.playerCount).toBe(3);
	});

	it('future considerations', () => {
		const result = parseTradeSentence(
			'Seattle Kraken acquire the rights to forward A from the Boston Bruins for future considerations.'
		);
		expect(result?.sides).toEqual([
			{ team: 'SEA', gets: [{ text: 'the rights to forward A', player: true }] },
			{ team: 'BOS', gets: [{ text: 'future considerations', player: false }] }
		]);
		expect(result?.playerCount).toBe(1);
	});

	it('accented team name', () => {
		const result = parseTradeSentence(
			'Montreal Canadiens acquire forward A from the St. Louis Blues for forward B.'
		);
		expect(result?.sides.map((s) => s.team)).toEqual(['MTL', 'STL']);
	});

	it('unknown team falls back', () => {
		expect(
			parseTradeSentence(
				'Springfield Isotopes acquire forward A from the Boston Bruins for forward B.'
			)
		).toBeNull();
	});

	it('three-team trade falls back', () => {
		expect(
			parseTradeSentence(
				'Boston Bruins acquire forward A from the Dallas Stars and defenseman B from the Seattle Kraken for forward C.'
			)
		).toBeNull();
	});

	it('retained salary clause falls back', () => {
		expect(
			parseTradeSentence(
				'Boston Bruins acquire forward A from the Dallas Stars for forward B. Dallas retains 50 percent of salary.'
			)
		).toBeNull();
	});

	it('does not split inside parentheses', () => {
		const result = parseTradeSentence(
			'Boston Bruins acquire forward A from the Dallas Stars for a 2027 2nd-round pick (conditional, top-10 protected) and forward B.'
		);
		expect(result?.sides[1].gets).toEqual([
			{ text: 'a 2027 2nd-round pick (conditional, top-10 protected)', player: false },
			{ text: 'forward B', player: true }
		]);
		expect(result?.playerCount).toBe(2);
	});

	it('unbalanced parentheses fall back', () => {
		expect(
			parseTradeSentence(
				'Boston Bruins acquire forward A from the Dallas Stars for a pick (conditional, top-10.'
			)
		).toBeNull();
	});

	it('relative clause falls back', () => {
		expect(
			parseTradeSentence(
				'Boston Bruins acquire forward A from the Dallas Stars for a 2027 3rd-round pick, which becomes a 2nd if Boston makes the playoffs.'
			)
		).toBeNull();
	});

	it('empty item falls back', () => {
		expect(
			parseTradeSentence('Boston Bruins acquire forward A, from the Dallas Stars for forward B.')
		).toBeNull();
	});
});

describe('teamAbbrevByName', () => {
	it('ignores case and accents', () => {
		expect(teamAbbrevByName('montreal canadiens')).toBe('MTL');
		expect(teamAbbrevByName('Montréal Canadiens')).toBe('MTL');
		expect(teamAbbrevByName('Canadiens')).toBeNull();
	});
});

describe('parseTradeEntries', () => {
	const ONE = 'Buffalo Sabres acquire defenseman A from the New York Rangers for forward B.';

	it('parses entries in page order with ids', () => {
		const result = parseTradeEntries(
			body(
				entry('DECEMBER 10', ONE),
				entry('DECEMBER 9', ONE, null),
				entry('DECEMBER 8', 'Something odd happened.', null),
				entry('DECEMBER 8', 'Something else odd happened.', null),
				entry('DECEMBER 7', ONE)
			),
			2026
		);
		expect(result.dropped).toBe(0);
		expect(result.trades.map((t) => t.id)).toEqual([
			`2026-12-10|${LINK}`,
			'2026-12-09|BUF-NYR',
			'2026-12-08|#1',
			'2026-12-08|#0',
			`2026-12-07|${LINK}`
		]);
		expect(result.trades[0]).toMatchObject({ date: '2026-12-10', text: ONE, playerCount: 2 });
	});

	it('unknown team falls back to text', () => {
		const sentence = 'Springfield Isotopes acquire forward A from the Boston Bruins for forward B.';
		const [trade] = parseTradeEntries(body(entry('NOVEMBER 1', sentence)), 2026).trades;
		expect(trade).toEqual({
			id: `2026-11-01|${LINK}`,
			date: '2026-11-01',
			text: sentence,
			sides: null,
			playerCount: null
		});
	});

	it('year from season', () => {
		const { trades } = parseTradeEntries(
			body(
				entry('JANUARY 5', ONE, 'https://www.nhl.com/news/b'),
				entry('JULY 1', ONE, 'https://www.nhl.com/news/a')
			),
			2026
		);
		expect(trades.map((t) => t.date)).toEqual(['2027-01-05', '2026-07-01']);
	});

	it('drops bad dates', () => {
		const result = parseTradeEntries(
			body(entry('SMARCH 3', ONE), entry('FEBRUARY 30', ONE), entry('MARCH 1', ONE)),
			2026
		);
		expect(result.dropped).toBe(2);
		expect(result.trades.map((t) => t.date)).toEqual(['2027-03-01']);
	});

	it('duplicate line', () => {
		const result = parseTradeEntries(
			body(entry('DECEMBER 10', ONE), entry('DECEMBER 10', ONE)),
			2026
		);
		expect(result.trades).toHaveLength(1);
	});

	it('plain text', () => {
		const sentence =
			'<b>Buffalo Sabres</b> acquire *defenseman A from the New York Rangers for forward B.';
		const [trade] = parseTradeEntries(body(entry('DECEMBER 10', sentence)), 2026).trades;
		expect(trade.text).toBe(
			'Buffalo Sabres acquire defenseman A from the New York Rangers for forward B.'
		);
		expect(trade.sides?.map((s) => s.team)).toEqual(['BUF', 'NYR']);
	});

	it('markdown link inside the sentence is reduced to its text', () => {
		const sentence =
			'Buffalo Sabres acquire [defenseman A](https://example.com/a) from the New York Rangers for forward Bo Smith.';
		const [trade] = parseTradeEntries(body(entry('DECEMBER 10', sentence, null)), 2026).trades;
		expect(trade.text).toBe(
			'Buffalo Sabres acquire defenseman A from the New York Rangers for forward Bo Smith.'
		);
	});

	describe('final unlinked entry', () => {
		const SMITH =
			'Buffalo Sabres acquire defenseman Al Jones from the New York Rangers for forward Bo Smith.';

		it('cuts trailing text after a clean trade', () => {
			const r = parseTradeEntries(
				body(entry('JULY 1', `${SMITH} This list is updated daily.`, null)),
				2026
			);
			expect(r.trades.map((t) => t.text)).toEqual([SMITH]);
			expect(r.trades[0].id).toBe('2026-07-01|BUF-NYR');
			expect(r.unclearEnd).toBe(false);
		});

		it('cuts an italic note that runs straight on', () => {
			const r = parseTradeEntries(
				body(entry('JULY 1', `${SMITH}*Trades since July 1. More to come.*`, null)),
				2026
			);
			expect(r.trades.map((t) => t.text)).toEqual([SMITH]);
		});

		it('keeps initials and a team name with a period whole', () => {
			const s =
				'St. Louis Blues acquire defenseman J.J. Moser from the Tampa Bay Lightning for forward Bo Smith.';
			const r = parseTradeEntries(body(entry('JULY 1', s, null)), 2026);
			expect(r.trades.map((t) => [t.text, t.sides?.map((x) => x.team)])).toEqual([
				[s, ['STL', 'TBL']]
			]);
		});

		it('keeps a trailing initial name whole', () => {
			const s =
				'Buffalo Sabres acquire forward Bo Smith from the New York Rangers for defenseman J.J. Moser.';
			const r = parseTradeEntries(body(entry('JULY 1', s, null)), 2026);
			expect(r.trades.map((t) => t.text)).toEqual([s]);
		});

		it('keeps a player name with St. whole', () => {
			const s =
				'Buffalo Sabres acquire forward Bo Smith from the Washington Capitals for defenseman Jack St. Ivany.';
			const r = parseTradeEntries(
				body(entry('JULY 1', `${s} This list is updated daily.`, null)),
				2026
			);
			expect(r.trades.map((t) => t.text)).toEqual([s]);
		});

		it('keeps items after a St. name', () => {
			const s =
				'Buffalo Sabres acquire forward Bo Smith from the Washington Capitals for defenseman Jack St. Ivany and a 7th-round pick in the 2027 NHL Draft.';
			const r = parseTradeEntries(body(entry('JULY 1', s, null)), 2026);
			expect(r.trades.map((t) => t.text)).toEqual([s]);
			expect(r.trades[0].sides?.[1].gets).toHaveLength(2);
		});

		it('keeps an amount with a decimal point whole', () => {
			const s =
				'Buffalo Sabres acquire forward Bo Smith from the New York Rangers for forward Al Jones and $1.5 million in cash.';
			const r = parseTradeEntries(body(entry('JULY 1', s, null)), 2026);
			expect(r.trades.map((t) => t.text)).toEqual([s]);
		});

		it('drops it when no clean trade can be cut', () => {
			const r = parseTradeEntries(
				body(
					entry('JULY 2', SMITH),
					entry('JULY 1', 'Three teams made a deal. More details later.', null)
				),
				2026
			);
			expect(r.trades.map((t) => t.date)).toEqual(['2026-07-02']);
			expect(r.unclearEnd).toBe(true);
			expect(r.dropped).toBe(0);
		});

		it('drops it when the sentence has no period', () => {
			const s =
				'Buffalo Sabres acquire forward Bo Smith from the New York Rangers for forward Al Jones';
			expect(parseTradeEntries(body(entry('JULY 1', s, null)), 2026)).toMatchObject({
				trades: [],
				unclearEnd: true
			});
		});

		it('leaves a linked final entry and earlier unlinked entries alone', () => {
			const odd = 'Something odd happened. Really.';
			const r = parseTradeEntries(
				body(entry('JULY 2', odd, null), entry('JULY 1', `${SMITH} Extra.`)),
				2026
			);
			expect(r.trades.map((t) => t.text)).toEqual([odd, `${SMITH} Extra.`]);
			expect(r.unclearEnd).toBe(false);
		});

		it('a final segment with a bad date is still just dropped', () => {
			const r = parseTradeEntries(
				body(entry('JULY 1', 'Odd thing happened.', null), entry('SMARCH 1', 'odd', null)),
				2026
			);
			expect(r).toMatchObject({ dropped: 1, unclearEnd: false });
			expect(r.trades.map((t) => t.text)).toEqual(['Odd thing happened.']);
		});
	});

	it('no trade lines', () => {
		expect(parseTradeEntries('*Welcome, no trades yet.*', 2026)).toEqual({
			trades: [],
			dropped: 0,
			unclearEnd: false
		});
	});
});
