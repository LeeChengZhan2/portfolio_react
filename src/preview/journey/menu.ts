/**
 * The /preview menu's two lists, About Me and Work: opened and closed by their
 * chevron keys, so a tap or a keyboard can reach them. A list that opens on
 * the pointer alone cannot be opened by touch, and tapping its key would
 * follow the link instead.
 *
 * Click-driven and delegated, with aria-expanded on the key; Escape returns
 * focus to it, and a click or focus anywhere else closes it.
 *
 * The pointer still opens a list on its own, as in the mock. This script
 * tracks that as data-hover, rather than leaving it to CSS's :hover, so that
 * moving from one key to the other is one change: the lists share one panel,
 * which stays up and eases to the new list's height while the highlight
 * slides along to the new key (journey.css, "Moving between the lists"). A
 * list the pointer leaves stays up for a moment, long enough to cross the
 * gap between the two keys; onto any other key it goes at once. Until this
 * script runs, :hover opens the lists, each on a panel of its own.
 *
 * A list closed while the pointer is over it gets data-shut, which keeps the
 * pointer from reopening it until the pointer leaves. Without it, Escape could
 * not dismiss a list the pointer had opened, and a second click on its key
 * could not close one.
 */

const nav = document.querySelector<HTMLElement>('.jr-nav');
const items = Array.from(document.querySelectorAll<HTMLElement>('[data-jr-menu]'));

/** How long a list stays up after the pointer leaves its key: enough to cross to the other key. */
const GRACE_MS = 120;

/** A panel closed less than this long ago is still fading, so a list opening now glides from it. */
const FADE_MS = 200;

const showing = (item: HTMLElement) =>
  item.hasAttribute('data-open') || (item.hasAttribute('data-hover') && !item.hasAttribute('data-shut'));

function setOpen(item: HTMLElement, open: boolean): void {
  item.toggleAttribute('data-open', open);
  item.toggleAttribute('data-shut', !open && item.hasAttribute('data-hover'));
  item.querySelector('[data-jr-menu-key]')?.setAttribute('aria-expanded', String(open));
}

function closeAll(except?: HTMLElement): void {
  for (const item of items) {
    if (item !== except && item.hasAttribute('data-open')) setOpen(item, false);
  }
}

/** Lets go of every list the pointer opened, but one. */
function unhoverAll(except?: HTMLElement): void {
  for (const item of items) {
    if (item !== except) item.removeAttribute('data-hover');
  }
}

let up: HTMLElement | null = null;
let downAt = -Infinity;

/** Sizes the shared panel to a list and puts the highlight on its key. */
function place(item: HTMLElement): void {
  if (!nav) return;
  const list = item.querySelector<HTMLElement>('.jr-drop-list');
  nav.style.setProperty('--jr-drop-h', `${list?.offsetHeight ?? 0}px`);
  nav.style.setProperty('--jr-key-x', `${item.offsetLeft}px`);
  nav.style.setProperty('--jr-key-y', `${item.offsetTop}px`);
  nav.style.setProperty('--jr-key-w', `${item.offsetWidth}px`);
  nav.style.setProperty('--jr-key-h', `${item.offsetHeight}px`);
}

/**
 * Brings the shared panel and the highlight into line with the list now
 * showing, after anything that may have changed it. From the other list, or
 * from a panel still fading out, they glide there (data-switch); from
 * nothing, they start in place and come up as one.
 */
function sync(): void {
  const next = items.find(showing) ?? null;
  if (next === up || !nav) return;
  const from = up;
  up = next;
  if (!next) downAt = performance.now();
  nav.toggleAttribute('data-switch', next !== null && (from !== null || performance.now() - downAt < FADE_MS));
  nav.toggleAttribute('data-up', next !== null);
  if (next) place(next);
}

if (items.length > 0) {
  nav?.setAttribute('data-glide', '');

  document.addEventListener('click', (event) => {
    const target = event.target as HTMLElement | null;
    const key = target?.closest<HTMLElement>('[data-jr-menu-key]');
    const item = key?.closest<HTMLElement>('[data-jr-menu]');
    if (item) {
      // The pointer has usually opened the list on its way to the key, so
      // the first click pins it open rather than closing it under the hand.
      const open = !item.hasAttribute('data-open');
      unhoverAll(item);
      closeAll(item);
      setOpen(item, open);
    } else if (!key) {
      // Anywhere else closes them, the list's own padding included.
      closeAll();
    }
    sync();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const open = items.find(showing);
    if (!open) return;
    const focusInside = open.contains(document.activeElement);
    setOpen(open, false);
    sync();
    // Back to the key, or focus is left on a link that has gone. A list the
    // pointer opened while focus was elsewhere leaves focus where it was.
    if (focusInside) open.querySelector<HTMLElement>('[data-jr-menu-key]')?.focus();
  });

  // Tabbing out of a list closes it.
  document.addEventListener('focusin', (event) => {
    const target = event.target as Node | null;
    for (const item of items) {
      if (item.hasAttribute('data-open') && !(target && item.contains(target))) setOpen(item, false);
    }
    sync();
  });

  for (const item of items) {
    let leaving = 0;

    // A pointer onto a key opens its list, and the other list goes at once,
    // whether the pointer or its key opened it, so two never show together.
    item.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'touch') return;
      window.clearTimeout(leaving);
      unhoverAll(item);
      closeAll(item);
      item.setAttribute('data-hover', '');
      sync();
    });

    item.addEventListener('pointerleave', (event) => {
      // A list closed under the pointer is already down: no grace for it.
      if (item.hasAttribute('data-shut') || event.pointerType === 'touch') {
        item.removeAttribute('data-shut');
        item.removeAttribute('data-hover');
        sync();
        return;
      }
      leaving = window.setTimeout(() => {
        item.removeAttribute('data-hover');
        sync();
      }, GRACE_MS);
    });
  }

  // Onto any other key, a list the pointer opened goes at once. The gap
  // between two keys is the nav itself, so crossing it does not count.
  nav?.addEventListener('pointerover', (event) => {
    if (event.pointerType === 'touch') return;
    const target = event.target as Element;
    if (target.closest('[data-jr-menu]') || !target.closest('.jr-navlink, .jr-navitem')) return;
    unhoverAll();
    sync();
  });

  // A new width moves the keys and can change a list's height.
  window.addEventListener('resize', () => {
    if (!up || !nav) return;
    nav.removeAttribute('data-switch');
    place(up);
  });
}
