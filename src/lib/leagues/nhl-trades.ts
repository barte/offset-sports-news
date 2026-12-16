import type { GameDate } from '../core/game-date';
import type { TradeSeason } from '../trades/types';

/**
 * The NHL's 2026-27 trade season. Update by hand once a year: the NHL.com season trade list,
 * the window opening, the trade deadline and the holiday roster freeze (fixed CBA dates:
 * 11:59 p.m. Dec 19 to 12:01 a.m. Dec 28).
 */
export const NHL_TRADE_SEASON: TradeSeason = {
	url: 'https://www.nhl.com/news/topic/trade-coverage/2026-27-nhl-trades',
	firstYear: 2026,
	opens: '2026-07-01' as GameDate,
	deadline: '2027-03-01' as GameDate,
	deadlineTimeText: '3 p.m. ET',
	freeze: {
		lastTradeDate: '2026-12-19' as GameDate,
		tradesAllowedAgain: '2026-12-28' as GameDate
	}
};
