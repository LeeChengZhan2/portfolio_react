/**
 * The /preview page's motion: every move in design H's spec, run by GSAP's
 * ScrollTrigger instead of the mock's CSS scroll timelines. Firefox does not
 * run scroll timelines by default, and scroll animation on this site lives in
 * GSAP (CLAUDE.md, locked decision 4).
 *
 * Each move keeps the mock's range. The mock named its ranges on view
 * timelines (cover, contain, entry, entry-crossing); the helpers below turn
 * those into scroll positions from each element's place in the layout, read
 * through offsetTop, which ignores transforms, as view timelines do. So a
 * sheet can move without moving the ranges measured inside it.
 *
 * Most moves write a progress from 0 to 1 into a --jr-* number registered in
 * journey.css, and the stylesheet turns it into the property, as the mock's
 * keyframes did. Moves that add up on one element (About waits, holds and
 * drifts) each have their own number, so they add instead of overwriting.
 * Nothing here holds a colour, so the Theme key can switch themes halfway
 * down the page.
 *
 * Under reduced motion none of this runs, and the page is the static one.
 * Touch screens get no beats (the author's call) and no blur on the name.
 */

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

type Ease = (progress: number) => number;
type Range = () => [number, number];

interface Box {
  top: number;
  height: number;
}

/** A CSS cubic-bezier() as an easing function. */
function bezier(x1: number, y1: number, x2: number, y2: number): Ease {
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
const LAND = bezier(0.45, 0, 0.25, 1);
/** CSS ease-in-out, the menu's squeeze. */
const SWAY = bezier(0.42, 0, 0.58, 1);

/** An element's top on the page, from layout alone. */
function pageTop(el: HTMLElement): number {
  let top = 0;
  for (let node: HTMLElement | null = el; node; node = node.offsetParent as HTMLElement | null) {
    top += node.offsetTop;
  }
  return top;
}

/** An element's top inside one of its positioned ancestors, from layout alone. */
function topWithin(el: HTMLElement, ancestor: HTMLElement): number {
  let top = 0;
  for (let node: HTMLElement | null = el; node && node !== ancestor; node = node.offsetParent as HTMLElement | null) {
    top += node.offsetTop;
  }
  return top;
}

const root = document.querySelector<HTMLElement>('.jr');
if (root) start(root);

function start(page: HTMLElement): void {
  const mm = gsap.matchMedia();
  mm.add(
    {
      motion: '(prefers-reduced-motion: no-preference)',
      narrow: '(max-width: 720px)',
      touch: '(hover: none) and (pointer: coarse)',
    },
    (context) => {
      const { motion, narrow, touch } = context.conditions as Record<'motion' | 'narrow' | 'touch', boolean>;
      if (!motion) return;
      return live(page, narrow, touch);
    },
  );

  // Inter arrives after first paint and reflows every heading.
  void document.fonts?.ready.then(() => ScrollTrigger.refresh());
}

function live(page: HTMLElement, narrow: boolean, touch: boolean): (() => void) | undefined {
  const one = <T extends Element = HTMLElement>(selector: string) => page.querySelector<T>(selector);
  const all = <T extends Element = HTMLElement>(selector: string) => Array.from(page.querySelectorAll<T>(selector));

  const found = {
    screen: one('.jr-probe-screen'),
    beat: one('.jr-probe-beat'),
    top: one('.jr-top'),
    nav: one('.jr-nav'),
    hero: one('.jr-hero'),
    zoom: one('.jr-hero-zoom'),
    dim: one('.jr-hero-dim'),
    name: one('.jr-hero-text'),
    about: one('.jr-about'),
    path: one('.jr-path'),
    route: one('.jr-route'),
    routeIn: one('.jr-route-in'),
    work: one('.jr-work'),
    shelf: one('.jr-shelf'),
    lift: one('.jr-else'),
    foot: one('.jr-foot'),
    glow: one('.jr-foot-glow'),
  };
  // Markup missing: stay static rather than half-animated.
  if (Object.values(found).some((el) => !el)) return undefined;
  const el = found as { [K in keyof typeof found]: HTMLElement };

  /* ---- measuring ------------------------------------------------------ */

  let screen = 0; // one screen, as journey.css works it out
  let beat = 0; // one beat: 0 on touch screens

  function measure(): void {
    screen = el.screen.offsetHeight;
    beat = el.beat.offsetHeight;
    page.style.setProperty('--jr-map-h', `${el.routeIn.offsetHeight}px`);
    // The footer waits under the page only if all of it fits the screen.
    page.classList.toggle('jr-docked', el.foot.offsetHeight <= screen);
  }

  page.classList.add('jr-live');
  page.classList.toggle('jr-touch', touch);
  el.path.classList.add('jr-dry');
  measure();
  ScrollTrigger.addEventListener('refreshInit', measure);

  const box = (target: HTMLElement): Box => ({ top: pageTop(target), height: target.offsetHeight });

  // The mock's view-timeline ranges as scroll positions; f is the percentage
  // as a fraction, px a length added to it.
  const cover = (b: Box, f: number, px = 0) => b.top - screen + f * (screen + b.height) + px;
  const entry = (b: Box, f: number) => {
    const from = b.top - screen;
    const to = b.height >= screen ? b.top : b.top + b.height - screen;
    return from + f * (to - from);
  };
  const contain = (b: Box, f: number, px = 0) => {
    const from = b.height >= screen ? b.top : b.top + b.height - screen;
    const to = b.height >= screen ? b.top + b.height - screen : b.top;
    return from + f * (to - from) + px;
  };
  const crossing = (b: Box, f: number, px = 0) => b.top - screen + f * b.height + px;

  const entering = (sheet: HTMLElement): Range => () => {
    const b = box(sheet);
    return [entry(b, 0), entry(b, 1)];
  };
  // A sheet's beat starts as its foot reaches the foot of the screen.
  const beatOf = (sheet: HTMLElement): Range => () => {
    const from = crossing(box(sheet), 1);
    return [from, from + beat];
  };

  /* ---- driving -------------------------------------------------------- */

  const trigger = (range: Range, extra: ScrollTrigger.Vars = {}): ScrollTrigger.Vars => ({
    start: () => range()[0],
    end: () => Math.max(range()[1], range()[0] + 1),
    scrub: true,
    ...extra,
  });

  function drive(
    targets: gsap.TweenTarget,
    from: gsap.TweenVars,
    to: gsap.TweenVars,
    range: Range,
    ease: Ease | 'none' = 'none',
    extra: ScrollTrigger.Vars = {},
  ): void {
    gsap.fromTo(targets, from, { ...to, ease, scrollTrigger: trigger(range, extra) });
  }

  const scrubbed = (range: Range) => gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: trigger(range) });

  const veil = (sheet: HTMLElement, range: Range) => {
    const layer = sheet.querySelector(':scope > .jr-veil');
    if (layer) drive(layer, { opacity: 0 }, { opacity: 0.42 }, range);
  };

  // A ring a dot sends out as it lands, at the end of its range.
  const ring = (target: Element, range: Range) =>
    scrubbed(range)
      .fromTo(target, { scale: 1 }, { scale: 4.2, duration: 0.1 }, 0.9)
      .fromTo(target, { opacity: 0 }, { opacity: 1, duration: 0.03 }, 0.9)
      .fromTo(target, { opacity: 1 }, { opacity: 0, duration: 0.07, immediateRender: false }, 0.93);

  const aboutIn = entering(el.about);
  const pathIn = entering(el.path);
  const workIn = entering(el.work);
  const liftIn = entering(el.lift);

  /* ---- the menu ------------------------------------------------------- */

  // Night glass over the cobalt sheet: on as its edge passes under the menu,
  // off as Selected work's does.
  drive(el.top, { '--jr-on': 0 }, { '--jr-on': 1 }, () => {
    const b = box(el.path);
    return [cover(b, 0, screen - 84), cover(b, 0, screen - 12)];
  });
  drive(el.top, { '--jr-off': 0 }, { '--jr-off': 1 }, () => {
    const b = box(el.work);
    return [cover(b, 0, screen - 84), cover(b, 0, screen - 12)];
  });

  // A squeeze as each new sheet's edge passes under it.
  [el.about, el.path, el.work, el.lift].forEach((sheet, i) => {
    const dial = `--jr-sq${i + 1}`;
    scrubbed(() => {
      const b = box(sheet);
      return [cover(b, 0, screen - 170), cover(b, 0, screen + 20)];
    })
      .fromTo(el.nav, { [dial]: 0 }, { [dial]: 1, duration: 0.45, ease: SWAY })
      .fromTo(el.nav, { [dial]: 1 }, { [dial]: 0, duration: 0.55, ease: SWAY, immediateRender: false });
  });

  /* ---- 1. Fly in ------------------------------------------------------ */

  // The photo holds for two screens and two beats, pushing in and darkening.
  const hold: Range = () => {
    const b = box(el.hero);
    return [contain(b, 0), contain(b, 1)];
  };
  drive(el.zoom, { scale: 1 }, { scale: 1.22 }, hold);
  drive(el.dim, { opacity: 0 }, { opacity: 0.3 }, hold);

  // The name grows and fades, as if flown through.
  const through = scrubbed(() => {
    const b = box(el.hero);
    return [contain(b, 0), contain(b, 0, 0.7 * screen)];
  })
    .fromTo(el.name, { scale: 1 }, { scale: 1.7, duration: 1 }, 0)
    .fromTo(el.name, { opacity: 1 }, { opacity: 0, duration: 0.75 }, 0);
  if (!touch) through.fromTo(el.name, { '--jr-haze': 0 }, { '--jr-haze': 14, duration: 1 }, 0);

  /* ---- 2. About ------------------------------------------------------- */

  drive(el.about, { '--jr-grow': 0 }, { '--jr-grow': 1 }, aboutIn, LAND);
  if (!touch) {
    // It starts a beat up, where it peeks, and waits there while the name flies past.
    drive(el.about, { '--jr-wait': 0 }, { '--jr-wait': 1 }, () => {
      const from = contain(box(el.hero), 0);
      return [from, from + beat];
    });
    drive(el.about, { '--jr-hold': 0 }, { '--jr-hold': 1 }, beatOf(el.about));
  }
  drive(el.about, { '--jr-under': 0 }, { '--jr-under': 1 }, pathIn);
  veil(el.about, pathIn);

  // The words light in reading order: About's, and Beyond's title.
  for (const block of all('.jr-about .jr-eyebrow, .jr-about .jr-title, .jr-about .jr-prose p, .jr-else .jr-eyebrow, .jr-else .jr-title')) {
    const words = block.querySelectorAll('.jr-ink');
    if (words.length === 0) continue;
    drive(words, { '--jr-lit': 0 }, { '--jr-lit': 1 }, () => {
      const b = box(block);
      return [cover(b, 0.04), cover(b, 0.46)];
    });
  }

  /* ---- 3. How I got here ---------------------------------------------- */

  const flip = (progress: number) => el.path.classList.toggle('jr-dry', progress < 0.755);
  drive(
    el.path,
    { '--jr-flood': 0 },
    { '--jr-flood': 1 },
    () => {
      const b = box(el.path);
      return [entry(b, 0.1), entry(b, 0.9)];
    },
    'none',
    { onUpdate: (self) => flip(self.progress), onRefresh: (self) => flip(self.progress) },
  );
  if (!touch) drive(el.path, { '--jr-hold': 0 }, { '--jr-hold': 1 }, beatOf(el.path));
  if (!narrow) {
    drive(el.path, { '--jr-under': 0 }, { '--jr-under': 1 }, workIn);
    veil(el.path, workIn);
  } else if (!touch) {
    // On a phone the map holds at the top; it waits the section's beat with it.
    drive(el.route, { '--jr-back': 0 }, { '--jr-back': 1 }, beatOf(el.path));
  }

  // The place being read is lit; the others fall back.
  for (const city of all('.jr-city')) {
    scrubbed(() => {
      const b = box(city);
      return [cover(b, 0), cover(b, 1)];
    })
      .fromTo(city, { opacity: 0.32 }, { opacity: 1, duration: 0.3 })
      .to(city, { opacity: 1, duration: 0.4 })
      .to(city, { opacity: 0.32, duration: 0.3 });
  }

  // The map unfolds from a tilt as the sheet comes up, and Johor rings.
  gsap.set(el.routeIn, { transformPerspective: 1400 });
  drive(el.routeIn, { rotationX: 62, scale: 0.8, opacity: 0 }, { rotationX: 0, scale: 1, opacity: 1 }, () => {
    const b = box(el.path);
    return [entry(b, 0.25), entry(b, 1)];
  }, LAND);
  const johor = one('.jr-pin--johor .jr-pin-ring');
  if (johor) {
    ring(johor, () => {
      const b = box(el.path);
      return [entry(b, 0.4), entry(b, 1)];
    });
  }

  // Each leg draws while its place rises from the foot of the screen to its
  // upper third: a light rides it, and the dot bursts in where it lands.
  for (const [id, n] of [['kl', 1], ['sg', 2]] as const) {
    const city = one(`.jr-city--${id}`);
    if (!city) continue;
    const range: Range = () => {
      const b = box(city);
      return [cover(b, 0.08), cover(b, 0.48)];
    };
    const leg = one<SVGPathElement>(`.jr-leg--${n}`);
    const light = one<SVGPathElement>(`.jr-trav--${n}`);
    const dot = one(`.jr-pin--${id} .jr-pin-dot`);
    const pinRing = one(`.jr-pin--${id} .jr-pin-ring`);
    const label = one(`.jr-pin--${id} .jr-pin-name`);
    if (leg) drive(leg, { strokeDashoffset: 1 }, { strokeDashoffset: 0 }, range);
    if (light) {
      scrubbed(range)
        .fromTo(light, { strokeDashoffset: 0 }, { strokeDashoffset: -1, duration: 1 }, 0)
        .fromTo(light, { opacity: 0 }, { opacity: 1, duration: 0.05 }, 0)
        .fromTo(light, { opacity: 1 }, { opacity: 0, duration: 0.05, immediateRender: false }, 0.95);
    }
    if (dot) {
      scrubbed(range)
        .fromTo(dot, { scale: 0 }, { scale: 1.7, duration: 0.05 }, 0.91)
        .fromTo(dot, { scale: 1.7 }, { scale: 1, duration: 0.04, immediateRender: false }, 0.96);
    }
    if (pinRing) ring(pinRing, range);
    if (label) scrubbed(range).fromTo(label, { opacity: 0 }, { opacity: 1, duration: 0.08 }, 0.92);
  }

  /* ---- 4 and 5. Selected work ----------------------------------------- */

  if (!touch) drive(el.work, { '--jr-hold': 0 }, { '--jr-hold': 1 }, beatOf(el.work));
  drive(el.work, { '--jr-under': 0 }, { '--jr-under': 1 }, liftIn);
  veil(el.work, liftIn);

  // The shelf rises into place.
  gsap.set(el.shelf, { transformOrigin: '50% 0' });
  drive(el.shelf, { y: 120, scale: 0.94, opacity: 0 }, { y: 0, scale: 1, opacity: 1 }, () => {
    const b = box(el.shelf);
    return [entry(b, 0), cover(b, 0.42)];
  }, LAND);

  /* ---- 6. Beyond the day job ------------------------------------------ */

  drive(el.lift, { '--jr-zoom': 0 }, { '--jr-zoom': 1 }, () => {
    const b = box(el.lift);
    return [entry(b, 0), entry(b, 0.7)];
  }, LAND);
  if (!touch) drive(el.lift, { '--jr-hold': 0 }, { '--jr-hold': 1 }, beatOf(el.lift));

  // The rows are dealt in one after another, each icon spinning into shape.
  all('.jr-tiles > li').forEach((row, i) => {
    const range: Range = () => {
      const b = box(el.lift);
      return [entry(b, 0.3 + 0.1 * i), entry(b, 0.68 + 0.1 * i)];
    };
    gsap.set(row, { transformOrigin: '0 100%' });
    drive(row, { xPercent: 75, rotation: 8, opacity: 0 }, { xPercent: 0, rotation: 0, opacity: 1 }, range, LAND);
    const icon = row.querySelector('.jr-cookie');
    if (icon) drive(icon, { rotation: -270, scale: 0.2 }, { rotation: 0, scale: 1 }, range, LAND);
  });

  /* ---- 7. The footer -------------------------------------------------- */

  // The last sheet lifts off the footer once its beat is done. Each part rises
  // as the sheet's edge comes to it: rise() is how far up the footer the
  // part's foot sits. Undocked, journey.css keeps every part in place.
  const lifted = () => crossing(box(el.lift), 1) + beat;
  const rise = (part: HTMLElement) => el.foot.offsetHeight - (topWithin(part, el.foot) + part.offsetHeight);

  drive(el.glow, { opacity: 0.25 }, { opacity: 1 }, () => {
    const from = lifted();
    return [from, from + 440];
  });

  for (const part of all('.jr-foot .jr-row, .jr-foot .jr-cv, .jr-foot .jr-copyright, .jr-foot .jr-dock')) {
    drive(part, { opacity: 0, y: 36 }, { opacity: 1, y: 0 }, () => {
      const from = lifted() + rise(part);
      return [from - 30, from + 80];
    }, LAND);
  }

  // The dock's keys pop in from left to right; on a phone the brokers have a
  // row of their own and start again from the left.
  const socials = all('.jr-socials > li');
  const keys = [
    ...socials.map((key, i) => [key, i] as const),
    ...all('.jr-brokers > li').map((key, i) => [key, narrow ? i : socials.length + i] as const),
  ];
  for (const [key, k] of keys) {
    scrubbed(() => {
      const from = lifted() + rise(key) + k * 12;
      return [from, from + 90];
    })
      .fromTo(key, { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1.06, duration: 0.7, ease: LAND }, 0)
      .fromTo(key, { scale: 1.06 }, { scale: 1, duration: 0.3, ease: LAND, immediateRender: false }, 0.7)
      .fromTo(key, { y: 22 }, { y: 0, duration: 1, ease: LAND }, 0);
  }

  // Docked, the footer is always on screen as far as the browser knows, so a
  // Tab into it would not scroll it out from under the last sheet: the focused
  // key would be covered. Focus inside it takes the page to its end instead.
  const uncover = () => {
    if (page.classList.contains('jr-docked')) window.scrollTo(0, document.documentElement.scrollHeight);
  };
  el.foot.addEventListener('focusin', uncover);

  return () => {
    el.foot.removeEventListener('focusin', uncover);
    ScrollTrigger.removeEventListener('refreshInit', measure);
    page.classList.remove('jr-live', 'jr-touch', 'jr-docked');
    el.path.classList.remove('jr-dry');
    page.style.removeProperty('--jr-map-h');
  };
}
