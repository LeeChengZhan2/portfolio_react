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
 * Touch screens get no beats (the author's call) and no blur on the name or
 * on the words of a section as they fly past.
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
    rail: one('.jr-rail'),
    streak: one('.jr-rail-streak'),
    work: one('.jr-work'),
    shelf: one('.jr-shelf'),
    lift: one('.jr-else'),
    foot: one('.jr-foot'),
  };
  // Markup missing: stay static rather than half-animated.
  if (Object.values(found).some((el) => !el)) return undefined;
  const el = found as { [K in keyof typeof found]: HTMLElement };

  /* ---- measuring ------------------------------------------------------ */

  let screen = 0; // one screen, as journey.css works it out
  let beat = 0; // one beat: 0 on touch screens
  let read = 0.5; // How I got here's reading line, as a share of the screen

  function measure(): void {
    screen = el.screen.offsetHeight;
    beat = el.beat.offsetHeight;
    read = parseFloat(getComputedStyle(page).getPropertyValue('--jr-read')) || 0.5;
    // Beyond the day job is sized from the footer, to fill the rest of the
    // last screen, and then Selected work drifts by Beyond's height, so
    // journey.css is given both. In that order: Beyond's height follows the
    // footer's.
    page.style.setProperty('--jr-foot-h', `${el.foot.offsetHeight}px`);
    page.style.setProperty('--jr-lift-h', `${el.lift.offsetHeight}px`);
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

  // The end of the page. A move tied to the last screen ends by then, or it
  // would stop partway with nothing left to scroll.
  const last = () => ScrollTrigger.maxScroll(window);

  // Words light as they come up to the middle of the screen: a block starts
  // as its top rises past SEE of the way down and is lit by the time its top
  // reaches DONE, the middle. Started as it came on at the foot of the
  // screen, it was lit before anyone looked at it; started a little below
  // the middle, it was still lighting when scrolled to the middle.
  // lighting() takes the page height of the block's top and returns the
  // range, ending by `by` at the latest, the last moment the block can still
  // be seen; a block left less than a sixth of a screen to light in starts
  // sooner instead.
  const SEE = 0.85;
  const DONE = 0.5;
  const lighting = (top: number, by: number): [number, number] => {
    const to = Math.min(top - DONE * screen, by);
    return [Math.min(top - SEE * screen, to - screen / 6), to];
  };

  const veil = (sheet: HTMLElement, range: Range) => {
    const layer = sheet.querySelector(':scope > .jr-veil');
    if (layer) drive(layer, { '--jr-dim': 0 }, { '--jr-dim': 1 }, range);
  };

  // A section's words fly past the reader as the next sheet comes over
  // them, as the name does: they swell, blur and fade, so the eye goes to
  // the new section alone, not back to words already read. They swell from
  // at(), the point the eye was on as they started to go (an origin in px
  // from their own top left), and come back the same way when scrolled back.
  // journey.css blurs them only while they go (.jr-going); touch screens get
  // no blur, as for the name.
  const flyPast = (words: HTMLElement, range: Range, at: () => string) => {
    const aim = () => {
      gsap.set(words, { transformOrigin: at() });
    };
    aim();
    const going = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: trigger(range, { onRefresh: aim, toggleClass: { targets: words, className: 'jr-going' } }),
    });
    going
      .fromTo(words, { scale: 1 }, { scale: 1.3, duration: 1 }, 0)
      .fromTo(words, { opacity: 1 }, { opacity: 0, duration: 0.75 }, 0);
    if (!touch) going.fromTo(words, { '--jr-haze': 0 }, { '--jr-haze': 12, duration: 1 }, 0);
  };

  // The middle of the screen at scroll `from`, as a point on the words: a
  // sheet that has held its beat sits a beat lower than its layout says.
  const eye = (words: HTMLElement, from: number) =>
    `50% ${gsap.utils.clamp(0, words.offsetHeight, from + screen / 2 - beat - pageTop(words))}px`;

  const aboutIn = entering(el.about);
  const pathIn = entering(el.path);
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

  // A squeeze as each new sheet's edge passes under it. The last sheet's
  // edge only just reaches the menu as the page ends, so its squeeze ends
  // with the page.
  [el.about, el.path, el.work, el.lift].forEach((sheet, i) => {
    const dial = `--jr-sq${i + 1}`;
    scrubbed(() => {
      const to = Math.min(cover(box(sheet), 0, screen + 20), last());
      return [to - 190, to];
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

  // The words light in reading order as they come up to the middle. With a
  // hold, every block is lit as About settles, its words in the middle of
  // the screen (0.88 of its rise, where the landing ease has it 98% grown);
  // lighting on through the hold, they seemed slow.
  // Touch screens have no hold, and a phone's About is taller than the
  // screen: there a block is lit just before the cobalt edge reaches its
  // foot. The edge rises a pixel for each pixel scrolled and About drifts
  // down 0.8 of one (journey.css), so the gap between them closes at 0.8.
  // The lower a block, the sooner it is covered, and no block finishes after
  // one below it: on a phone the last paragraph, hurried by the cobalt, was
  // lit while the one above it was still lighting.
  const aboutBy = (block: HTMLElement) => {
    if (!touch) return entry(box(el.about), 0.88);
    const gap = pageTop(el.path) - (pageTop(block) + block.offsetHeight);
    return pageTop(el.path) - screen + gap / 0.8 - screen / 12;
  };
  const told = all('.jr-about .jr-eyebrow, .jr-about .jr-title, .jr-about .jr-prose p').filter((block) =>
    block.querySelector('.jr-ink'),
  );
  const lit = told.map(
    (block, i): Range =>
      () =>
        lighting(pageTop(block), Math.min(...told.slice(i).map(aboutBy))),
  );
  told.forEach((block, i) => {
    drive(block.querySelectorAll('.jr-ink'), { '--jr-lit': 0 }, { '--jr-lit': 1 }, lit[i]);
  });

  // About flies past as How I got here comes over it, for half a screen from
  // the moment the cobalt edge comes on; on a phone, where the last words
  // light as the edge comes, from once they are lit.
  const aboutWords = one('.jr-about > .jr-wrap');
  if (aboutWords) {
    const gone: Range = () => {
      const from = Math.max(pathIn()[0], ...lit.map((range) => range()[1]));
      return [from, from + screen / 2];
    };
    flyPast(aboutWords, gone, () => eye(aboutWords, gone()[0]));
  }

  /* ---- 3. How I got here ---------------------------------------------- */

  // The sheet takes its colour in the first stretch of its rise, eased, so
  // the words are white on cobalt by the time they are read. Spread over the
  // whole rise, as the mock had it, the title sat navy on a washed-out lilac
  // most of the way up. The words turn where the two have the same contrast
  // on the half-flooded blue, 76% of the way to cobalt.
  const flip = (progress: number) => el.path.classList.toggle('jr-dry', LAND(progress) < 0.755);
  drive(
    el.path,
    { '--jr-flood': 0 },
    { '--jr-flood': 1 },
    () => {
      const b = box(el.path);
      return [entry(b, 0.02), entry(b, 0.42)];
    },
    LAND,
    { onUpdate: (self) => flip(self.progress), onRefresh: (self) => flip(self.progress) },
  );
  // The light rides the line held on the reading line: it moves a pixel down
  // the line for each pixel scrolled, from the first station to today.
  // along(y) is the scroll at which a height y on the page is on the reading
  // line.
  const along = (y: number) => y - read * screen;
  const middle = (target: HTMLElement) => pageTop(target) + target.offsetHeight / 2;
  const trip: Range = () => {
    const top = pageTop(el.rail);
    return [along(top), along(top + el.rail.offsetHeight)];
  };

  // No beat once the trip is over: Selected work is already coming up by
  // then (journey.css leaves only --jr-tail of a screen under today), and
  // the sheet drifts under it and dims from there until Selected work's top
  // reaches the top of the screen. Drifting while the light still rode, the
  // light ran down the screen. On a phone Selected work follows it up instead.
  if (!narrow) {
    const under: Range = () => [trip()[1], pageTop(el.work)];
    drive(el.path, { '--jr-under': 0 }, { '--jr-under': 1 }, under);
    veil(el.path, under);
  }

  // The streak is signed by the scroll's direction and drains away once the
  // scroll stops, or once the light stops at either end of the line.
  const streak = gsap.quickTo(el.streak, '--jr-streak', { duration: 0.3, ease: 'power2.out' });
  const settle = gsap.delayedCall(0.12, () => streak(0)).pause();
  drive(
    el.rail,
    { '--jr-trip': 0 },
    { '--jr-trip': 1 },
    trip,
    'none',
    {
      onUpdate: (self) => {
        const moving = self.progress > 0 && self.progress < 1;
        streak(moving ? gsap.utils.clamp(-1, 1, self.getVelocity() / 2600) : 0);
        settle.restart(true);
      },
    },
  );

  // A station rings as the light comes to it: the dot bursts in and sends out
  // a ring, and the place's name lights. Moving the light up past it plays
  // the same backwards. The ring is held as `ripple`: Tailwind scans this
  // file, and a null check on a variable named for the ring utility put an
  // important ring utility into the stylesheet every page shares.
  for (const city of all('.jr-city')) {
    const mark = city.querySelector<HTMLElement>('.jr-mark');
    const dot = city.querySelector('.jr-mark-dot');
    const ripple = city.querySelector('.jr-mark-ring');
    const name = city.querySelector('.jr-city-name');
    if (!mark || !dot || !ripple || !name) continue;
    scrubbed(() => {
      const at = along(pageTop(mark));
      return [at - 8, at + 130];
    })
      .fromTo(dot, { scale: 0 }, { scale: 1.7, duration: 0.35, ease: 'power2.out' }, 0)
      .fromTo(dot, { scale: 1.7 }, { scale: 1, duration: 0.4, ease: 'power2.inOut', immediateRender: false }, 0.35)
      .fromTo(ripple, { scale: 1 }, { scale: 4.2, duration: 1, ease: 'power1.out' }, 0)
      .fromTo(ripple, { opacity: 0 }, { opacity: 1, duration: 0.12 }, 0)
      .fromTo(ripple, { opacity: 1 }, { opacity: 0, duration: 0.88, immediateRender: false }, 0.12)
      .fromTo(name, { opacity: 0.4 }, { opacity: 1, duration: 0.5 }, 0);
  }

  // A stop lights as the light comes up to its tick, and the tick fills as
  // the light passes it (journey.css turns one progress into both). A
  // place's first stop lights with its station.
  for (const stop of all('.jr-stop')) {
    const tick = stop.querySelector<HTMLElement>('.jr-tick');
    if (!tick) continue;
    drive(stop, { '--jr-pass': 0 }, { '--jr-pass': 1 }, () => {
      const at = along(middle(tick));
      return [at - 72, at + 16];
    });
  }

  // Once the trip is over, the line flies past from today, where the light
  // stopped, as Selected work comes up: over the first 60% of the way to
  // Selected work's top reaching the top of the screen.
  const journey = one('.jr-journey');
  if (journey) {
    const gone: Range = () => {
      const from = trip()[1];
      return [from, from + 0.6 * (pageTop(el.work) - from)];
    };
    flyPast(journey, gone, () => `${el.rail.offsetLeft}px ${pageTop(el.rail) + el.rail.offsetHeight - pageTop(journey)}px`);
  }

  /* ---- 4 and 5. Selected work ----------------------------------------- */

  if (!touch) drive(el.work, { '--jr-hold': 0 }, { '--jr-hold': 1 }, beatOf(el.work));
  drive(el.work, { '--jr-under': 0 }, { '--jr-under': 1 }, liftIn);
  veil(el.work, liftIn);

  // The shelf rises into place as it comes up towards the middle, and lands
  // as the sheet comes to rest, over as long as it always took. Started as
  // its top came on at the foot of the screen, it was in place before anyone
  // looked. It starts lower than the words do: until then the sheet's foot
  // is bare.
  gsap.set(el.shelf, { transformOrigin: '50% 0' });
  drive(el.shelf, { y: 120, scale: 0.94, opacity: 0 }, { y: 0, scale: 1, opacity: 1 }, () => {
    const from = pageTop(el.shelf) - (read + 0.26) * screen;
    return [from, from + 0.42 * (screen + el.shelf.offsetHeight)];
  }, LAND);

  // Selected work flies past as Beyond comes over it, over the first half of
  // Beyond's rise.
  const workWords = one('.jr-work-in');
  if (workWords) {
    const gone: Range = () => {
      const [from, to] = liftIn();
      return [from, from + (to - from) / 2];
    };
    flyPast(workWords, gone, () => eye(workWords, gone()[0]));
  }

  /* ---- 6. Beyond the day job ------------------------------------------ */

  // It zooms in from a card as it comes up, and has no beat of its own: it
  // goes straight on up to the end of the page, to share the last screen
  // with the footer.
  drive(el.lift, { '--jr-zoom': 0 }, { '--jr-zoom': 1 }, () => {
    const b = box(el.lift);
    return [entry(b, 0), entry(b, 0.7)];
  }, LAND);

  // Its top corners square off over the last 40px before its top edge
  // reaches the top of the screen, where the page ends.
  drive(el.lift, { '--jr-flat': 0 }, { '--jr-flat': 1 }, () => {
    const to = Math.min(cover(box(el.lift), 0, screen), last());
    return [to - 40, to];
  });

  // The title lights as About's words do, by the end of the page at the
  // latest.
  for (const block of all('.jr-else .jr-eyebrow, .jr-else .jr-title')) {
    const words = block.querySelectorAll('.jr-ink');
    if (words.length === 0) continue;
    drive(words, { '--jr-lit': 0 }, { '--jr-lit': 1 }, () => lighting(pageTop(block), last()));
  }

  // Each row lights as it comes up to the middle, as the title does: its
  // icon turns into shape, then its words fill with ink in reading order and
  // its arrow comes up. Nothing moves the rows themselves: dealt in from the
  // side, as the mock had them, they ran out past the panel and off the
  // screen.
  for (const row of all('.jr-tiles > li')) {
    const icon = row.querySelector('.jr-cookie');
    const words = row.querySelectorAll('.jr-ink');
    const arrow = row.querySelector('.jr-tile-chev');
    const lights = scrubbed(() => lighting(pageTop(row), last()));
    if (icon) lights.fromTo(icon, { opacity: 0, scale: 0.4, rotation: -120 }, { opacity: 1, scale: 1, rotation: 0, duration: 0.55, ease: LAND }, 0);
    if (words.length > 0) lights.fromTo(words, { '--jr-lit': 0 }, { '--jr-lit': 1, duration: 0.7, stagger: 0.15 }, 0.15);
    if (arrow) lights.fromTo(arrow, { opacity: 0 }, { opacity: 1, duration: 0.3 }, 0.7);
  }

  /* ---- 7. The footer -------------------------------------------------- */

  // The footer's card comes up with the page, under Beyond's foot. Its lines
  // rise into place inside it as each comes on at the foot of the screen,
  // and the keys pop up one after another along theirs. Every range ends by
  // the end of the page, so the last line, which comes on only at the very
  // end, starts a little before it is seen. Nothing fades: the card is there
  // whole, and only its parts move.
  const rising = (part: HTMLElement): Range => () => {
    const from = pageTop(part) - screen;
    const to = Math.min(from + 90, last());
    return [Math.min(from, to - 70), to];
  };

  for (const part of all('.jr-foot .jr-row, .jr-foot .jr-cv, .jr-foot .jr-copyright')) {
    drive(part, { y: 24 }, { y: 0 }, rising(part), LAND);
  }

  // The keys pop from left to right, past full size and back; on a phone the
  // brokers have a line of their own and start again from the left.
  const pop = (keys: HTMLElement[], range: Range) => {
    const tl = scrubbed(range);
    keys.forEach((key, k) => {
      const at = k * 0.09;
      tl.fromTo(key, { scale: 0.4 }, { scale: 1.06, duration: 0.7, ease: LAND }, at)
        .fromTo(key, { scale: 1.06 }, { scale: 1, duration: 0.3, ease: LAND, immediateRender: false }, at + 0.7)
        .fromTo(key, { y: 22 }, { y: 0, duration: 1, ease: LAND }, at);
    });
  };

  const socials = one('.jr-socials');
  const brokers = one('.jr-brokers');
  if (socials && brokers) {
    if (narrow) {
      pop(all('.jr-socials > li'), rising(socials));
      pop(all('.jr-brokers > li'), rising(brokers));
    } else {
      pop(all('.jr-socials > li, .jr-brokers > li'), rising(socials));
    }
  }

  return () => {
    ScrollTrigger.removeEventListener('refreshInit', measure);
    page.style.removeProperty('--jr-foot-h');
    page.style.removeProperty('--jr-lift-h');
    page.classList.remove('jr-live', 'jr-touch');
    el.path.classList.remove('jr-dry');
  };
}
