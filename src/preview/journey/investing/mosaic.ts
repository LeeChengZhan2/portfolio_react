/**
 * An account's holdings as one picture: a box a holding, as big as its
 * share, and what each box can say at every width its card takes. Build time
 * only.
 *
 * The boxes are placed in percent, so a card that widens or narrows
 * stretches its picture. Words do not stretch, so what each box says is
 * worked out here for each width, as lines already broken: while the card
 * moves nothing wraps, and a box keeps the words it has at rest wherever
 * they still fit.
 */
import type { Tone } from '../../../lib/investing';
import { holdTone, share, since, squarify, textWidth, type Card, type MapItem } from './card';

/** The picture's shape, per layout: across most screens, in a middle band, on a phone. */
const LAYOUTS = [
  { key: 'w', wide: 560, tall: 268 },
  { key: 'm', wide: 400, tall: 196 },
  { key: 'p', wide: 350, tall: 176 },
] as const;

/**
 * Per band of screen widths: its layout, the narrowest the pair of cards is
 * there, how tall the picture is, its type, and how many times as wide the
 * card pointed at is as the other. On a phone the two stand one over the
 * other, so neither widens. Accounts.astro has the same bands and heights.
 */
const BANDS = [
  { key: 'x', layout: 'w', pair: 1183, tall: 252, size: 15, grow: 1.75 },
  { key: 'w', layout: 'w', pair: 1044, tall: 252, size: 15, grow: 1.75 },
  { key: 'n', layout: 'm', pair: 804, tall: 196, size: 13, grow: 1.5 },
  { key: 'm', layout: 'm', pair: 625, tall: 196, size: 13, grow: 1.5 },
  { key: 'p', layout: 'p', pair: 350, tall: 176, size: 13, grow: null },
  { key: 'q', layout: 'p', pair: 320, tall: 176, size: 13, grow: null },
  { key: 's', layout: 'p', pair: 280, tall: 176, size: 13, grow: null },
] as const;

/** Between the two cards, and the edge a card keeps round its picture, both sides together. */
const GAP = 16;
const EDGE = 12;
/** A box's own edge, the hairline between it and the next, both sides together. */
const SEAM = 2;

type State = 'rest' | 'big' | 'small';

const pictureWidth = ({ pair, grow }: (typeof BANDS)[number], state: State) => {
  if (grow === null) return pair - EDGE;
  const both = pair - GAP;
  return (state === 'rest' ? both / 2 : (both * (state === 'big' ? grow : 1)) / (1 + grow)) - EDGE;
};

interface Setting {
  lines: string[];
  /** Set close to the box's edges, where that is the only way it fits. */
  tight: boolean;
}

/** A box's padding, across and down, as Accounts.astro sets it, and the least kept under the last line. */
const PAD = { loose: { side: 10, end: 8, foot: 4 }, tight: { side: 5, end: 4, foot: 2 } } as const;
const LEADING = 1.3;
/** The most lines a name is broken over. */
const MOST_LINES = 2;

/** What a name is cut to where it does not fit whole, before its ticker is tried. */
const SHORT: Record<string, string[]> = { 'Nasdaq-100 fund': ['Nasdaq-100', 'Nasdaq'], 'S&P 500 fund': ['S&P 500'] };
/** Tickers that say nothing to most readers, as one or two letters do. */
const CODES = new Set(['QQQ', 'RMS']);

/** `text` broken at its spaces to fit a box `w` wide; nothing where a word is too long, or it runs on too far. */
function broken(text: string, w: number, size: number, tight: boolean): Setting | null {
  const room = w - 2 * PAD[tight ? 'tight' : 'loose'].side;
  const lines: string[] = [];
  for (const word of text.split(' ')) {
    if (textWidth(word, size) > room) return null;
    const joined = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
    if (lines.length && textWidth(joined, size) <= room) lines[lines.length - 1] = joined;
    else lines.push(word);
  }
  return lines.length > MOST_LINES ? null : { lines, tight };
}

function fits({ lines, tight }: Setting, w: number, h: number, size: number, more: number): boolean {
  const pad = PAD[tight ? 'tight' : 'loose'];
  const wide = Math.max(...lines.map((line) => textWidth(line, size)));
  return wide <= w - 2 * pad.side && (lines.length + more) * size * LEADING <= h - pad.end - pad.foot;
}

