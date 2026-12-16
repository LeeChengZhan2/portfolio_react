/**
 * The eToro figures behind About › Investing on /preview: its holdings card
 * (card.ts) and its purchase history, a line a month with each purchase in a
 * readout, or a row a purchase. Build time only, from src/data/investing.json.
 */
import { RECORD, MONTHS, MONTH_SHORT, dayName, money, type Holding, type Purchase, type Sale, type Tone } from '../../../lib/investing';
import { cardOf, holdTone, since } from './card';

const NBSP = ' ';

/* ---------------------------------------------------------------------------
   Sectors. eToro tags each stock with an industry of its own (StocksIndustryID
   in its instrument data), but its tags read oddly here: Unity under consumer
   goods, Hermès under services beside LVMH under consumer goods. These are the
   standard GICS sectors instead, set by hand, with the two index funds as a
   group of their own. A new holding without one stops the build.
--------------------------------------------------------------------------- */

const SECTOR_OF: Record<string, string> = {
  AMD: 'Technology',
  NVDA: 'Technology',
  U: 'Technology',
  SEDG: 'Technology',
  ENPH: 'Technology',
  GOOG: 'Communication services',
  '0700.HK': 'Communication services',
  TSLA: 'Consumer discretionary',
  '00175.HK': 'Consumer discretionary',
  '01211.HK': 'Consumer discretionary',
  'MC.PA': 'Consumer discretionary',
  'RMS.PA': 'Consumer discretionary',
  NKE: 'Consumer discretionary',
  '9988.HK': 'Consumer discretionary',
  '03690.HK': 'Consumer discretionary',
  EL: 'Consumer staples',
  PAYC: 'Industrials',
  PFE: 'Health care',
};

const HOLDING = new Map(RECORD.holdings.map((h) => [h.symbol, h]));

function sectorOf(symbol: string): string {
  if (HOLDING.get(symbol)?.kind === 'fund') return 'Index funds';
  const sector = SECTOR_OF[symbol];
  if (!sector) throw new Error(`investing: give ${symbol} a sector in SECTOR_OF.`);
  return sector;
}

const tickerOf = (symbol: string) => {
  const bare = symbol.replace(/\.[A-Z]+$/, '');
  return /^\d+$/.test(bare) ? '' : bare;
};

/** What is held on eToro, for the card. */
export const ETORO = cardOf({
  holdings: RECORD.holdings.map((h) => ({ symbol: h.symbol, name: h.name, share: h.share, gain: h.gain ?? 0 })),
  cash: RECORD.cash,
  whole: 'the account',
  asOf: RECORD.asOf,
  note: '',
  sectorNote: "Sectors are the standard GICS ones, not eToro's.",
  sectorOf,
  tickerOf,
  axis: { min: -100, max: 250, step: 50 },
});

/* ---------------------------------------------------------------------------
   Purchase history in full, the history's second view (Every purchase): a
   row a purchase, newest first, with the price paid and its return since;
   and a row a sale, with the price it sold at and the return it made.
   Grouped by year.
--------------------------------------------------------------------------- */

export interface HistoryRow {
  /** "9 Nov". */
  day: string;
  name: string;
  /** Per share, in the currency the holding trades in. */
  price: string;
  /** Since bought: to today, or for a purchase since sold, to the sale. */
  change: string;
  tone: Tone;
  sale: boolean;
  /** A purchase since sold: the day it sold. A sale: the purchase it closed. */
  note: string;
  /** The same holding, on the same day and the same way, as the row before it. */
  again: boolean;
}

export interface HistoryYear {
  year: number;
  bought: number;
  sold: number;
  /** Newest first. */
  rows: HistoryRow[];
}

const shortDay = (iso: string) => `${Number(iso.slice(8, 10))}${NBSP}${MONTH_SHORT[Number(iso.slice(5, 7)) - 1]}`;

export function ledger(): HistoryYear[] {
  interface Entry {
    on: string;
    sale: boolean;
    holding: Holding;
    bought: Purchase;
    sold?: Sale;
  }
  const entries: Entry[] = [];
  for (const h of RECORD.holdings) {
    for (const b of h.buys) entries.push({ on: b.on, sale: false, holding: h, bought: b });
    for (const s of h.sold) {
      entries.push({ on: s.on, sale: false, holding: h, bought: s, sold: s });
      entries.push({ on: s.soldOn, sale: true, holding: h, bought: s, sold: s });
    }
  }
  entries.sort(
    (a, b) =>
      b.on.localeCompare(a.on) ||
      Number(b.sale) - Number(a.sale) ||
      a.holding.name.localeCompare(b.holding.name) ||
      a.bought.on.localeCompare(b.bought.on) ||
      a.bought.price - b.bought.price,
  );

  const years = new Map<number, HistoryYear>();
  let before: Entry | undefined;
  for (const e of entries) {
    const year = Number(e.on.slice(0, 4));
    if (!years.has(year)) years.set(year, { year, bought: 0, sold: 0, rows: [] });
    const y = years.get(year)!;
    if (e.sale) y.sold += 1;
    else y.bought += 1;
    const cur = e.holding.currency;
    y.rows.push({
      day: shortDay(e.on),
      name: e.holding.name,
      price: money(e.sale && e.sold ? e.sold.soldAt : e.bought.price, cur),
      change: since(e.bought.gain),
      tone: holdTone(e.bought.gain),
      sale: e.sale,
      note: e.sale
        ? `Bought ${dayName(e.bought.on)} at ${money(e.bought.price, cur)}`
        : e.sold
          ? `Sold ${dayName(e.sold.soldOn)}`
          : '',
      again: Boolean(before && before.on === e.on && before.sale === e.sale && before.holding === e.holding),
    });
    before = e;
  }
  return [...years.values()];
}

