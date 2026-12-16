/**
 * Where a link on one of the redesign's pages goes.
 *
 * The redesign was built at /preview and has been the site at the root since
 * 17 Dec 2026; the pages before it are at /classic. The content's links name
 * root addresses, and the redesign has a page at every one but Personal,
 * whose words are its Life page, /about (about-pages.ts). Anything else (a
 * page, a file, another site) goes on as it is.
 */

/** Pages whose words the redesign puts on another page. */
const MOVED: Record<string, string> = { '/about/personal': '/about' };

export function toPreview(href: string): string {
  const at = href.indexOf('#');
  const moved = MOVED[at < 0 ? href : href.slice(0, at)];
  return moved ? moved + (at < 0 ? '' : href.slice(at)) : href;
}
