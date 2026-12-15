/**
 * The author's eToro record, as the About › Investing page draws it on the
 * live site and on /preview: src/data/investing.json, which
 * scripts/fetch-etoro.mjs writes from the public profile when the author asks.
 * Everything here runs at build time; the page fetches nothing.
 */
import data from '../data/investing.json';

export interface Purchase {
  /** The day bought, YYYY-MM-DD. */
  on: string;
  price: number;
  /** Percent, to today for a purchase still held, to the sale for one sold. */
  gain: number;
}

export interface Sale extends Purchase {
  soldOn: string;
  soldAt: number;
}

export interface Holding {
  symbol: string;
  name: string;
  kind: 'stock' | 'fund';
  market: string;
  currency: 'USD' | 'HKD' | 'EUR';
  /** Percent of the account now; 0 once everything is sold. */
  share: number;
  /** Percent, on what is still held; null once everything is sold. */
  gain: number | null;
  buys: Purchase[];
  sold: Sale[];
}

export interface InvestingRecord {
  profile: string;
  asOf: string;
  opened: string;
  cash: number;
  months: [string, number][];
  years: [number, number][];
  holdings: Holding[];
}

export const RECORD = data as InvestingRecord;

/** The figures' titles: both pages print them, so they are written once. */
export const RECORD_TITLES = {
  returns: 'Return each month and year',
  holdings: 'What I hold, and when I bought it',
} as const;

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const MONTH_SHORT = MONTHS.map((m) => m.slice(0, 3));

const MINUS = '−';
const NBSP = ' ';

/** "+4", "−52", and "0" with no sign, to `places` decimals. */
export function signed(value: number, places = 0): string {
  const fixed = Math.abs(value).toFixed(places);
  if (Number(fixed) === 0) return (0).toFixed(places);
  return `${value > 0 ? '+' : MINUS}${fixed}`;
}

export const percent = (value: number, places = 0) => `${signed(value, places)}%`;

/**
 * A figure in whole percent, but a move too small to show as one (under
 * half a percent) to a tenth, or to a hundredth under a twentieth, so a cell
 * shaded for a move never reads 0. Only nought itself prints 0.
 */
export function wholeOrSmall(value: number): string {
  const size = Math.abs(value);
  return signed(value, value === 0 || size >= 0.5 ? 0 : size >= 0.05 ? 1 : 2);
}

/** "6 Sep 2024", "6 September 2024" with `long`; the spaces do not break. */
export function dayName(iso: string, long = false): string {
  const [y, m, d] = iso.split('-').map(Number);
  return [d, long ? MONTHS[m - 1] : MONTH_SHORT[m - 1], y].join(NBSP);
}

export const monthName = (iso: string) => {
  const [y, m] = iso.split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
};

const nth = (n: number) => {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
};

const SYMBOL = { USD: '$', HKD: 'HK$', EUR: '€' } as const;

