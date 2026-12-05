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
  /** The pin's place on the map, as a share of the map's frame. */
  x: string;
  y: string;
  stops: Stop[];
}

/** How I got here, in the order it happened: Johor, Kuala Lumpur, Singapore. */
export const PLACES: Place[] = [
  {
    id: 'johor',
    name: 'Johor',
    x: '67.05%',
    y: '63.87%',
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
    x: '29.32%',
    y: '27.74%',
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
    x: '77.73%',
    y: '85.48%',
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

/** The route's two legs, in the map's 880 x 620 frame: Johor to KL, KL to Singapore. */
export const LEGS = [
  'M590,396C520,300 390,196 258,172',
  'M258,172C300,330 500,470 684,530',
] as const;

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
  /** The mark's drawn width on its key, in px: each file has its own margin. */
  size: number;
  external: boolean;
}

export const SOCIALS: Social[] = [
  { id: 'email', label: 'Email', href: `mailto:${EMAIL}`, icon: 'gmail-colourful.png', size: 29, external: false },
  { id: 'phone', label: 'Phone', href: 'tel:+6581273530', icon: 'phone-blue.png', size: 23, external: false },
  { id: 'whatsapp', label: 'WhatsApp', href: 'https://wa.me/6581273530', icon: 'whatsapp-circle-black.png', size: 26, external: true },
  { id: 'github', label: 'GitHub', href: 'https://github.com/LeeChengZhan2', icon: 'github-black.png', size: 26, external: true },
  { id: 'linkedin', label: 'LinkedIn', href: 'https://www.linkedin.com/in/cheng-zhan-lee-a87959220', icon: 'linkedin-blue.png', size: 22, external: true },
  { id: 'instagram', label: 'Instagram', href: 'https://www.instagram.com/aaaaaaazhan/', icon: 'instagram-square-white.png', size: 25, external: true },
  { id: 'strava', label: 'Strava', href: 'https://www.strava.com/athletes/109951375', icon: 'strava-orange.png', size: 35, external: true },
];

export const BROKERS: Social[] = [
  { id: 'moomoo', label: 'Moomoo', href: 'https://www.moomoo.com/', icon: 'moomoo-horizon.png', size: 44, external: true },
  { id: 'etoro', label: 'eToro', href: 'https://www.etoro.com/people/chengzhanlee', icon: 'etoro-horizon.png', size: 40, external: true },
];

/** Each About section's glyph and tint, by section id; the icon also by its schema name. */
export const SECTION_LOOK: Record<string, { symbol: 'person' | 'globe' | 'camera' | 'chart'; tint: string }> = {
  personal: { symbol: 'person', tint: 'lavender' },
  travel: { symbol: 'globe', tint: 'yellow' },
  photography: { symbol: 'camera', tint: 'mint' },
  investing: { symbol: 'chart', tint: 'ice' },
};

export const SYMBOL_FOR_ICON: Record<string, 'person' | 'globe' | 'camera' | 'chart'> = {
  user: 'person',
  globe: 'globe',
  camera: 'camera',
  chart: 'chart',
};
