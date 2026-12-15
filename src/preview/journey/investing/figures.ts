/**
 * The figures behind About › Investing on /preview (Investing.astro): what is
 * held, drawn four ways in one card (a list, a map, returns as bars, and
 * bubbles), each by stock or by sector; the years; and purchase history, a
 * line a month with each purchase in a readout, or a row a purchase. Build
 * time only, from src/data/investing.json.
 */
import { RECORD, MONTHS, MONTH_SHORT, calendar, dayName, money, signed, type Holding, type Purchase, type Sale, type Tone } from '../../../lib/investing';

const NBSP = ' ';

/** Biggest first. */
export const HELD = RECORD.holdings.filter((h) => h.share > 0).sort((a, b) => b.share - a.share);

/** A share of the account, to one place. */
export const share = (value: number) => `${value.toFixed(1)}%`;

/** A share as the headline says it, whole. */
export const whole = (value: number) => `${Math.round(value)}%`;

/** A return since bought, whole percent, with its sign. */
export const since = (value: number) => `${signed(value)}%`;

/** "a", "a and b", "a, b and c". */
export function listOf(names: string[]): string {
  if (names.length < 2) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/**
 * A return as a shade, on every figure of the page: a holding's since
 * bought, and a month's and a year's too, so one figure takes one shade
 * wherever it is. Any move takes its side's colour, the palest within 5%;
 * then gains step at +5, +25 and +100% and losses at −5, −20 and −50%, the
 * same ratios mirrored, since halving is as far from even as doubling. Only
 * nought is flat.
 */
export function holdTone(gain: number): Tone {
  if (gain >= 100) return 'g3';
  if (gain >= 25) return 'g2';
  if (gain >= 5) return 'g1';
  if (gain > 0) return 'g0';
  if (gain === 0) return 'n';
  if (gain > -5) return 'l0';
  if (gain > -20) return 'l1';
  if (gain > -50) return 'l2';
  return 'l3';
}

/** The key under the map: each shade, and the figure where the next begins. */
export const HOLD_KEY: { tone: Tone; label: string }[] = [
  { tone: 'l3', label: '−50%' },
  { tone: 'l2', label: '−20%' },
  { tone: 'l1', label: '−5%' },
  { tone: 'l0', label: '0' },
  { tone: 'g0', label: '' },
  { tone: 'g1', label: '+5%' },
  { tone: 'g2', label: '+25%' },
  { tone: 'g3', label: '+100%' },
];

/* ---------------------------------------------------------------------------
   The years, from the account's first to today: each one's return, and
   what happened in it in a few words.
--------------------------------------------------------------------------- */

export interface YearTotal {
  year: number;
  /** The year's return, in percent. */
  total: number;
  /** Under the year: what happened in it, in a few words. */
  note: string;
}

export const YEARS: YearTotal[] = (() => {
  const opened = Number(RECORD.opened.slice(0, 4));
  return calendar().map(({ year, total }) => {
    let buys = 0;
    let sales = 0;
    for (const h of RECORD.holdings) {
      for (const b of [...h.buys, ...h.sold]) if (b.on.startsWith(`${year}`)) buys += 1;
      for (const s of h.sold) if (s.soldOn.startsWith(`${year}`)) sales += 1;
    }
    const said: string[] = [];
    if (year === opened) said.push('Opened the account');
    if (buys) said.push(`${buys} ${buys === 1 ? 'purchase' : 'purchases'}`);
    if (sales) said.push(`${sales} ${sales === 1 ? 'sale' : 'sales'}`);
    return { year, total, note: said.join(', ') };
  });
})();

/* ---------------------------------------------------------------------------
   The list: the ten biggest holdings, then the rest under one row that
   opens.
--------------------------------------------------------------------------- */

export const TOP = HELD.slice(0, 10);
export const MORE = HELD.slice(10);
export const MORE_SHARE = MORE.reduce((sum, h) => sum + h.share, 0);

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

/** For a box or a circle too small for the sector's name. */
const SECTOR_SHORT: Record<string, string> = {
  Technology: 'Tech',
  'Communication services': 'Comms',
  'Consumer discretionary': 'Discretionary',
  'Consumer staples': 'Staples',
  Industrials: 'Industry',
  'Health care': 'Health',
  'Index funds': 'Funds',
};

export function sectorOf(h: Holding): string {
  if (h.kind === 'fund') return 'Index funds';
  const sector = SECTOR_OF[h.symbol];
  if (!sector) throw new Error(`investing: give ${h.symbol} (${h.name}) a sector in SECTOR_OF.`);
  return sector;
}

export interface Sector {
  name: string;
  /** Percent of the account. */
  share: number;
  /**
   * Percent since bought, on what the sector's holdings cost: each holding's
   * cost is its value over one plus its return, so the figure is the whole
   * sector's, not an average of its members'.
   */
  gain: number;
  tone: Tone;
  /** Biggest first. */
  members: Holding[];
}

export const SECTORS: Sector[] = (() => {
  const groups = new Map<string, Holding[]>();
  for (const h of HELD) groups.set(sectorOf(h), [...(groups.get(sectorOf(h)) ?? []), h]);
  return [...groups]
    .map(([name, members]) => {
      const value = members.reduce((sum, h) => sum + h.share, 0);
      const cost = members.reduce((sum, h) => sum + h.share / (1 + (h.gain ?? 0) / 100), 0);
      const gain = (value / cost - 1) * 100;
      return { name, share: value, gain, tone: holdTone(gain), members };
    })
    .sort((a, b) => b.share - a.share);
})();

/* ---------------------------------------------------------------------------
   What the card's graphs draw: each holding, or each sector, biggest first.
--------------------------------------------------------------------------- */

export type Of = 'stocks' | 'sectors';

/** What a box, a bar or a circle stands for: a holding, or a sector. */
export interface MapItem {
  name: string;
  /** For a box too narrow for the name; empty for none. */
  ticker: string;
  share: number;
  gain: number;
  /** The readout's second line. */
  tip2: string;
}

export const tickerOf = (symbol: string) => {
  const bare = symbol.replace(/\.[A-Z]+$/, '');
  return /^\d+$/.test(bare) ? '' : bare;
};

export const HELD_ITEMS: MapItem[] = HELD.map((h) => ({
  name: h.name,
  ticker: tickerOf(h.symbol),
  share: h.share,
  gain: h.gain ?? 0,
  tip2: `${share(h.share)} of the account, ${since(h.gain ?? 0)} since bought`,
}));

const holdings = (n: number) => (n === 1 ? 'one holding' : `${n} holdings`);

const SECTOR_ITEMS: MapItem[] = SECTORS.map((s) => {
  const ticker = SECTOR_SHORT[s.name];
  if (!ticker) throw new Error(`investing: give the sector ${s.name} a short name in SECTOR_SHORT.`);
  return {
    name: s.name,
    ticker,
    share: s.share,
    gain: s.gain,
    tip2: `${share(s.share)} of the account in ${holdings(s.members.length)}, ${since(s.gain)} since bought`,
  };
});

export const itemsOf = (of: Of): MapItem[] => (of === 'stocks' ? HELD_ITEMS : SECTOR_ITEMS);

/* ---------------------------------------------------------------------------
   The return axis, which Returns and Bubbles share, by stock and by sector
   alike, so a switch between them keeps the scale. A return off it stops the
   build, to widen it.
--------------------------------------------------------------------------- */

export const AXIS = { min: -100, max: 250, step: 50 } as const;

for (const item of [...HELD_ITEMS, ...SECTOR_ITEMS]) {
  if (item.gain < AXIS.min || item.gain > AXIS.max) {
    throw new Error(`investing: ${item.name} returns ${since(item.gain)}, off the axis; widen AXIS in figures.ts.`);
  }
}

/** Where a return falls along the axis, in percent of its length from the low end. */
export const axisAt = (gain: number) => ((gain - AXIS.min) / (AXIS.max - AXIS.min)) * 100;

export interface Tick {
  value: number;
  label: string;
  /** Every hundred: the ticks a phone keeps. */
  major: boolean;
}

export const TICKS: Tick[] = Array.from({ length: (AXIS.max - AXIS.min) / AXIS.step + 1 }, (_, i) => {
  const value = AXIS.min + i * AXIS.step;
  return { value, label: value === 0 ? '0' : since(value), major: value % 100 === 0 };
});

/* ---------------------------------------------------------------------------
   How wide a label is set in Inter, so the map and the bubbles know what
   fits before the page is drawn.
--------------------------------------------------------------------------- */

/**
 * Inter's advance for a character, in ems: measured in Chrome at weight 600,
 * the heaviest a label uses, and grouped, each group at about its widest.
 * Figures are tabular, so every digit is as wide as the widest.
 */
function advance(ch: string): number {
  if ("ijlI.' ".includes(ch)) return 0.25;
  if ('frt'.includes(ch)) return 0.36;
  if (ch === '-') return 0.44;
  if (ch === 'w') return 0.8;
  if (ch === 'm' || ch === 'M') return 0.88;
  if (ch === 'W') return 0.98;
  if (ch === '%') return 0.91;
  if (/[0-9+−&]/.test(ch)) return 0.65;
  if (/[A-Z]/.test(ch)) return 0.72;
  return 0.59;
}

/** A label's width in pixels at `size`, a little over, so what is said to fit does. */
export const textWidth = (text: string, size: number) => [...text].reduce((sum, ch) => sum + advance(ch), 0) * size * 1.03;

/* ---------------------------------------------------------------------------
   The map: the holdings, or the sectors, tile one box, biggest first, each
   as near square as the box allows (squarified); cash keeps a strip of its
   own beside them.
--------------------------------------------------------------------------- */

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

function squarify(values: number[], box: Box): Box[] {
  const total = values.reduce((a, b) => a + b, 0);
  const scale = (box.w * box.h) / total;
  const areas = values.map((v) => v * scale);
  const out: Box[] = [];
  let free = { ...box };
  let row: number[] = [];

  const worst = (items: number[], side: number) => {
    const sum = items.reduce((a, b) => a + b, 0);
    const most = Math.max(...items);
    const least = Math.min(...items);
    return Math.max((side * side * most) / (sum * sum), (sum * sum) / (side * side * least));
  };

  const lay = (items: number[]) => {
    const sum = items.reduce((a, b) => a + b, 0);
    if (free.w >= free.h) {
      const w = sum / free.h;
      let y = free.y;
      for (const a of items) {
        out.push({ x: free.x, y, w, h: a / w });
        y += a / w;
      }
      free = { x: free.x + w, y: free.y, w: free.w - w, h: free.h };
    } else {
      const h = sum / free.w;
      let x = free.x;
      for (const a of items) {
        out.push({ x, y: free.y, w: a / h, h });
        x += a / h;
      }
      free = { x: free.x, y: free.y + h, w: free.w, h: free.h - h };
    }
  };

  for (const a of areas) {
    const side = Math.min(free.w, free.h);
    if (row.length === 0 || worst([...row, a], side) <= worst(row, side)) row.push(a);
    else {
      lay(row);
      row = [a];
    }
  }
  if (row.length) lay(row);
  return out;
}

/** How much of a tile's label fits: 0 none, 1 the name, 2 and the share, 3 and the return. */
export type Fit = 0 | 1 | 2 | 3;

/**
 * The name wraps at its spaces where it must; every word has to fit whole.
 * `side` and `end` are the box's padding across and down, with 2px to spare.
 */
function fit(name: string, w: number, h: number, size: number, side = 11, end = 8): Fit {
  const room = w - 2 * side - 2;
  const space = size * 0.3;
  const words = name.split(' ').map((word) => textWidth(word, size));
  if (Math.max(...words) > room) return 0;
  let lines = 1;
  let run = 0;
  for (const word of words) {
    if (run === 0) run = word;
    else if (run + space + word <= room) run += space + word;
    else {
      lines += 1;
      run = word;
    }
  }
  const line = size * 1.3;
  const tall = h - 2 * end - 2;
  if (tall < lines * line) return 0;
  if (tall < (lines + 1) * line) return 1;
  if (tall < (lines + 2) * line + 4) return 2;
  return 3;
}

/**
 * The map is drawn three ways, each for a band of widths: its shape, the
 * narrowest it is drawn there (for what labels fit), and which side cash
 * takes.
 */
export const MAP_LAYOUTS = [
  { key: 'w', ratio: 2.3, narrowest: 1028, cash: 'right', size: 16 },
  { key: 'm', ratio: 1.55, narrowest: 600, cash: 'right', size: 15 },
  { key: 'p', ratio: 0.8, narrowest: 296, cash: 'bottom', size: 14 },
] as const;

export interface Tile {
  name: string;
  /** The ticker, for a box too narrow for the name; none where it is only a number (Hong Kong's). */
  ticker: string;
  tone: Tone | 'cash';
  share: string;
  gain: string;
  tip: string;
  tip2: string;
  /**
   * Per layout key: left, top, width and height in percent, which label the
   * box takes (n the name, t the ticker) and how much of it fits.
   */
  at: Record<string, { x: number; y: number; w: number; h: number; label: string }>;
}

/**
 * The name where it fits, else the ticker; then how much of the rest fits
 * under it. A box that would otherwise stay blank tries both again with 5px
 * of padding all round, and its label says so with an s (n, s, lines),
 * which HoldMap.astro answers with that padding.
 */
function labelFor(name: string, ticker: string, w: number, h: number, size: number): string {
  const at = (side: number, end: number, mark: string) => {
    const byName = fit(name, w, h, size, side, end);
    if (byName > 0) return `n${mark}${byName}`;
    const byTicker = ticker ? fit(ticker, w, h, size, side, end) : 0;
    return byTicker > 0 ? `t${mark}${byTicker}` : '';
  };
  return at(11, 8, '') || at(5, 5, 's') || (ticker ? 't0' : 'n0');
}

/** The boxes for each of MAP_LAYOUTS. */
export function mapTiles(items: MapItem[]): Tile[] {
  const tiles: Tile[] = items.map((item) => ({
    name: item.name,
    ticker: item.ticker,
    tone: holdTone(item.gain),
    share: share(item.share),
    gain: since(item.gain),
    tip: item.name,
    tip2: item.tip2,
    at: {},
  }));
  const cash: Tile = {
    name: 'Cash',
    ticker: '',
    tone: 'cash',
    share: share(RECORD.cash),
    gain: '',
    tip: 'Cash',
    tip2: `${share(RECORD.cash)} of the account, not invested`,
    at: {},
  };
  const invested = items.reduce((sum, item) => sum + item.share, 0);
  const all = invested + RECORD.cash;

  for (const layout of MAP_LAYOUTS) {
    const W = layout.narrowest;
    const H = W / layout.ratio;
    const cut = RECORD.cash / all;
    const held: Box =
      layout.cash === 'right' ? { x: 0, y: 0, w: W * (1 - cut), h: H } : { x: 0, y: 0, w: W, h: H * (1 - cut) };
    const cashBox: Box =
      layout.cash === 'right' ? { x: W * (1 - cut), y: 0, w: W * cut, h: H } : { x: 0, y: H * (1 - cut), w: W, h: H * cut };
    const boxes = squarify(
      items.map((item) => item.share),
      held,
    );
    const pct = (b: Box, tile: Tile) => ({
      x: (b.x / W) * 100,
      y: (b.y / H) * 100,
      w: (b.w / W) * 100,
      h: (b.h / H) * 100,
      label: labelFor(tile.name, tile.ticker, b.w - 2, b.h - 2, layout.size),
    });
    boxes.forEach((b, i) => (tiles[i].at[layout.key] = pct(b, tiles[i])));
    cash.at[layout.key] = pct(cashBox, cash);
  }
  return [...tiles, cash];
}

/* ---------------------------------------------------------------------------
   Bubbles: a circle a holding or a sector, placed along the axis by its
   return and as big as its share of the account, the circles packed either
   side of the axis's line without touching (a swarm), biggest first, so the
   biggest sit on the line. Laid out three ways, as the map is: across the
   card at 1140px and more (w) and in a middle band (m), and upright on a
   phone (p), return rising up the screen. Each is laid out at the narrowest
   it is drawn and scales up from there, so what fits there fits wider.
--------------------------------------------------------------------------- */

const BUBBLE_LAYOUTS = [
  { key: 'w', width: 1028, biggest: 54, upright: false },
  { key: 'm', width: 600, biggest: 40, upright: false },
  { key: 'p', width: 296, biggest: 36, upright: true },
] as const;

/** Upright: the axis's length, and the gutter its labels take. */
const UPRIGHT = { length: 680, gutter: 46 } as const;
/** Across: the band under the circles that the axis's labels take. */
const BAND = 30;
/** Room above and below the swarm for a name beside a circle. */
const ROOM = 28;
/** The space kept between two circles. */
const APART = 3;

/** A circle's radius is as the root of its share, the same for stocks and sectors. */
const BIGGEST_SHARE = Math.max(...HELD.map((h) => h.share));

const LABEL = { size: 13, line: 17 } as const;

/** A label's width in pixels. */
const labelWidth = (text: string) => textWidth(text, LABEL.size);

export interface Bubble {
  name: string;
  tone: Tone;
  tip2: string;
  /** Its centre, in percent of the plot's width and height. */
  x: number;
  y: number;
  /** Its diameter, in percent of the plot's width. */
  d: number;
  /** What it says inside, a line each, the return last; none when nothing fits. */
  inside: string[];
  /** Whether the last line inside is the return. */
  insideGain: boolean;
}

type Side = 'a' | 'b' | 'l' | 'r' | 'ar' | 'br' | 'al' | 'bl';

/** A name set beside its circle, where it fits inside none. */
export interface BubbleLabel {
  name: string;
  gain: string;
  /**
   * Which side of its circle: above, below, left or right, or off one of
   * its four corners (`ar`, above and to the right).
   */
  side: Side;
  /** The point of its circle's edge it hangs from, in percent of the plot. */
  x: number;
  y: number;
}

export interface BubbleTick extends Tick {
  /** Along the axis, in percent: of the width across, of the height upright. */
  at: number;
}

export interface BubblePlot {
  key: 'w' | 'm' | 'p';
  upright: boolean;
  /** Width over height. */
  ratio: number;
  bubbles: Bubble[];
  labels: BubbleLabel[];
  ticks: BubbleTick[];
  /** Upright, the gutter at the left; across, the band at the foot. In percent of the plot. */
  edge: number;
}

interface Disc {
  u: number;
  r: number;
}

/** Each disc's place across the line, nearest it that touches none placed before. */
function swarm(discs: Disc[]): number[] {
  const placed: { u: number; v: number; r: number }[] = [];
  const out = new Array<number>(discs.length).fill(0);
  const order = discs.map((_, i) => i).sort((a, b) => discs[b].r - discs[a].r);
  for (const i of order) {
    const { u, r } = discs[i];
    const tries = [0];
    for (const q of placed) {
      const reach = r + q.r + APART;
      const du = Math.abs(u - q.u);
      if (du < reach) {
        const dv = Math.sqrt(reach * reach - du * du);
        tries.push(q.v + dv, q.v - dv);
      }
    }
    tries.sort((a, b) => Math.abs(a) - Math.abs(b) || b - a);
    const v = tries.find((t) => placed.every((q) => Math.hypot(u - q.u, t - q.v) >= r + q.r + APART - 1e-6));
    if (v === undefined) throw new Error('investing: a bubble found no place.');
    out[i] = v;
    placed.push({ u, v, r });
  }
  return out;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const clearOfCircle = (b: Rect, c: { x: number; y: number; r: number }, margin: number) => {
  const nx = Math.max(b.x, Math.min(c.x, b.x + b.w));
  const ny = Math.max(b.y, Math.min(c.y, b.y + b.h));
  return Math.hypot(c.x - nx, c.y - ny) >= c.r + margin;
};

const clearOfRect = (a: Rect, b: Rect, margin: number) =>
  a.x + a.w + margin <= b.x || b.x + b.w + margin <= a.x || a.y + a.h + margin <= b.y || b.y + b.h + margin <= a.y;

/** The name in one line, or in two at the space nearest its middle. */
function nameLines(name: string): string[][] {
  const ways = [[name]];
  const spaces = [...name.matchAll(/ /g)].map((m) => m.index ?? 0);
  if (spaces.length) {
    const cut = spaces.sort((a, b) => Math.abs(a - name.length / 2) - Math.abs(b - name.length / 2))[0];
    ways.push([name.slice(0, cut), name.slice(cut + 1)]);
  }
  return ways;
}

const fitsInside = (lines: string[], r: number) =>
  Math.hypot(Math.max(...lines.map(labelWidth)) / 2, (lines.length * LABEL.line) / 2) <= r - 4;

interface Laid {
  item: MapItem;
  x: number;
  y: number;
  r: number;
}

function lay(of: Of, layout: (typeof BUBBLE_LAYOUTS)[number]) {
  const k = layout.biggest / Math.sqrt(BIGGEST_SHARE);
  const W = layout.width;
  const items = itemsOf(of);
  const along = (gain: number) =>
    layout.upright ? ((AXIS.max - gain) / (AXIS.max - AXIS.min)) * UPRIGHT.length : (axisAt(gain) / 100) * W;
  const discs = items.map((item) => ({ u: along(item.gain), r: k * Math.sqrt(item.share) }));
  const v = swarm(discs);
  const low = Math.min(...discs.map((d, i) => v[i] - d.r));
  const high = Math.max(...discs.map((d, i) => v[i] + d.r));
  return { items, discs, v, low, high, W };
}

const plots = new Map<string, BubblePlot>();

/** The three layouts of `of`'s bubbles; stocks and sectors share each one's height. */
export function bubblePlots(of: Of): BubblePlot[] {
  return BUBBLE_LAYOUTS.map((layout) => {
    const key = `${of}-${layout.key}`;
    const done = plots.get(key);
    if (done) return done;

    const mine = lay(of, layout);
    const both = [lay('stocks', layout), lay('sectors', layout)];
    const W = layout.width;
    let H: number;
    let laid: Laid[];
    // The area circles and labels may take.
    let area: Rect;

    if (layout.upright) {
      H = UPRIGHT.length + 2 * ROOM;
      const room = W - UPRIGHT.gutter;
      const widest = Math.max(...both.map((b) => b.high - b.low));
      if (widest > room) throw new Error(`investing: the upright bubbles need ${Math.ceil(widest)}px; make them smaller.`);
      const mid = UPRIGHT.gutter + room / 2 - (mine.high + mine.low) / 2;
      laid = mine.items.map((item, i) => ({ item, x: mid + mine.v[i], y: ROOM + mine.discs[i].u, r: mine.discs[i].r }));
      area = { x: UPRIGHT.gutter, y: 0, w: room, h: H };
    } else {
      const tallest = Math.max(...both.map((b) => b.high - b.low));
      const plotH = tallest + 2 * ROOM;
      H = plotH + BAND;
      const mid = plotH / 2 - (mine.high + mine.low) / 2;
      laid = mine.items.map((item, i) => ({ item, x: mine.discs[i].u, y: mid + mine.v[i], r: mine.discs[i].r }));
      area = { x: 0, y: 0, w: W, h: plotH };
    }

    // Labels: inside where the name and return fit, else beside, biggest first.
    const taken: Rect[] = [];
    const labels: BubbleLabel[] = [];
    const bubbles: Bubble[] = [];
    const sides: Side[] = layout.upright ? ['r', 'l', 'br', 'ar', 'bl', 'al', 'b', 'a'] : ['b', 'a', 'r', 'l', 'br', 'ar', 'bl', 'al'];
    const CORNER = Math.SQRT1_2;
    const order = laid.map((_, i) => i).sort((a, b) => laid[b].r - laid[a].r);
    const inside = new Map<number, { lines: string[]; gain: boolean }>();

    const beside = (c: Laid, name: string, gain: string) => {
      for (const side of sides) {
        const stacked = side === 'l' || side === 'r';
        const w = stacked ? Math.max(labelWidth(name), labelWidth(gain)) : labelWidth(`${name} ${gain}`);
        const h = stacked ? 2 * LABEL.line : LABEL.line;
        // The point of the circle's edge the label hangs from.
        const [ax, ay] =
          side === 'b'
            ? [c.x, c.y + c.r]
            : side === 'a'
              ? [c.x, c.y - c.r]
              : side === 'r'
                ? [c.x + c.r, c.y]
                : side === 'l'
                  ? [c.x - c.r, c.y]
                  : [c.x + (side.endsWith('r') ? 1 : -1) * c.r * CORNER, c.y + (side.startsWith('b') ? 1 : -1) * c.r * CORNER];
        const box: Rect =
          side === 'b'
            ? { x: ax - w / 2, y: ay + 4, w, h }
            : side === 'a'
              ? { x: ax - w / 2, y: ay - 4 - h, w, h }
              : side === 'r'
                ? { x: ax + 6, y: ay - h / 2, w, h }
                : side === 'l'
                  ? { x: ax - 6 - w, y: ay - h / 2, w, h }
                  : { x: side.endsWith('r') ? ax + 3 : ax - 3 - w, y: side.startsWith('b') ? ay + 3 : ay - 3 - h, w, h };
        const within = box.x >= area.x && box.y >= area.y && box.x + box.w <= area.x + area.w && box.y + box.h <= area.y + area.h;
        if (!within) continue;
        if (!laid.every((o) => clearOfCircle(box, o, 3))) continue;
        if (!taken.every((t) => clearOfRect(box, t, 4))) continue;
        // Off a corner, a label is read as naming the circle nearest it, so
        // its own must be plainly the nearest: every other 8px further off.
        // Above, below or at a side, it is centred on its own and reads so.
        const gap = (o: Laid) => {
          const nx = Math.max(box.x, Math.min(o.x, box.x + box.w));
          const ny = Math.max(box.y, Math.min(o.y, box.y + box.h));
          return Math.hypot(o.x - nx, o.y - ny) - o.r;
        };
        if (side.length === 2 && !laid.every((o) => o === c || gap(o) >= gap(c) + 8)) continue;
        taken.push(box);
        labels.push({ name, gain, side, x: (ax / W) * 100, y: (ay / H) * 100 });
        return true;
      }
      return false;
    };

    for (const i of order) {
      const c = laid[i];
      const gain = since(c.item.gain);
      // A short name only stands in for a long one: LVMH says more than MC.
      const short = c.item.name.length > 6 ? c.item.ticker : '';
      const full = nameLines(c.item.name).map((lines) => [...lines, gain]).find((lines) => fitsInside(lines, c.r));
      if (full) {
        inside.set(i, { lines: full, gain: true });
        continue;
      }
      if (beside(c, c.item.name, gain)) continue;
      // The name alone, before a ticker: QQQ or EL means little to most readers.
      const named = nameLines(c.item.name).find((lines) => fitsInside(lines, c.r));
      if (named) {
        inside.set(i, { lines: named, gain: false });
        continue;
      }
      if (short && fitsInside([short, gain], c.r)) {
        inside.set(i, { lines: [short, gain], gain: true });
        continue;
      }
      if (short && beside(c, short, gain)) continue;
      if (short && fitsInside([short], c.r)) inside.set(i, { lines: [short], gain: false });
    }

    laid.forEach((c, i) => {
      const words = inside.get(i);
      bubbles.push({
        name: c.item.name,
        tone: holdTone(c.item.gain),
        tip2: c.item.tip2,
        x: (c.x / W) * 100,
        y: (c.y / H) * 100,
        d: ((2 * c.r) / W) * 100,
        inside: words?.lines ?? [],
        insideGain: words?.gain ?? false,
      });
    });

    const ticks = TICKS.map((t) => ({
      ...t,
      at: layout.upright ? ((ROOM + ((AXIS.max - t.value) / (AXIS.max - AXIS.min)) * UPRIGHT.length) / H) * 100 : axisAt(t.value),
    }));

    const plot: BubblePlot = {
      key: layout.key,
      upright: layout.upright,
      ratio: W / H,
      bubbles,
      labels,
      ticks,
      edge: layout.upright ? (UPRIGHT.gutter / W) * 100 : (BAND / H) * 100,
    };
    plots.set(key, plot);
    return plot;
  });
}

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
