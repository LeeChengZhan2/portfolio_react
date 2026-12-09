/**
 * The motion of the /preview pages after Home: Work and About. They are pages
 * to read, so they take Home's moves (motion.ts) for the parts they share and
 * nothing that holds the scroll or waits on a beat:
 *
 * - Each sheet scrolls up over the one before at the scroll's own pace, and
 *   the one before dims a breath under it. Home's sheets also drift, moving
 *   at a fifth of the pace as the next covers them; Home holds each section a
 *   beat first, at a screen tall. These sheets are shorter and never hold:
 *   drifting, they covered their own last lines before those came up to be
 *   read, and a sheet under a screen tall sank clear of the next one's edge,
 *   leaving bare ground under the menu's night glass.
 * - The menu squeezes as each sheet's edge passes under it, and turns to
 *   night glass over the cobalt sheet.
 * - A section's name lights as it comes up to the middle of the screen, as
 *   Beyond the day job's title does on Home, and About's Read more rows light
 *   as Beyond's rows do. Nothing on the first screen lights: it would be
 *   caught half lit as the page loads.
 * - About's Career journey has Home's line: a light rides it down to today,
 *   held on the reading line, and each station bursts as the light reaches it.
 * - The footer's lines rise and its keys pop up, as on Home.
 *
 * The ranges are Home's, read from layout the same way (scroll.ts). Under
 * reduced motion none of this runs, and the page is the static one.
 */

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { LAND, SWAY, pageTop, type Box, type Ease, type Range } from './scroll';

gsap.registerPlugin(ScrollTrigger);

const root = document.querySelector<HTMLElement>('.jr');
if (root) start(root);

function start(page: HTMLElement): void {
  const mm = gsap.matchMedia();
  mm.add(
    {
      motion: '(prefers-reduced-motion: no-preference)',
      narrow: '(max-width: 720px)',
    },
    (context) => {
      const { motion, narrow } = context.conditions as Record<'motion' | 'narrow', boolean>;
      if (!motion) return;
      return live(page, narrow);
    },
  );

  // Inter arrives after first paint and reflows every heading.
  void document.fonts?.ready.then(() => ScrollTrigger.refresh());
}