const plural = (n: number, one: string, many: string) => `${n}${NBSP}${n === 1 ? one : many}`;

/** "77 purchases", "8 sales", or both. */
export function yearCount(y: { bought: number; sold: number }): string {
  const parts: string[] = [];
  if (y.bought) parts.push(plural(y.bought, 'purchase', 'purchases'));
  if (y.sold) parts.push(plural(y.sold, 'sale', 'sales'));
  return parts.join(', ');
}

/* ---------------------------------------------------------------------------
   The history's summary, which it opens on: a line a month, newest first,
   each holding bought in it once, with how many times, and each sale in
   the month it sold. Its readout lists them, a row each, the cells parted
   by tabs so investing-tips.ts can line them up: the day, the price paid,
   and the return since, to today, or to the sale for one since sold; a
   sale's row runs from the price paid to the price sold at. Said in full
   to a screen reader, since the readout is for the eye.
--------------------------------------------------------------------------- */

export interface SummaryChip {
  name: string;
  count: number;
  /** The readout's rows, a line each, the cells parted by tabs. */
  tip2: string;
  /** The same, said in full. */
  said: string;
}

export interface SummaryMonth {
  /** "April". */
  name: string;
  /** "Apr". */
  short: string;
  bought: SummaryChip[];
  sold: SummaryChip[];
}

interface Mark {
  holding: Holding;
  /** The day bought, or for a sale the day it sold. */
  on: string;
  bought: Purchase;
  sold?: Sale;
}

const TAB = '\t';

function chips(marks: Mark[], sale: boolean): SummaryChip[] {
  const byName = new Map<string, Mark[]>();
  for (const m of marks) byName.set(m.holding.name, [...(byName.get(m.holding.name) ?? []), m]);
  return [...byName]
    .map(([name, all]) => {
      all.sort((a, b) => a.on.localeCompare(b.on) || a.bought.on.localeCompare(b.bought.on) || a.bought.price - b.bought.price);
      const cur = all[0].holding.currency;
      const rows = all.map((m) => {
        const day = shortDay(m.on);
        const paid = money(m.bought.price, cur);
        const gain = since(m.bought.gain);
        if (sale && m.sold) {
          const got = money(m.sold.soldAt, cur);
          return { cells: [day, paid, '→', got, gain], said: `${day}, bought at ${paid} and sold at ${got}, ${gain}` };
        }
        if (m.sold) return { cells: [day, paid, gain, 'sold'], said: `${day} at ${paid}, ${gain} to the sale` };
        return { cells: [day, paid, gain], said: `${day} at ${paid}, ${gain} since` };
      });
      const what = sale ? plural(all.length, 'sale', 'sales') : plural(all.length, 'purchase', 'purchases');
      return {
        name,
        count: all.length,
        first: all[0].on,
        tip2: rows.map((r) => r.cells.join(TAB)).join('\n'),
        said: `${what}: ${rows.map((r) => r.said).join('; ')}`,
      };
    })
    .sort((a, b) => a.first.localeCompare(b.first) || a.name.localeCompare(b.name))
    .map(({ first: _first, ...chip }) => chip);
}

/** Each year's months, newest first, by year. */
export function summary(): Map<number, SummaryMonth[]> {
  const months = new Map<string, { bought: Mark[]; sold: Mark[] }>();
  const slot = (iso: string) => {
    const key = iso.slice(0, 7);
    if (!months.has(key)) months.set(key, { bought: [], sold: [] });
    return months.get(key)!;
  };
  for (const h of RECORD.holdings) {
    for (const b of h.buys) slot(b.on).bought.push({ holding: h, on: b.on, bought: b });
    for (const s of h.sold) {
      slot(s.on).bought.push({ holding: h, on: s.on, bought: s, sold: s });
      slot(s.soldOn).sold.push({ holding: h, on: s.soldOn, bought: s, sold: s });
    }
  }
  const years = new Map<number, SummaryMonth[]>();
  for (const key of [...months.keys()].sort().reverse()) {
    const year = Number(key.slice(0, 4));
    const m = Number(key.slice(5, 7)) - 1;
    const { bought, sold } = months.get(key)!;
    const month = { name: MONTHS[m], short: MONTH_SHORT[m], bought: chips(bought, false), sold: chips(sold, true) };
    years.set(year, [...(years.get(year) ?? []), month]);
  }
  return years;
}