export const money = (amount: number, currency: Holding['currency']) =>
  `${SYMBOL[currency]}${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/**
 * Which shade a month's or a year's return takes: any move takes its side's
 * colour, the palest under 1%, then darker at 1, 5 and 10%; only nought is
 * flat. Every figure is printed as well, so none depends on its shade.
 */
export type Tone = 'n' | 'g0' | 'g1' | 'g2' | 'g3' | 'l0' | 'l1' | 'l2' | 'l3';
export const TONE_STEPS = [1, 5, 10] as const;

export function tone(value: number): Tone {
  if (value === 0) return 'n';
  const size = Math.abs(value);
  const step = size < TONE_STEPS[0] ? 0 : size < TONE_STEPS[1] ? 1 : size < TONE_STEPS[2] ? 2 : 3;
  return `${value > 0 ? 'g' : 'l'}${step}` as Tone;
}

/* ---------------------------------------------------------------------------
   Each month and year
--------------------------------------------------------------------------- */

export interface CalendarYear {
  year: number;
  total: number;
  /** January to December; null before the account opened or after today. */
  months: (number | null)[];
}

export function calendar(): CalendarYear[] {
  const byMonth = new Map(RECORD.months);
  const years = RECORD.years.map(([year, total]) => ({
    year,
    total,
    months: MONTH_SHORT.map((_, i) => byMonth.get(`${year}-${String(i + 1).padStart(2, '0')}`) ?? null),
  }));
  const drawn = years.reduce((n, y) => n + y.months.filter((m) => m !== null).length, 0);
  if (drawn !== RECORD.months.length) throw new Error('investing.json: a month falls outside the years it lists.');
  return years;
}

/** The first and last months when either is only part of a month, said plainly. */
export function partialMonths(): string {
  const parts: string[] = [];
  const [oy, om, od] = RECORD.opened.split('-').map(Number);
  if (od > 1) parts.push(`${MONTHS[om - 1]} ${oy} starts on the ${nth(od)}`);
  const [ay, am, ad] = RECORD.asOf.split('-').map(Number);
  const monthEnd = new Date(Date.UTC(ay, am, 0)).getUTCDate();
  if (ad < monthEnd) parts.push(`${MONTHS[am - 1]} ${ay} runs to the ${nth(ad)}`);
  if (!parts.length) return '';
  return `${parts.join(', and ')}.`;
}

/* ---------------------------------------------------------------------------
   What I hold, and when I bought it
--------------------------------------------------------------------------- */

/** One purchase as a dot on its holding's line. */
export interface Dot {
  /** Across the line, in percent: the middle of its month. */
  x: number;
  /**
   * Its place in its month's column, in dots from the row's middle line
   * (negative is up), so a month's purchases stand in a column centred on it.
   */
  y: number;
  sold: boolean;
  up: boolean;
  /** The readout: the figure, then what it is. */
  tip: string;
  tip2: string;
}

export interface SaleMark {
  x: number;
  tip2: string;
}

export interface LedgerRow {
  name: string;
  share: number;
  gain: number | null;
  dots: Dot[];
  sales: SaleMark[];
  /** The tallest column of dots in the row: the most bought in one month. */
  stack: number;
  /** The row in a sentence, for a screen reader. */
  said: string;
}

export interface Ledger {
  rows: LedgerRow[];
  cash: number;
  /** The widest bar's share, which the bars are drawn against. */
  most: number;
  /** How many months the line spans, which sets how wide a dot can be. */
  months: number;
  /** A line at each new year, in percent across. */
  years: { x: number; label: string }[];
  buys: number;
  sold: number;
}

/** Months from one YYYY-MM to another, counting both. */
function monthsFrom(first: string, last: string): string[] {
  const out: string[] = [];
  let [y, m] = first.split('-').map(Number);
  const [ly, lm] = last.split('-').map(Number);
  while (y < ly || (y === ly && m <= lm)) {
    out.push(`${y}-${String(m).padStart(2, '0')}`);
    m += 1;
    if (m > 12) [y, m] = [y + 1, 1];
  }
  return out;
}

/**
 * The line runs by month, from the month of the first purchase to this one,
 * and each purchase is a dot in its month's column, oldest at the top: a
 * column of five is five purchases that month. The day is in the readout and
 * the list. Placed by the day, dots a few days apart covered each other or
 * had to be shuffled out of their place.
 */
export function ledger(): Ledger {
  const all = RECORD.holdings.flatMap((h) => [...h.buys, ...h.sold]);
  if (!all.length) throw new Error('investing.json: no purchases to draw.');
  const months = monthsFrom(all.map((p) => p.on).sort()[0].slice(0, 7), RECORD.asOf.slice(0, 7));
  const index = new Map(months.map((m, i) => [m, i]));
  const middle = (iso: string) => {
    const at = index.get(iso.slice(0, 7));
    if (at === undefined) throw new Error(`investing.json: ${iso} is after the record's date.`);
    return ((at + 0.5) / months.length) * 100;
  };

  const rows = RECORD.holdings.map((h) => {
    const marks = [
      ...h.buys.map((p) => ({ ...p, sale: undefined as Sale | undefined })),
      ...h.sold.map((s) => ({ ...s, sale: s })),
    ].sort((a, b) => a.on.localeCompare(b.on));

    const columns = new Map<string, typeof marks>();
    for (const m of marks) columns.set(m.on.slice(0, 7), [...(columns.get(m.on.slice(0, 7)) ?? []), m]);

    const dots = [...columns.values()].flatMap((column) =>
      column.map((m, i) => {
        const bought = `Bought ${dayName(m.on)} at ${money(m.price, h.currency)}`;
        return {
          x: middle(m.on),
          y: i - (column.length - 1) / 2,
          sold: Boolean(m.sale),
          up: m.gain >= 0,
          tip: percent(m.gain),
          tip2: m.sale ? `${bought}, sold ${dayName(m.sale.soldOn)} at ${money(m.sale.soldAt, h.currency)}` : `${bought}, still held`,
        };
      }),
    );

    const saleDays = new Map<string, number>();
    for (const s of h.sold) saleDays.set(s.soldOn, (saleDays.get(s.soldOn) ?? 0) + 1);
    const sales = [...saleDays].map(([on, count]) => ({
      x: middle(on),
      tip2: `${dayName(on)}, ${count} ${count === 1 ? 'purchase' : 'purchases'}`,
    }));

    const first = marks[0].on;
    const last = marks[marks.length - 1].on;
    const when =
      first.slice(0, 7) === last.slice(0, 7)
        ? `in ${monthName(first)}`
        : first.slice(0, 4) === last.slice(0, 4)
          ? `from ${monthName(first).split(' ')[0]} to ${monthName(last)}`
          : `from ${monthName(first)} to ${monthName(last)}`;
    const count = `${marks.length} ${marks.length === 1 ? 'purchase' : 'purchases'} ${when}`;
    const soldSaid = h.sold.length ? `, ${h.sold.length} of them since sold` : '';
    const holding = h.share > 0 ? `${h.share.toFixed(1)}% of the account, ${percent(h.gain ?? 0)} since bought` : 'all sold';

    return {
      name: h.name,
      share: h.share,
      gain: h.gain,
      dots,
      sales,
      stack: Math.max(...[...columns.values()].map((c) => c.length)),
      said: `${h.name}: ${holding}. ${count}${soldSaid}.`,
      first,
    };
  });

  rows.sort((a, b) => a.first.localeCompare(b.first) || a.name.localeCompare(b.name));

  const years = months
    .map((m, i) => ({ m, i }))
    .filter(({ m, i }) => i > 0 && m.endsWith('-01'))
    .map(({ m, i }) => ({ x: (i / months.length) * 100, label: m.slice(0, 4) }));

  return {
    rows: rows.map(({ first: _first, ...row }) => row),
    cash: RECORD.cash,
    most: Math.max(RECORD.cash, ...rows.map((r) => r.share)),
    months: months.length,
    years,
    buys: RECORD.holdings.reduce((n, h) => n + h.buys.length, 0),
    sold: RECORD.holdings.reduce((n, h) => n + h.sold.length, 0),
  };
}

/** Every purchase, oldest first, for the figure's table. */
export function purchases() {
  return RECORD.holdings
    .flatMap((h) => [
      ...h.buys.map((p) => ({ holding: h, p, sale: undefined as Sale | undefined })),
      ...h.sold.map((s) => ({ holding: h, p: s as Purchase, sale: s })),
    ])
    .sort((a, b) => a.p.on.localeCompare(b.p.on) || a.holding.name.localeCompare(b.holding.name))
    .map(({ holding, p, sale }) => ({
      on: dayName(p.on),
      name: holding.name,
      price: money(p.price, holding.currency),
      gain: percent(p.gain),
      sold: sale ? dayName(sale.soldOn) : '',
    }));
}
