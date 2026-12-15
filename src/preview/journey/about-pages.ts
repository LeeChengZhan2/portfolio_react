/**
 * The Life pages of the /preview set, in order: Life, Travel, Photography,
 * Investing, the sections collection's pages.
 *
 * On /preview the menu's second key is Life, not About (the author's pick,
 * 15 Dec 2026): the site is for recruiters first, so the job (skills, career,
 * degree) is Skills and experience, under Work (skills.ts), and Life is what
 * the author likes. Personal is the Life page: its words, under the name Life, at
 * /preview/about, where the old About page stood. The live site keeps its
 * About and Personal; promoting the preview means deciding both.
 *
 * The menu's Life list, Home's Beyond the day job, the Life page's Read more
 * and each section's way on (previous, next) all read this one list.
 */
import { getSections } from '../../lib/content';
import { SECTION_LOOK, SYMBOL_FOR_ICON } from './data';
import { toPreview } from './links';

export interface AboutPage {
  id: string;
  /** The page's name, as its title and its key in the menu set it. */
  title: string;
  /** The name in the menu's list, lower case as in the collection; CSS capitalises it. */
  navLabel: string;
  summary: string;
  /** A shorter word for the menu's key on a phone, where the name would not fit. */
  short?: string;
  href: string;
  symbol: 'person' | 'globe' | 'camera' | 'chart';
  mark?: 'blue' | 'magenta' | 'green';
}

/** Personal's section, which the preview names Life and puts at /preview/about. */
export const LIFE = { id: 'personal', title: 'Life', navLabel: 'life', href: '/preview/about' } as const;

// On a phone the capsule has no room for Photography or Investing in the
// Life key (411px wide on a 390px screen): there it says Photo and Invest,
// the author's own words for the two. The full name stays the key's name.
const SHORT: Record<string, string> = { photography: 'Photo', investing: 'Invest' };

export async function getAboutPages(): Promise<AboutPage[]> {
  const sections = await getSections();
  return sections.map((section) => ({
    id: section.id,
    title: section.data.title,
    navLabel: section.data.navLabel,
    summary: section.data.summary,
    short: SHORT[section.id],
    href: toPreview(`/about/${section.id}`),
    ...(SECTION_LOOK[section.id] ?? { symbol: SYMBOL_FOR_ICON[section.data.icon] ?? 'person' }),
    ...(section.id === LIFE.id ? { title: LIFE.title, navLabel: LIFE.navLabel, href: LIFE.href } : {}),
  }));
}

/** The pages either side of one, for its way on. */
export async function aboutWays(id: string): Promise<{ dir: string; page: AboutPage; side: 'prev' | 'next' }[]> {
  const pages = await getAboutPages();
  const index = pages.findIndex((page) => page.id === id);
  if (index < 0) throw new Error(`about-pages: no Life page "${id}".`);
  return [
    pages[index - 1] && { dir: 'Previous', page: pages[index - 1]!, side: 'prev' as const },
    pages[index + 1] && { dir: 'Next', page: pages[index + 1]!, side: 'next' as const },
  ].filter((way) => Boolean(way)) as { dir: string; page: AboutPage; side: 'prev' | 'next' }[];
}
