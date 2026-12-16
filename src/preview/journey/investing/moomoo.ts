/**
 * The Moomoo account behind About › Investing on /preview: its holdings card
 * (card.ts), from src/data/moomoo.json, which scripts/fetch-moomoo.py writes
 * when the author asks. Build time only.
 *
 * Two things differ from eToro's. Shares are of the holdings alone, since the
 * account's cash is kept off the page. A return is the price that day against
 * the average price paid, for what is still held, in the stock's own currency.
 */
import data from '../../../data/moomoo.json';
import { cardOf } from './card';

export interface MoomooRecord {
  asOf: string;
  /** The day of the first purchase. */
  started: string;
  /** Percent, every holding together, on what they cost. */
  gain: number;
  /** Percent a year, time-weighted as eToro's are, worked out from the trades. */
  years: [number, number][];
  holdings: {
    ticker: string;
    name: string;
    /** 0 once everything is sold, with no return. */
    share: number;
    gain: number | null;
    /** Each purchase: the day, the return since, and true where all of it has been sold, the return then being to the sale. */
    buys: [string, number, true?][];
    /** Each sale: the day, and the price against the average paid until then. */
    sales: [string, number][];
  }[];
}

export const MOOMOO_RECORD = data as unknown as MoomooRecord;

/** The standard GICS sectors, set by hand as eToro's are (figures.ts). */
const SECTOR_OF: Record<string, string> = {
  'US.NKE': 'Consumer discretionary',
  'US.MCD': 'Consumer discretionary',
  'US.ADDYY': 'Consumer discretionary',
  'US.LVMUY': 'Consumer discretionary',
  'HK.09988': 'Consumer discretionary',
  'US.AMD': 'Technology',
  'US.NVDA': 'Technology',
  'US.MSFT': 'Technology',
  'US.ASML': 'Technology',
  'US.NFLX': 'Communication services',
  'US.GOOG': 'Communication services',
  'US.TTWO': 'Communication services',
  'SG.U11': 'Financials',
  'US.FUTU': 'Financials',
};

/** A US ticker stands in for a name that does not fit; these two mean nothing to a reader. */
const UNKNOWN = new Set(['US.ADDYY', 'US.LVMUY']);

export const MOOMOO = cardOf({
  holdings: MOOMOO_RECORD.holdings.flatMap((h) => (h.gain === null ? [] : [{ symbol: h.ticker, name: h.name, share: h.share, gain: h.gain }])),
  cash: null,
  whole: 'my Moomoo holdings',
  asOf: MOOMOO_RECORD.asOf,
  note: 'Shares leave out cash.',
  sectorNote: 'Sectors are the standard GICS ones.',
  sectorOf(symbol) {
    const sector = SECTOR_OF[symbol];
    if (!sector) throw new Error(`moomoo: give ${symbol} a sector in SECTOR_OF.`);
    return sector;
  },
  tickerOf: (symbol) => (symbol.startsWith('US.') && !UNKNOWN.has(symbol) ? symbol.slice(3) : ''),
  axis: { min: -100, max: 300, step: 50 },
});
