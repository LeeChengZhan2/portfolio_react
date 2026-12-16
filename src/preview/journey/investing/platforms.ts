/**
 * The two accounts behind About › Investing, described alike, so a page can
 * draw either or both: the mark, when it started, the return of each year,
 * the holdings card's figures (card.ts) and the purchase history. Build time
 * only.
 */
import { RECORD, calendar, monthName } from '../../../lib/investing';
import type { Card } from './card';
import { ETORO } from './figures';
import { MOOMOO, MOOMOO_RECORD } from './moomoo';
import { ETORO_HISTORY, MOOMOO_HISTORY, type History } from './history';

export interface Platform {
  id: 'etoro' | 'moomoo';
  name: string;
  /** The brand's own mark, and how wide it is drawn beside a name at 32px. */
  mark: string;
  markSize: number;
  /** "February 2020". */
  since: string;
  years: Map<number, number>;
  card: Card;
  history: History;
}

export const PLATFORMS: Platform[] = [
  {
    id: 'etoro',
    name: 'eToro',
    mark: '/assets/icon/etoro-green.png',
    markSize: 38,
    since: monthName(RECORD.opened),
    years: new Map(calendar().map((y) => [y.year, y.total])),
    card: ETORO,
    history: ETORO_HISTORY,
  },
  {
    id: 'moomoo',
    name: 'Moomoo',
    mark: '/assets/icon/moomoo-orange.png',
    markSize: 32,
    since: monthName(MOOMOO_RECORD.started),
    years: new Map(MOOMOO_RECORD.years),
    card: MOOMOO,
    history: MOOMOO_HISTORY,
  },
];

/** Every year either account has been open. */
export const YEARS = [...new Set(PLATFORMS.flatMap((p) => [...p.years.keys()]))].sort((a, b) => a - b);
