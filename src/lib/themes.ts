/**
 * The light themes offered by the picker in the header.
 *
 * This file holds NO colour values, on purpose. Every palette lives in exactly
 * one place — the `.theme-*` blocks in src/styles/global.css — and both the
 * page and the picker's swatches read it from there through the same utilities.
 * A second copy of the hexes here would be a second source of truth, and the
 * swatch that lies about its theme is worse than no swatch.
 *
 * Adding a theme means two edits and only two: a `.theme-<id>` block in
 * global.css, and an entry below whose `id` matches it.
 *
 * Dark is deliberately NOT in this list. It is a separate axis with its own
 * control (the moon in the header): a light choice is remembered underneath
 * dark and comes back when dark is switched off, which is only possible while
 * the two are stored separately.
 */

export interface LightTheme {
  /** Matches the `.theme-<id>` class in global.css. `soft-gray` is the
   *  default (the author's choice, 9 Dec 2026): on <html> it is the absence of
   *  a class, because the base `@theme static` values ARE Soft gray. Its
   *  `.theme-soft-gray` block is only for a subtree. */
  id: string;
  /** Shown under the swatch. Keep it to one word where possible: the menu is a
   *  horizontal row, and a two-line label sets the height of every item. */
  name: string;
  /** The one-line reason this theme exists, used as the item's title/aria text. */
  hint: string;
}

export const DEFAULT_THEME_ID = 'soft-gray';

/**
 * Two neutrals: white, then gray. Six tinted themes (Clay, Paper, Sepia, Sage,
 * Mist, Lavender) were removed on 3 Dec 2026 at the author's call.
 *
 * The row is ordered by colour, and if a theme is ever added it goes in at its
 * place rather than at the end: neutrals first, then a warm-to-cool sweep,
 * sorted on the measured OKLCH hue of each theme's PAGE tint, not its accent,
 * because the page is almost all of what a swatch shows.
 *
 *   classic   C 0.000  (no hue at all)
 *   soft-gray C 0.003  (neutral)
 */
export const LIGHT_THEMES: LightTheme[] = [
  { id: 'classic', name: 'Classic', hint: 'The original white theme' },
  { id: 'soft-gray', name: 'Soft gray', hint: 'Neutral gray page, near-white cards' },
];

export const THEME_IDS = LIGHT_THEMES.map((theme) => theme.id);

/**
 * The class that puts one theme's palette on an ELEMENT, `theme-classic`:
 * the picker's swatches and the /theme-preview panels. The default gets one
 * too. It used to get none, so its swatch and panel inherited whatever the page
 * was on and showed another palette, or dark, under the default's name.
 *
 * Not for <html>. There the default is the absence of a class, and theme.ts and
 * the head script in BaseLayout.astro build that class themselves.
 */
export function themeClass(id: string): string {
  return `theme-${id}`;
}
