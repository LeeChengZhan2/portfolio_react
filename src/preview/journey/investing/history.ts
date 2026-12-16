/**
 * Moomoo's purchase history, in the shapes Ledger.astro draws eToro's from
 * (figures.ts). Two things differ. No price is given, only the return: the
 * account's prices are kept off the page. And a sale is not tied to a
 * purchase, as Moomoo pools them, so its return is against the average paid
 * until that day, and a purchase's own runs to today, or to the sales where
 * all of the holding has been sold since.
 */
import { RECORD, MONTHS, MONTH_SHORT, dayName, monthName } from '../../../lib/investing';
import { holdTone, since } from './card';
import { ledger, summary, type HistoryRow, type HistoryYear, type SummaryChip, type SummaryMonth } from './figures';
import { MOOMOO_RECORD } from './moomoo';

export interface History {
  years: HistoryYear[];
  months: Map<number, SummaryMonth[]>;
  /** False where the rows carry no price. */
  priced: boolean;
  /** The fold's line, its hint and its foot. */
  line: string;
  hint: string;
  foot: string;
}

const day = (iso: string) => `${Number(iso.slice(8, 10))} ${MONTH_SHORT[Number(iso.slice(5, 7)) - 1]}`;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

interface Event {
  on: string;
  sale: boolean;
  name: string;
  gain: number;
  /** A purchase of which all has been sold since. */
  gone: boolean;
}

const EVENTS: Event[] = MOOMOO_RECORD.holdings
  .flatMap((h) => [
    ...h.buys.map(([on, gain, gone = false]) => ({ on, gain, sale: false, name: h.name, gone })),
    ...h.sales.map(([on, gain]) => ({ on, gain, sale: true, name: h.name, gone: false })),
  ])
  .sort((a, b) => b.on.localeCompare(a.on) || Number(b.sale) - Number(a.sale) || a.name.localeCompare(b.name));

function rows(): HistoryYear[] {
  const years = new Map<number, HistoryYear>();
  let before: Event | undefined;
  for (const e of EVENTS) {
    const year = Number(e.on.slice(0, 4));
    if (!years.has(year)) years.set(year, { year, bought: 0, sold: 0, rows: [] });
    const y = years.get(year)!;
    if (e.sale) y.sold += 1;
    else y.bought += 1;
    const row: HistoryRow = {
      day: day(e.on),
      name: e.name,
      price: '',
      change: since(e.gain),
      tone: holdTone(e.gain),
      sale: e.sale,
      note: e.gone ? 'Since sold' : '',
      again: Boolean(before && before.on === e.on && before.sale === e.sale && before.name === e.name),
    };
    y.rows.push(row);
    before = e;
  }
  return [...years.values()];
}

function chips(events: Event[], sale: boolean): SummaryChip[] {
  const by = new Map<string, Event[]>();
  for (const e of [...events].reverse()) if (e.sale === sale) by.set(e.name, [...(by.get(e.name) ?? []), e]);
  return [...by].map(([name, all]) => {
    const end = (e: Event) => (sale ? 'on the average paid' : e.gone ? 'to the sale' : 'since');
    return {
      name,
      count: all.length,
      tip2: all.map((e) => [day(e.on), since(e.gain), ...(e.gone ? ['sold'] : [])].join('\t')).join('\n'),
      said: `${sale ? plural(all.length, 'sale', 'sales') : plural(all.length, 'purchase', 'purchases')}: ${all.map((e) => `${day(e.on)}, ${since(e.gain)} ${end(e)}`).join('; ')}`,
    };
  });
}

function months(): Map<number, SummaryMonth[]> {
  const out = new Map<number, SummaryMonth[]>();
  for (const key of [...new Set(EVENTS.map((e) => e.on.slice(0, 7)))]) {
    const m = Number(key.slice(5, 7)) - 1;
    const mine = EVENTS.filter((e) => e.on.startsWith(key));
    const year = Number(key.slice(0, 4));
    out.set(year, [...(out.get(year) ?? []), { name: MONTHS[m], short: MONTH_SHORT[m], bought: chips(mine, false), sold: chips(mine, true) }]);
  }
  return out;
}

const etoroRows = ledger();
const firstBuy = RECORD.holdings
  .flatMap((h) => [...h.buys, ...h.sold].map((p) => p.on))
  .sort()[0];

export const ETORO_HISTORY: History = {
  years: etoroRows,
  months: summary(),
  priced: true,
  line: `All ${etoroRows.reduce((n, y) => n + y.bought, 0)} purchases since ${monthName(firstBuy)}, with the price paid and the change since`,
  hint: 'Point at a holding, or tap it, to see each purchase’s price and return.',
  foot: `Each price is for one share, in the currency the holding trades in. A return runs from the purchase to ${dayName(RECORD.asOf, true)}, or to the sale for one since sold. eToro publishes sales from the past year only, so earlier ones are missing.`,
};

export const MOOMOO_HISTORY: History = {
  years: rows(),
  months: months(),
  priced: false,
  line: `All ${EVENTS.filter((e) => !e.sale).length} purchases since ${monthName(MOOMOO_RECORD.started)}, with the change since`,
  hint: 'Point at a holding, or tap it, to see each purchase’s return.',
  foot: `A return runs from the purchase to ${dayName(MOOMOO_RECORD.asOf, true)}, or to the sale once a holding is all sold. A sale’s return is against the average I had paid.`,
};
