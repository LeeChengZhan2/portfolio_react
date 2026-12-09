/**
 * What the /preview pages' motion shares: Home's (motion.ts) and the pages
 * after it (inner.ts). Pure helpers only, so importing this runs nothing.
 */

export type Ease = (progress: number) => number;
export type Range = () => [number, number];

export interface Box {
  top: number;
  height: number;
}

/** A CSS cubic-bezier() as an easing function. */
export function bezier(x1: number, y1: number, x2: number, y2: number): Ease {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const x = (t: number) => ((ax * t + bx) * t + cx) * t;
  const y = (t: number) => ((ay * t + by) * t + cy) * t;
  const slope = (t: number) => (3 * ax * t + 2 * bx) * t + cx;

  return (progress) => {
    if (progress <= 0) return 0;
    if (progress >= 1) return 1;
    let t = progress;
    for (let i = 0; i < 8; i++) {
      const error = x(t) - progress;
      if (Math.abs(error) < 1e-6) return y(t);
      const d = slope(t);
      if (Math.abs(d) < 1e-6) break;
      t -= error / d;
    }
    let lo = 0;
    let hi = 1;
    t = progress;
    for (let i = 0; i < 40 && Math.abs(x(t) - progress) > 1e-6; i++) {
      if (x(t) < progress) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
    }
    return y(t);
  };
}

/** H's landing ease, for everything that arrives. */
export const LAND = bezier(0.45, 0, 0.25, 1);
/** CSS ease-in-out, the menu's squeeze. */
export const SWAY = bezier(0.42, 0, 0.58, 1);

/** An element's top on the page, from layout alone. */
export function pageTop(el: HTMLElement): number {
  let top = 0;
  for (let node: HTMLElement | null = el; node; node = node.offsetParent as HTMLElement | null) {
    top += node.offsetTop;
  }
  return top;
}
