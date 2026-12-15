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

/** Live pages whose words the preview puts on another page: Personal's are
    its Life page, /preview/about (about-pages.ts). */
const MOVED: Record<string, string> = { '/about/personal': '/about' };

export function toPreview(href: string): string {
  if (href === '/') return '/preview';
  const at = href.indexOf('#');
  const moved = MOVED[at < 0 ? href : href.slice(0, at)];
  if (moved) href = moved + (at < 0 ? '' : href.slice(at));
  return LIVE.test(href) ? `/preview${href}` : href;
}
