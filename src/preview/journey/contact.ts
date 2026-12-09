/**
 * The /preview menu's Contact key (the author's ask, 9 Dec). A click glides
 * the page down to the contact card instead of jumping there. And while the
 * card is on screen, however you got there, the menu's solid key is
 * Contact's: it slides along from the page's own key, and back again when
 * you scroll away (journey.css, "At the contact card").
 *
 * From the click until the glide ends the key is Contact's already, so it
 * answers the click at once rather than when the card arrives. A wheel or a
 * touch that takes the scroll over ends that, and the card decides again.
 *
 * Under reduced motion there is no Lenis: Contact jumps, as a link to a place
 * on the page does, and the key moves without sliding. Without this script
 * the key stays on the page's own.
 */

import { lenis } from '../../scripts/smooth-scroll';
import { LAND } from './scroll';

const nav = document.querySelector<HTMLElement>('.jr-nav');
const key = nav?.querySelector<HTMLAnchorElement>('a[href="#jr-contact"]');
const target = document.getElementById('jr-contact');
const card = document.querySelector<HTMLElement>('.jr-foot-in');

/**
 * How long data-slide allows the key's slide, which takes 0.25s (journey.css).
 * Taking the attribute away cuts a slide short, so this leaves room for one
 * that starts a few frames late on a busy page.
 */
const SLIDE_MS = 600;

/** The glide grows with the distance, to at most this many seconds. */
const GLIDE_MAX_S = 1.3;

/** At least half the card is on screen. */
let seen = false;
/** A click on Contact is gliding the page down to the card. */
let heading = false;
/** The card's first reading is in. Until then the key is put in place, not slid. */
let ready = false;
let sliding = 0;

/** Gives the solid key to Contact, or back to the page's own key, if that has changed. */
function apply(): void {
  if (!nav) return;
  const here = seen || heading;
  if (here === nav.hasAttribute('data-contact')) return;
  if (ready) {
    nav.setAttribute('data-slide', '');
    window.clearTimeout(sliding);
    sliding = window.setTimeout(() => nav.removeAttribute('data-slide'), SLIDE_MS);
  }
  nav.toggleAttribute('data-contact', here);
}

if (nav && key && target && card) {
  new IntersectionObserver(
    (entries) => {
      for (const entry of entries) seen = entry.intersectionRatio >= 0.5;
      apply();
      ready = true;
    },
    { threshold: [0.4, 0.5, 0.6] },
  ).observe(card);

  key.addEventListener('click', (event) => {
    // A modified click keeps the link's own behaviour: a new tab, say.
    if (!lenis || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const to = Math.min(target.getBoundingClientRect().top + window.scrollY, lenis.limit);
    heading = true;
    apply();
    lenis.scrollTo(target, {
      duration: Math.min(GLIDE_MAX_S, 0.5 + Math.abs(to - window.scrollY) / 6000),
      easing: LAND,
      userData: { contact: true },
      onComplete: () => {
        heading = false;
        apply();
        // Where the link's own jump would leave it, so Tab goes on into the card.
        if (document.activeElement === key) target.focus({ preventScroll: true });
      },
    });
  });

  // A wheel takes the scroll over with a scroll of its own, which drops the
  // glide's userData; a touch stops the glide and scrolls natively.
  lenis?.on('scroll', (instance) => {
    if (heading && (instance.isScrolling === 'native' || !instance.userData.contact)) {
      heading = false;
      apply();
    }
  });
}