const same = (a: Setting, b: Setting) => a.tight === b.tight && a.lines.join('\n') === b.lines.join('\n');

/**
 * What a box says: its name, else the name cut short, else a ticker a reader
 * may know, else nothing. `gain` asks for room for the return under it: a
 * short name with its return beats a whole one without. `kept` is what the
 * box says at rest, which it goes on saying where that does as well.
 */
function wordsIn(item: MapItem, w: number, h: number, size: number, gain: boolean, kept?: Setting | null): Setting | null {
  const names = [item.name, ...(SHORT[item.name] ?? [])];
  const ticker = item.ticker.length > 2 && !CODES.has(item.ticker) ? [item.ticker] : [];
  const first = (texts: string[], more: number) => {
    for (const text of texts) {
      const ways = [kept?.lines.join(' ') === text ? kept : null, broken(text, w, size, false), broken(text, w, size, true)];
      const found = ways.find((way) => way && fits(way, w, h, size, more));
      if (found) return found;
    }
    return null;
  };
  return (gain && first(names, 1)) || first(names, 0) || (gain && first(ticker, 1)) || first(ticker, 0);
}

export interface Words extends Setting {
  /** Where the box says this: "x-rest x-big w-small", a band and how its card stands. */
  on: string;
  /** Where there is room for the return under it: at rest as `near`, for a phone's card in the middle of the screen. */
  gainOn: string;
}

export interface MosaicBox {
  item: MapItem;
  tone: Tone;
  gain: string;
  /** The holding in words, for a screen reader. */
  said: string;
  words: Words[];
  /** Its place per layout, and how much of the brand's colour it takes. */
  style: string;
}

export function mosaicOf(card: Card): MosaicBox[] {
  const items = card.itemsOf('stocks');
  const most = Math.max(...items.map((i) => i.share));
  const laid = new Map(
    LAYOUTS.map(({ key, wide, tall }) => [
      key as string,
      squarify(
        items.map((i) => i.share),
        { x: 0, y: 0, w: (wide / tall) * 100, h: 100 },
      ).map((b) => ({ x: (b.x * tall) / wide, y: b.y, w: (b.w * tall) / wide, h: b.h })),
    ]),
  );

  return items.map((item, i) => {
    const words: { setting: Setting; on: string[]; gainOn: string[] }[] = [];
    const say = (setting: Setting | null, on: string, gain: string | null) => {
      if (!setting) return;
      let found = words.find((w) => same(w.setting, setting));
      if (!found) words.push((found = { setting, on: [], gainOn: [] }));
      found.on.push(on);
      if (gain) found.gainOn.push(gain);
    };

    for (const band of BANDS) {
      const box = laid.get(band.layout)![i];
      const h = (box.h / 100) * band.tall - SEAM;
      const at = (state: State) => (box.w / 100) * pictureWidth(band, state) - SEAM;
      const room = (s: Setting | null, state: State) => s !== null && fits(s, at(state), h, band.size, 1);
      const rest = wordsIn(item, at('rest'), h, band.size, band.grow === null);
      say(rest, `${band.key}-rest`, room(rest, 'rest') ? `${band.key}-near` : null);
      if (band.grow === null) continue;
      const big = wordsIn(item, at('big'), h, band.size, true, rest);
      say(big, `${band.key}-big`, room(big, 'big') ? `${band.key}-big` : null);
      say(wordsIn(item, at('small'), h, band.size, false, rest), `${band.key}-small`, null);
    }

    const places = LAYOUTS.map(({ key }) => {
      const b = laid.get(key)![i];
      return `--${key}x:${b.x.toFixed(3)}%;--${key}y:${b.y.toFixed(3)}%;--${key}w:${b.w.toFixed(3)}%;--${key}h:${b.h.toFixed(3)}%`;
    });
    return {
      item,
      tone: holdTone(item.gain),
      gain: since(item.gain),
      said: `${item.name}: ${share(item.share)}, ${since(item.gain)} since bought`,
      words: words.map((w) => ({ ...w.setting, on: w.on.join(' '), gainOn: w.gainOn.join(' ') })),
      style: `${places.join(';')};--s:${(24 + 76 * Math.sqrt(item.share / most)).toFixed(0)}%;--at:${(laid.get('w')![i].x / 100).toFixed(2)}`,
    };
  });
}
