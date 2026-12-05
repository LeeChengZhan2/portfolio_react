/**
 * The /preview menu's two lists, About Me and Work: opened and closed by their
 * chevron keys, so a tap or a keyboard can reach them. A list that opens on
 * the pointer alone cannot be opened by touch, and tapping its key would
 * follow the link instead.
 *
 * The pattern is the theme picker's (src/scripts/theme.ts): click-driven,
 * delegated, aria-expanded on the key, Escape returns focus to it, and a click
 * or focus anywhere else closes it. The pointer still opens a list on its
 * own, as in the mock; journey.css does that, for pointers that can hover.
 *
 * A list closed while the pointer is over it gets data-shut, which keeps the
 * pointer from reopening it until the pointer leaves. Without it, Escape could
 * not dismiss a list the pointer had opened, and a second click on its key
 * could not close one.
 */

const items = Array.from(document.querySelectorAll<HTMLElement>('[data-jr-menu]'));

const hovered = (item: HTMLElement) => item.matches(':hover');
const showing = (item: HTMLElement) =>
  item.hasAttribute('data-open') || (hovered(item) && !item.hasAttribute('data-shut'));

function setOpen(item: HTMLElement, open: boolean): void {
  item.toggleAttribute('data-open', open);
  item.toggleAttribute('data-shut', !open && hovered(item));
  item.querySelector('[data-jr-menu-key]')?.setAttribute('aria-expanded', String(open));
}

function closeAll(except?: HTMLElement): void {
  for (const item of items) {
    if (item !== except && item.hasAttribute('data-open')) setOpen(item, false);
  }
}

if (items.length > 0) {
  document.addEventListener('click', (event) => {
    const target = event.target as HTMLElement | null;
    const key = target?.closest<HTMLElement>('[data-jr-menu-key]');
    if (key) {
      const item = key.closest<HTMLElement>('[data-jr-menu]');
      if (item) {
        // The pointer has usually opened the list on its way to the key, so
        // the first click pins it open rather than closing it under the hand.
        const open = !item.hasAttribute('data-open');
        closeAll(item);
        setOpen(item, open);
      }
      return;
    }
    // Anywhere else closes them, the list's own padding included.
    closeAll();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const open = items.find(showing);
    if (!open) return;
    const focusInside = open.contains(document.activeElement);
    setOpen(open, false);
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
  });

  for (const item of items) {
    // A mouse moving onto the other key closes a list opened by its chevron,
    // so two lists never show at once.
    item.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'mouse') closeAll(item);
    });
    item.addEventListener('pointerleave', () => item.removeAttribute('data-shut'));
  }
}
