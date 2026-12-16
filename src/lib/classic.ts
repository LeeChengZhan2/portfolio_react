/**
 * Where a link on a /classic page goes.
 *
 * The classic pages are the site as it was before the redesign took its
 * addresses (17 Dec 2026). Their templates, and the content they render,
 * name root addresses, which are the redesign's pages now. A reader moving
 * through the classic site stays in it, so every page link moves under
 * /classic; anything else (a file, another site) goes on as it is.
 *
 * The other half of toPreview() (src/preview/journey/links.ts).
 */

/** Home, /about, /work, or a page under either, with an optional fragment. */
const PAGE = /^\/(?:(?:about|work)(?:\/[a-z0-9-]+)*)?(?:#[\w-]*)?$/;

export function toClassic(href: string): string {
  if (!PAGE.test(href)) return href;
  // Home and a fragment on it lose their slash: /classic, /classic#contact.
  return `/classic${href === '/' || href.startsWith('/#') ? href.slice(1) : href}`;
}
