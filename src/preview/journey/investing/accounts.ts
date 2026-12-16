/**
 * The two accounts on About › Investing (Accounts.astro): point at a card
 * and its account opens under the pair; scroll down to it, or click, and the
 * cards fold away over it.
 *
 * - Pointing. The card answers at once: it widens and its colour wipes off,
 *   both in CSS. Its account comes a moment later, when the pointer has
 *   settled on the card or stayed in it, so crossing a card on the way to
 *   something else opens nothing. The last card pointed at keeps its
 *   account, so the pointer can move down into it, and pointing never
 *   scrolls the page. Once the card stands still, the box under the pointer
 *   tells its holding, as every mark on this page's graphs does.
 * - A click, a tap or Enter folds both cards to their heads and brings the
 *   account up to be read. On the same card again it unfolds them, and
 *   closes the account unless a pointer on the card still holds it open.
 *   Touch, and a phone's width, where the cards stand one over the other and
 *   the way down from the first crosses the second, open by this alone.
 * - Scrolling down to the account does the same with no click: as it comes up
 *   the cards wait under the menu and roll up into their heads. Only their
 *   own look changes: nothing under them moves for it.
 * - Folded, either way, they stay folded on the way back up, and open again
 *   only as the page comes to its top (the author's call, 16 Dec 2026).
 * - That scroll is how a reader finds out that the cards fold. Nothing says so
 *   on a card pointed at: a "Click to collapse" beside the pointer was tried,
 *   and the author took it out (16 Dec 2026).
 * - A card that comes to rest under a still pointer, after a scroll or as the
 *   pair evens out, opens only while neither account is open, so reading down
 *   one never turns it into the other.
 * - Escape puts everything back, and the card under the pointer stays shut
 *   until the pointer has left it.
 *
 * Both accounts stay on the same graph, the same count and the same view of
 * the history, so one can be read against the other. Without this script
 * both are on the page in full, one after the other.
 */
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { hideReadout, showReadout } from '../../../scripts/investing-tips';
import { lenis } from '../../../scripts/smooth-scroll';

const EASE = 'cubic-bezier(.2,.8,.2,1)';
/** The pointer is looked at this often; gone less than this far since, it has settled; this long in a card will do without. */
const LOOK_MS = 80;
const SETTLED_PX = 8;
const STAYED_MS = 320;
/** Longer than any move here takes. */
const MOVED_MS = 620;
/** A page that has not moved for this long is at rest. */
const REST_MS = 160;
/** A click this soon after the cards changed is the second of two, or comes with the pointer's own choice, and never unfolds them. */
const SURE_MS = 500;
/** How low on the screen an account may start before the page moves to show it, and where it then starts; and folded cards that went off the top come back to here, clear of the menu. */
const LOW = 0.6;
const START = 0.42;
const BACK_PX = 96;
/** Over the last of their way up the cards' boxes go, and the colour under them is left. */
const LATE_PX = 56;
/** Cards this far on their way up when the page turns back go the rest of it and stay there. Short of it they had hardly begun, and the scroll lets them down. */
const ENOUGH = 1 / 3;
/** Back up by more than this, and the page has turned, not trembled. */
const TURN_PX = 4;
/** The page is at its top from here: a wheel's scroll takes its time over the last of the way. */
const TOP_PX = 8;

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const sideBySide = () => matchMedia('(min-width: 720.02px)').matches;