function live(page: HTMLElement, narrow: boolean): (() => void) | undefined {
  const one = <T extends Element = HTMLElement>(selector: string) => page.querySelector<T>(selector);
  const all = <T extends Element = HTMLElement>(selector: string) => Array.from(page.querySelectorAll<T>(selector));

  const probe = one('.jr-probe-screen');
  const top = one('.jr-top');
  const nav = one('.jr-nav');
  // Markup missing: stay static rather than half-animated.
  if (!probe || !top || !nav) return undefined;

  // The sheets, in page order: each lies over the one before.
  const sheets = all('.pg-sec');

  /* ---- measuring ------------------------------------------------------ */

  let screen = 0; // one screen, as journey.css works it out
  let read = 0.5; // the journey's reading line, as a share of the screen

  function measure(): void {
    if (!probe) return;
    screen = probe.offsetHeight;
    read = parseFloat(getComputedStyle(page).getPropertyValue('--jr-read')) || 0.5;
  }

  page.classList.add('jr-live');
  measure();
  ScrollTrigger.addEventListener('refreshInit', measure);

  const box = (target: HTMLElement): Box => ({ top: pageTop(target), height: target.offsetHeight });

  // Home's view-timeline ranges as scroll positions (motion.ts says more).
  const cover = (b: Box, f: number, px = 0) => b.top - screen + f * (screen + b.height) + px;
  const entry = (b: Box, f: number) => {
    const from = b.top - screen;
    const to = b.height >= screen ? b.top : b.top + b.height - screen;
    return from + f * (to - from);
  };
  // A sheet's rise, from its edge at the foot of the screen to its top at the
  // top, or its foot at the foot if it is shorter. Never from before the page
  // has scrolled: a sheet already rising on the first screen would be caught
  // partway as the page loads.
  const entering = (sheet: HTMLElement): Range => () => {
    const b = box(sheet);
    return [Math.max(0, entry(b, 0)), entry(b, 1)];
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

  // The end of the page: a move tied to the last screen ends by then.
  const last = () => ScrollTrigger.maxScroll(window);

  // Words light as they come up to the middle of the screen, as on Home: a
  // block starts as its top rises past SEE of the way down and is lit by the
  // time its top reaches DONE, ending by `by` at the latest.
  const SEE = 0.85;
  const DONE = 0.5;
  const lighting = (at: number, by: number): [number, number] => {
    const to = Math.min(at - DONE * screen, by);
    return [Math.min(at - SEE * screen, to - screen / 6), to];
  };

  // On the first screen as the page loads: its move would already be partway.
  const firstScreen = screen;
  const seenAtLoad = (target: HTMLElement) => pageTop(target) < firstScreen;

  /* ---- the menu ------------------------------------------------------- */

  // Night glass over the cobalt sheet: on as its edge passes under the menu,
  // off as the next sheet's does.
  const passing = (sheet: HTMLElement): Range => () => {
    const b = box(sheet);
    return [cover(b, 0, screen - 84), cover(b, 0, screen - 12)];
  };
  const cobalt = one('.pg-journey');
  if (cobalt) {
    drive(top, { '--jr-on': 0 }, { '--jr-on': 1 }, passing(cobalt));
    const after = sheets[sheets.indexOf(cobalt) + 1];
    if (after) drive(top, { '--jr-off': 0 }, { '--jr-off': 1 }, passing(after));
  }

  // A squeeze as each sheet's edge passes under it; journey.css has four.
  sheets.slice(0, 4).forEach((sheet, i) => {
    const dial = `--jr-sq${i + 1}`;
    scrubbed(() => {
      const to = Math.min(cover(box(sheet), 0, screen + 20), last());
      return [to - 190, to];
    })
      .fromTo(nav, { [dial]: 0 }, { [dial]: 1, duration: 0.45, ease: SWAY })
      .fromTo(nav, { [dial]: 1 }, { [dial]: 0, duration: 0.55, ease: SWAY, immediateRender: false });
  });

  /* ---- the sheets ----------------------------------------------------- */

  // Each sheet dims a breath as the next rises over it (pages.css sets how far).
  sheets.forEach((sheet, i) => {
    const next = sheets[i + 1];
    const veil = sheet.querySelector(':scope > .jr-veil');
    if (next && veil) drive(veil, { '--jr-dim': 0 }, { '--jr-dim': 1 }, entering(next));
  });

  /* ---- the words ------------------------------------------------------ */

  for (const name of all('.pg-sec .pg-h2')) {
    const words = name.querySelectorAll('.jr-ink');
    if (words.length === 0 || seenAtLoad(name)) continue;
    drive(words, { '--jr-lit': 0 }, { '--jr-lit': 1 }, () => lighting(pageTop(name), last()));
  }

  // Read more's rows, as Beyond's on Home: the icon turns into shape, the
  // words fill with ink in reading order, and the arrow comes up.
  for (const row of all('.pg-sec .jr-tiles > li')) {
    if (seenAtLoad(row)) continue;
    const icon = row.querySelector('.jr-cookie');
    const words = row.querySelectorAll('.jr-ink');
    const arrow = row.querySelector('.jr-tile-chev');
    const lights = scrubbed(() => lighting(pageTop(row), last()));
    if (icon) lights.fromTo(icon, { opacity: 0, scale: 0.4, rotation: -120 }, { opacity: 1, scale: 1, rotation: 0, duration: 0.55, ease: LAND }, 0);
    if (words.length > 0) lights.fromTo(words, { '--jr-lit': 0 }, { '--jr-lit': 1, duration: 0.7, stagger: 0.15 }, 0.15);
    if (arrow) lights.fromTo(arrow, { opacity: 0 }, { opacity: 1, duration: 0.3 }, 0.7);
  }

  /* ---- Career journey ------------------------------------------------- */

  // The light rides the line held on the reading line: a pixel down the line
  // for each pixel scrolled, from the first station to today. along(y) is
  // the scroll at which a height y on the page is on the reading line.
  const rail = one('.pg-line .jr-rail');
  const streakLayer = one('.pg-line .jr-rail-streak');
  if (rail && streakLayer) {
    const along = (y: number) => y - read * screen;
    const trip: Range = () => {
      const at = pageTop(rail);
      return [along(at), along(at + rail.offsetHeight)];
    };

    // The streak is signed by the scroll's direction and drains away once
    // the scroll stops, or once the light stops at either end.
    const streak = gsap.quickTo(streakLayer, '--jr-streak', { duration: 0.3, ease: 'power2.out' });
    const settle = gsap.delayedCall(0.12, () => streak(0)).pause();
    drive(rail, { '--jr-trip': 0 }, { '--jr-trip': 1 }, trip, 'none', {
      onUpdate: (self) => {
        const moving = self.progress > 0 && self.progress < 1;
        streak(moving ? gsap.utils.clamp(-1, 1, self.getVelocity() / 2600) : 0);
        settle.restart(true);
      },
    });

    // A station bursts as the light comes to it, and sends out a ripple, as
    // Home's do; moving the light back up past it plays the same backwards.
    for (const mark of all('.pg-line .jr-mark')) {
      const dot = mark.querySelector('.jr-mark-dot');
      const ripple = mark.querySelector('.jr-mark-ring');
      if (!dot || !ripple) continue;
      scrubbed(() => {
        const at = along(pageTop(mark));
        return [at - 8, at + 130];
      })
        .fromTo(dot, { scale: 0 }, { scale: 1.7, duration: 0.35, ease: 'power2.out' }, 0)
        .fromTo(dot, { scale: 1.7 }, { scale: 1, duration: 0.4, ease: 'power2.inOut', immediateRender: false }, 0.35)
        .fromTo(ripple, { scale: 1 }, { scale: 4.2, duration: 1, ease: 'power1.out' }, 0)
        .fromTo(ripple, { opacity: 0 }, { opacity: 1, duration: 0.12 }, 0)
        .fromTo(ripple, { opacity: 1 }, { opacity: 0, duration: 0.88, immediateRender: false }, 0.12);
    }
  }

  /* ---- the footer ----------------------------------------------------- */

  // As on Home: each line rises into place inside the card as it comes on at
  // the foot of the screen, and the keys pop up one after another; every
  // range ends by the end of the page.
  const rising = (part: HTMLElement): Range => () => {
    const from = pageTop(part) - screen;
    const to = Math.min(from + 90, last());
    return [Math.min(from, to - 70), to];
  };

  for (const part of all('.jr-foot .jr-row, .jr-foot .jr-cv, .jr-foot .jr-copyright')) {
    drive(part, { y: 24 }, { y: 0 }, rising(part), LAND);
  }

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
    page.classList.remove('jr-live');
  };
}
