/**
 * Content for the /preview home page that has no collection of its own.
 *
 * The contact details repeat the constants at the top of
 * src/components/astro/Footer.astro, which cannot be imported from a component.
 * Change both, or promote this page and delete one.
 */

export interface Stop {
  when: string;
  what: string;
  org?: string;
  detail?: string;
}

export interface Place {
  id: 'johor' | 'kl' | 'sg';
  name: string;
  stops: Stop[];
}

/** How I got here, in the order it happened: Johor, Kuala Lumpur, Singapore. */
export const PLACES: Place[] = [
  {
    id: 'johor',
    name: 'Johor',
    stops: [
      { when: '2000–2018', what: 'Where I grew up' },
      {
        when: '2013–2020',
        what: '24 Festival drummer',
        org: 'JB Drum',
        detail: '70-plus performances across Malaysia, Singapore and China',
      },
    ],
  },
  {
    id: 'kl',
    name: 'Kuala Lumpur',
    stops: [
      {
        when: '2022',
        what: 'Graduated in Mathematics with Computing',
        org: 'TARUMT',
        detail: 'Final year project: baseball as a two-player zero-sum game',
      },
      {
        when: '2022–2023',
        what: 'Software Developer',
        org: 'AceAtt Sdn. Bhd',
        detail: 'Java for bank clients, client-facing from the start',
      },
    ],
  },
  {
    id: 'sg',
    name: 'Singapore',
    stops: [
      {
        when: 'Since June 2023',
        what: 'Software Engineer',
        org: 'Primustech Pte. Ltd',
        // The mock's order ("the cloud data platform, now the AI agents") put
        // the platform first; the work entries date the agent 2025 and the
        // platform 2026.
        detail:
          'Building automation: a Building Management System, then AI agents and the data platform behind them',
      },
    ],
  },
];

export const EMAIL = 'leechengzhan7@gmail.com';
export const PHONE_SG = '+65 81273530';
export const PHONE_MY = '+60 183221917';

export const CV_HREF = '/assets/documents/leechengzhan-resume-mar-2023.docx';

export interface Social {
  id: string;
  label: string;
  href: string;
  /** A file in public/assets/icon/. */
  icon: string;
  /** The same mark for the dark key, where the file's own colour is too dark
      to read on it (under 3:1). */
  iconDark?: string;
  /** The mark's drawn width on a 52px key, in px: each file has its own margin. */
  size: number;
  external: boolean;
}

/** The footer's ways to reach me in one click, two of its three large keys
    (Download CV, in Footer.astro, is the third): the author's ask, so a
    recruiter need not copy an address and open their mail. The label is the
    key's own words. */
export const REACH: Social[] = [
  { id: 'whatsapp', label: 'WhatsApp me', href: 'https://wa.me/6581273530', icon: 'whatsapp-circle-black.png', size: 26, external: true },
  { id: 'email', label: 'Email me', href: `mailto:${EMAIL}`, icon: 'gmail-colourful.png', size: 29, external: false },
];

/** The footer's small keys, in one row in colour order: black, the blues,
    the green, the oranges, then Instagram from orange to purple. The live
    footer (src/components/astro/Footer.astro) keeps the same order, with
    Gmail and WhatsApp among them. */
export const SOCIALS: Social[] = [
  { id: 'github', label: 'GitHub', href: 'https://github.com/LeeChengZhan2', icon: 'github-black.png', iconDark: 'github-white.png', size: 26, external: true },
  { id: 'linkedin', label: 'LinkedIn', href: 'https://www.linkedin.com/in/cheng-zhan-lee-a87959220', icon: 'linkedin-blue.png', iconDark: 'linkedin-light-blue.png', size: 22, external: true },
  { id: 'phone', label: 'Phone', href: 'tel:+6581273530', icon: 'phone-blue.png', size: 23, external: false },
  { id: 'etoro', label: 'eToro', href: 'https://www.etoro.com/people/chengzhanlee', icon: 'etoro-green.png', size: 36, external: true },
  { id: 'strava', label: 'Strava', href: 'https://www.strava.com/athletes/109951375', icon: 'strava-orange.png', size: 35, external: true },
  { id: 'moomoo', label: 'Moomoo', href: 'https://www.moomoo.com/community/profile/chengzhan-lee-102551612', icon: 'moomoo-orange.png', size: 30, external: true },
  { id: 'instagram', label: 'Instagram', href: 'https://www.instagram.com/aaaaaaazhan/', icon: 'instagram-square-white.png', size: 25, external: true },
];

/**
 * Each About section's glyph and colour, by section id; the icon also by its
 * schema name. `mark` is the colour of the footer link the section shares a
 * subject with (Travel the LinkedIn and phone blue, Photography Instagram,
 * Investing eToro), on Home's Beyond the day job and About's Read more.
 * Personal has none and stays in the ink, as GitHub's mark does.
 */
export const SECTION_LOOK: Record<
  string,
  { symbol: 'person' | 'globe' | 'camera' | 'chart'; mark?: 'blue' | 'magenta' | 'green' }
> = {
  personal: { symbol: 'person' },
  travel: { symbol: 'globe', mark: 'blue' },
  photography: { symbol: 'camera', mark: 'magenta' },
  investing: { symbol: 'chart', mark: 'green' },
};

export const SYMBOL_FOR_ICON: Record<string, 'person' | 'globe' | 'camera' | 'chart'> = {
  user: 'person',
  globe: 'globe',
  camera: 'camera',
  chart: 'chart',
};