function start(root: HTMLElement): void {
  const pair = root.querySelector<HTMLElement>('[data-pair]');
  const box = root.querySelector<HTMLElement>('[data-details]');
  const stage = root.querySelector<HTMLElement>('[data-stage]');
  if (!pair || !box || !stage) return;
  const cards = [...pair.querySelectorAll<HTMLElement>('[data-card]')];
  const accounts = [...box.querySelectorAll<HTMLElement>('[data-account]')];
  /** What stands over the cards. */
  const over = [...document.querySelectorAll<HTMLElement>('.pg-head, [data-years]')];
  const cardOf = (target: EventTarget | null) => (target as Element | null)?.closest<HTMLElement>('[data-card]')?.dataset.card ?? '';
  const keyOf = (id: string) => cards.find((card) => card.dataset.card === id)?.querySelector('button');

  /** What the reader is using: what pressed last, or a mouse or pen moved over the cards since. */
  let hand = matchMedia('(hover: hover)').matches ? 'mouse' : 'touch';
  document.addEventListener('pointerdown', (event) => (hand = event.pointerType), true);

  /** The card under the pointer. */
  let pointed = '';
  /** The card with the keyboard's focus, which widens and wipes as under a pointer while neither is open. */
  let focused = '';
  /** The account shown. */
  let open = '';
  /** Both cards are down to their heads. */
  let folded = false;
  /** How far the scroll has rolled them up, and how far that can go. */
  let rolled = 0;
  let most = 0;
  /** How far their stage has gone past the place they wait at, and the furthest it has been since they began to roll. */
  let past = 0;
  let furthest = 0;
  /** Down to their heads, either way. */
  const shutDown = () => folded || (rolled > 0 && rolled >= most - 1);
  /** When an account last opened or closed, or the cards last folded or unfolded; and when they last did that. */
  let changed = 0;
  let turned = -MOVED_MS;
  /** The card Escape closed under the pointer. */
  let shut = '';

  const draw = () => {
    stage.removeAttribute(folded ? 'data-rolls' : 'data-keeps');
    const big = pointed || open || focused;
    const turns = root.hasAttribute('data-folded') !== folded;
    if (turns) changed = turned = performance.now();
    if (turns || pair.dataset.big !== big) hush(MOVED_MS);
    pair.dataset.big = big;
    root.toggleAttribute('data-folded', folded);
    for (const card of cards) {
      const id = card.dataset.card ?? '';
      card.classList.toggle('is-big', id === big);
      card.classList.toggle('is-small', big !== '' && id !== big);
      card.classList.toggle('is-open', id === open);
      keyOf(id)?.setAttribute('aria-expanded', String(id === open));
    }
  };

  /**
   * The page's height has changed, so the scroll triggers below are measured
   * again, once the move is over and the page is at rest: measured in the
   * middle of a scroll, they would end it there.
   */
  let settling = 0;
  const settle = () => {
    clearTimeout(settling);
    let last = -1;
    const look = () => {
      if (scrollY === last) {
        roll();
        ScrollTrigger.refresh();
        return;
      }
      last = scrollY;
      settling = window.setTimeout(look, 90);
    };
    settling = window.setTimeout(look, MOVED_MS);
  };

  /* ---- Scrolling past ------------------------------------------------------ */

  /** Whether the scroll has any say over the cards. */
  const scrolls = () => sideBySide() && !still();

  /**
   * Rolls the cards up by as much as their stage has gone past the place
   * they wait at. Whether they roll at all is settled only while the whole
   * of them is below it, and not while they fold or unfold, so that settling
   * it changes nothing to look at. An account that has only just opened is
   * no reason to wait: a quick reader is already on the way down to it. Nor
   * are cards all but unfolded again as they come to that place.
   *
   * Once well on their way they do not come back down with the page.
   */
  const roll = () => {
    const was = past;
    past = BACK_PX - stage.getBoundingClientRect().top;
    if (open && rolled > most * ENOUGH && past < furthest - (shutDown() ? 0 : TURN_PX) && scrollY > TOP_PX) return keep();
    // A card is its head, its picture and 6px; folded, its head and 8px.
    most = parseFloat(getComputedStyle(root).getPropertyValue('--art')) - 2;
    const may = open !== '' && !folded && scrolls();
    if (past <= 0) stage.toggleAttribute('data-rolls', may && performance.now() - turned > MOVED_MS);
    else if (was <= 0 && may && stage.offsetHeight > most + 60) stage.setAttribute('data-rolls', '');
    if (!sideBySide()) stage.removeAttribute('data-rolls');
    rolled = stage.hasAttribute('data-rolls') ? Math.min(most, Math.max(0, past)) : 0;
    furthest = rolled > 0 ? Math.max(furthest, past) : 0;
    stage.style.setProperty('--roll', rolled.toFixed(1));
    stage.style.setProperty('--late', Math.max(0, (rolled - most + LATE_PX) / LATE_PX).toFixed(3));
    root.toggleAttribute('data-rolled', rolled > 0 && shutDown());
  };

  /** Moves the page by `by` at once. A wheel's scroll under way goes on from there, as far as it had left to go. */
  const hop = (by: number) => {
    const left = lenis?.isScrolling === 'smooth' ? lenis.targetScroll - lenis.animatedScroll : 0;
    scrollTo({ top: scrollY + by, behavior: 'instant' });
    wasAt = scrollY;
    if (!left) ScrollTrigger.refresh();
    lenis?.resize();
    if (left) lenis?.scrollTo(scrollY + left, { programmatic: false, lerp: lenis.options.lerp });
  };

  /**
   * Folds cards the scroll has taken up, or out of sight, for good. Their
   * stage lets go of the room they took and the page moves up by as much, in
   * one frame: the account stays where it was on the screen, and what stands
   * over the cards is that much nearer. Cards still on their way up go the
   * rest of it as for a click, only down onto the account, the way the page
   * is going.
   */
  let keeping = 0;
  const keep = () => {
    const at = box.getBoundingClientRect().top;
    const down = shutDown();
    const before = changed;
    rolled = 0;
    folded = true;
    root.removeAttribute('data-rolled');
    stage.setAttribute('data-keeps', '');
    clearTimeout(keeping);
    keeping = window.setTimeout(() => stage.removeAttribute('data-keeps'), MOVED_MS);
    draw();
    // Down to their heads already, they look no different, and a click on one need not wait.
    if (down) changed = before;
    hop(box.getBoundingClientRect().top - at);
    for (const part of over) {
      if (part.getBoundingClientRect().bottom > 0) part.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'ease-out' });
    }
    settle();
  };

  const glide = (by: number) => scrollTo({ top: scrollY + by, behavior: still() ? 'auto' : 'smooth' });

  /** Brings the cards back down to the place they wait at, where the scroll took them past it. */
  const clear = () => {
    const by = stage.getBoundingClientRect().top - BACK_PX;
    if (by < 0) glide(Math.floor(by));
  };

  /** Shows an account, or none: its box eases from the height it has to the one it needs. */
  let moving: Animation | undefined;
  const show = (id: string) => {
    if (id === open) return;
    const was = open;
    open = id;
    changed = performance.now();
    const from = box.hidden ? 0 : box.offsetHeight;
    moving?.cancel();
    box.classList.remove('is-moving');
    if (id) {
      box.hidden = false;
      for (const account of accounts) {
        const on = account.dataset.account === id;
        account.hidden = !on;
        if (on && was && !still()) {
          const side = id === cards.at(-1)?.dataset.card ? 28 : -28;
          for (const part of account.querySelectorAll('[data-swaps]')) {
            part.animate([{ opacity: 0, translate: `${side}px 0` }, { opacity: 1, translate: '0 0' }], { duration: 380, easing: EASE });
          }
        }
      }
    }
    const to = id ? box.offsetHeight : 0;
    // The page has its new length now, though the box takes a moment to fill it. Lenis would not
    // look again until that was well over, and would stop a quick reader at the old end of the page.
    lenis?.dimensions.resize();
    const done = () => {
      box.classList.remove('is-moving');
      if (!open) box.hidden = true;
    };
    if (still() || from === to) done();
    else {
      box.classList.add('is-moving');
      moving = box.animate([{ height: `${from}px` }, { height: `${to}px` }], { duration: 520, easing: EASE });
      // Cut short by the next one, it leaves the rest to that.
      moving.finished.then(done, () => {});
    }
    settle();
  };

  /* ---- Pointing ---------------------------------------------------------- */

  const at = { x: 0, y: 0 };
  let watching = 0;

  /** Opens the card under the pointer once the pointer means it. */
  const watch = (id: string) => {
    const since = performance.now();
    let was = { ...at };
    const look = () => {
      if (Math.hypot(at.x - was.x, at.y - was.y) < SETTLED_PX || performance.now() - since >= STAYED_MS) {
        show(id);
        draw();
        return;
      }
      was = { ...at };
      watching = window.setTimeout(look, LOOK_MS);
    };
    watching = window.setTimeout(look, LOOK_MS);
  };

  const point = (id: string) => {
    if (id !== shut) shut = '';
    if (id === pointed || (id !== '' && id === shut)) return;
    pointed = id;
    clearTimeout(watching);
    if (id && id !== open && sideBySide()) watch(id);
    draw();
  };

  pair.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch') return;
    hand = event.pointerType;
    at.x = event.clientX;
    at.y = event.clientY;
    point(cardOf(event.target));
  });
  pair.addEventListener('pointerleave', (event) => {
    if (event.pointerType !== 'touch') point('');
  });

  const cameToRest = () => {
    if (open && !folded && scrolls() && hand !== 'touch') {
      // Gone past, so far up that folding them for good does not show: not the cards, nor the years over them.
      const { top, bottom } = pair.getBoundingClientRect();
      const gap = stage.getBoundingClientRect().top - (over.at(-1)?.getBoundingClientRect().bottom ?? 0);
      if (shutDown() ? top <= gap : bottom <= 0) keep();
    }
    if (open || folded || hand === 'touch') return;
    const under = pair.querySelector<HTMLElement>('[data-card]:hover')?.dataset.card;
    if (under && under !== shut) point(under);
  };
  let resting = 0;
  let wasAt = scrollY;
  addEventListener(
    'scroll',
    () => {
      // Measuring the page again (settle) tells of a scroll that went nowhere.
      if (scrollY === wasAt) return;
      const from = wasAt;
      wasAt = scrollY;
      hush(REST_MS);
      roll();
      if (folded && from > TOP_PX && scrollY <= TOP_PX && scrolls() && hand !== 'touch') {
        folded = false;
        draw();
        settle();
      }
      clearTimeout(resting);
      resting = window.setTimeout(cameToRest, REST_MS);
    },
    { passive: true },
  );
  addEventListener('resize', roll);
  // Lenis tells of a move in the frame it makes it, and the page's own event comes a frame
  // later: by that alone the cards would trail the wheel, and their heads would not hold still.
  lenis?.on('scroll', roll);
  // A key's scroll is the browser's own, and would be cut short by the page moving under it
  // (hop), so the cards are seen to before it starts.
  addEventListener('keydown', ({ key, shiftKey, target, defaultPrevented }) => {
    const up = key === 'PageUp' || key === 'Home' || key === 'ArrowUp' || (key === ' ' && shiftKey);
    if (!up || defaultPrevented || !open || rolled <= most * ENOUGH) return;
    // On a switch an arrow picks the one before, and the space bar presses what it is on.
    const own = key === ' ' ? 'input, button, summary, a' : key === 'ArrowUp' ? 'input' : '';
    if (!own || !(target as Element).matches(own)) keep();
  });
  pair.addEventListener('transitionend', (event) => {
    if (event.target === pair) cameToRest();
  });

  /* ---- Telling ----------------------------------------------------------- */

  /**
   * The box under the pointer tells its holding, share and return, in the
   * readout every graph here has (investing-tips.ts). Only while the cards
   * stand still with their boxes out: it is placed once, and a box that
   * moved would leave it behind.
   */
  let telling = 0;
  let stillFrom = 0;
  const tell = () => {
    const out = !folded && (rolled === 0 || rolled < most - LATE_PX);
    for (const card of cards) card.toggleAttribute('data-inv-tips', out);
    const under = out && hand !== 'touch' ? pair.querySelector<HTMLElement>('[data-tip]:hover') : null;
    if (under) showReadout(under);
  };
  const hush = (ms: number) => {
    if (pair.querySelector('.is-tipped')) hideReadout();
    for (const card of cards) card.removeAttribute('data-inv-tips');
    stillFrom = Math.max(stillFrom, performance.now() + ms);
    clearTimeout(telling);
    telling = window.setTimeout(tell, stillFrom - performance.now());
  };

  /* ---- Choosing ---------------------------------------------------------- */

  /** Moves the page, where it must, so the account can be read under the folded cards. */
  const bring = () => {
    const top = pair.getBoundingClientRect().top;
    const heads = Math.max(...cards.map((card) => (card.querySelector('h2')?.offsetHeight ?? 0) + 8));
    const under = top + (sideBySide() ? heads : cards.length * heads + 12);
    const by = top < BACK_PX ? top - BACK_PX : under > innerHeight * LOW ? under - innerHeight * START : 0;
    if (Math.abs(by) > 1) glide(by);
  };

  pair.addEventListener('click', (event) => {
    const id = cardOf(event.target);
    if (!id) return;
    clearTimeout(watching);
    // A click the keyboard makes counts no presses.
    const pressed = event.detail > 0;
    const again = shutDown() && id === open && (!pressed || performance.now() - changed > SURE_MS);
    if (rolled > 0 && !shutDown()) {
      // Part of the way up already, they go the rest of it as the scroll was taking them.
      glide(Math.ceil(most - rolled));
      show(id);
      draw();
      settle();
      return;
    }
    if (rolled > 0) keep();
    folded = !again;
    if (again) {
      const held = pressed && hand !== 'touch' && sideBySide();
      if (!held) show('');
      draw();
      clear();
    } else {
      show(id);
      draw();
      bring();
    }
    settle();
  });

  pair.addEventListener('focusin', (event) => {
    if (!(event.target as Element).matches(':focus-visible')) return;
    focused = cardOf(event.target);
    draw();
  });
  pair.addEventListener('focusout', () => {
    if (!focused) return;
    focused = '';
    draw();
  });

  // Ahead of the menu's own, so a list that is up still reads as up here.
  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape' || !(open || folded)) return;
      const focus = document.activeElement;
      const elsewhere = focus && focus !== document.body && !root.contains(focus);
      // A menu list or a readout that is up is what Escape is for first.
      if (elsewhere || document.querySelector('.jr-nav[data-up]') || box.querySelector('.inv-tip:not([hidden])')) return;
      if (box.contains(focus)) keyOf(open)?.focus();
      clearTimeout(watching);
      shut = pointed;
      pointed = '';
      const up = folded || rolled > 0;
      if (rolled > 0 && shutDown()) keep();
      folded = false;
      if (up) clear();
      show('');
      draw();
      settle();
    },
    true,
  );

  /* ---- The two kept alike ------------------------------------------------- */

  box.addEventListener('change', (event) => {
    const radio = event.target as HTMLInputElement;
    if (radio.type !== 'radio') return;
    // Names end in what they switch: "ac-etoro-view", "ac-moomoo-view".
    const what = radio.name.slice(radio.name.lastIndexOf('-'));
    for (const other of box.querySelectorAll<HTMLInputElement>(`input[name$="${what}"][value="${radio.value}"]`)) other.checked = true;
    settle();
  });
  box.addEventListener(
    'toggle',
    (event) => {
      const fold = event.target as HTMLDetailsElement;
      if (fold.matches('[data-history]')) {
        for (const other of box.querySelectorAll<HTMLDetailsElement>('[data-history]')) other.open = fold.open;
      }
      settle();
    },
    true,
  );

  box.hidden = true;
  for (const account of accounts) account.hidden = true;
  draw();

  // Where nothing hovers, the card at the middle of the screen wipes instead.
  if (matchMedia('(hover: none), (max-width: 720px)').matches) {
    const near = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) entry.target.classList.toggle('is-near', entry.isIntersecting);
      },
      { rootMargin: '-46% 0px -54% 0px' },
    );
    for (const card of cards) near.observe(card);
  }
}

const root = document.querySelector<HTMLElement>('[data-accounts]');
if (root) start(root);
