/**
 * Where a link on a /preview page goes.
 *
 * Every page of the site has a copy under /preview: Home, About and its
 * sections, Travel and its trips, Work and every work entry. A link to a live
 * page goes to its copy, so a reader moving through the preview stays in it.
 * Anything this does not know (a file, another site) goes on as it is.
 *
 * Promoting the preview means deleting this and Relink.astro: the live paths
 * are the right ones then.
 */

/** /about, /work, a page under either, or a trip under /about/travel, with an optional fragment. */
const LIVE = /^\/(?:about(?:\/travel)?|work)(?:\/[a-z0-9-]+)?(?:#[\w-]*)?$/;

export function toPreview(href: string): string {
  if (href === '/') return '/preview';
  return LIVE.test(href) ? `/preview${href}` : href;
}
