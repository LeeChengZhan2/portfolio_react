/**
 * The footer card's one move, on every /preview page (motion.ts, inner.ts).
 *
 * The card waits faint, its keys and words as faint as About's words before
 * they ink. Once half of it is on the screen its hairline draws from the
 * left, and each part inks as the line reaches it: one quick sweep, done in
 * under a second (journey.css draws the line's length from --jr-run).
 *
 * It plays in time, not with the scroll: the card comes on only over the
 * last screen's last 200px, too short a stretch to scrub a move anyone sees.
 * It sets back only once the card has gone off the foot of the screen, so it
 * is never seen going backwards.
 *
 * Under reduced motion none of this runs and the card is shown whole.
 */

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { pageTop } from './scroll';

/** How faint a part waits: About's words wait at 12% ink. */
const UNLIT = 0.14;
/** The hairline's draw, in seconds. It starts fast and slows to its end. */
const RUN = 0.6;
/** How long a part takes to ink once the line reaches it. */
const INK = 0.3;

/** The time into the draw at which the line reaches `share` of its length
 *  (the inverse of power2.out). */
function reach(share: number): number {
  return RUN * (1 - Math.sqrt(1 - share));
}

export function arrive(page: HTMLElement): (() => void) | undefined {
  const card = page.querySelector<HTMLElement>('.jr-foot-in');
  if (!card) return undefined;
  const parts = Array.from(card.querySelectorAll<HTMLElement>('.jr-acts > li, .jr-socials > li, .jr-num, .jr-copyright > span'));

  let run: gsap.core.Timeline | null = null;
  let lit = false;

  function unlight(): void {
    run?.kill();
    run = null;
    lit = false;
    gsap.set(parts, { opacity: UNLIT });
    gsap.set(card, { '--jr-run': 0 });
  }

  function light(): void {
    if (lit) return;
    lit = true;
    run?.kill();

    // Where the hairline runs, read now: each width lays the card out anew.
    const box = card!.getBoundingClientRect();
    const style = getComputedStyle(card!);
    const from = box.left + parseFloat(style.paddingLeft);
    const length = box.width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);

    run = gsap
      .timeline({ onComplete: () => (run = null) })
      .fromTo(card, { '--jr-run': 0 }, { '--jr-run': 1, duration: RUN, ease: 'power2.out' }, 0);

    for (const part of parts) {
      const r = part.getBoundingClientRect();
      const share = gsap.utils.clamp(0, 1, (r.left + r.width / 2 - from) / length);
      run.to(part, { opacity: 1, duration: INK, ease: 'power1.out' }, reach(share));
    }
  }

  // Keyboard focus that reaches the card before the sweep does lights it
  // at once: a key must never be faint while it is the one in use.
  function finish(): void {
    if (run) run.progress(1);
    else if (!lit) {
      lit = true;
      gsap.set(parts, { opacity: 1 });
      gsap.set(card, { '--jr-run': 1 });
    }
  }

  unlight();
  card.addEventListener('focusin', finish);

  // Half the card on the screen. Never past the end of the page.
  ScrollTrigger.create({
    start: () => Math.min(pageTop(card) + card.offsetHeight / 2 - window.innerHeight, ScrollTrigger.maxScroll(window) - 1),
    end: 'max',
    onEnter: light,
  });
  ScrollTrigger.create({
    trigger: card,
    start: 'top bottom',
    onLeaveBack: unlight,
  });

  return () => {
    card.removeEventListener('focusin', finish);
    run?.kill();
    gsap.set(parts, { clearProps: 'opacity' });
    card.style.removeProperty('--jr-run');
  };
}
