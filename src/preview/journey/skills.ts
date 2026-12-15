/**
 * Skills and experience, the /preview set's page for a recruiter (the
 * author's pick, 15 Dec 2026): who the author is, what they work with and
 * the CV, on one screen. The Work key opens it, the Work list has it after the projects page, and Home's
 * About sends its reader there (work/skills.astro, Menu.astro, About.astro).
 *
 * The skills are the live /about page's, word for word, which writes them in
 * its template (src/pages/about/index.astro): change both, or promote the
 * preview and delete one. The facts' values are the author's words from that
 * page and the work entries; their labels, and the row's summary, are
 * Claude's drafts for the author to rewrite.
 */
export const SKILLS_PAGE = {
  id: 'skills',
  title: 'Skills and experience',
  /** The Work key's word on this page (Menu.astro), as Travel is the Life key's. */
  key: 'Skills',
  summary: "What I work with, where I've worked, my degree and the languages I speak.",
  href: '/preview/work/skills',
} as const;

/** The page of all the work (work.astro), beside Skills and experience at the
    top of the Work list (the author's ask, 15 Dec 2026). Its title is the
    live /work page's, and its summary is that page's description, after the
    dash. */
export const PROJECTS_PAGE = {
  id: 'projects',
  title: 'Projects and engineering',
  /** The Work key's word here and on every work entry's page (Menu.astro). */
  key: 'Projects',
  summary: 'AI agents for building operations, the data platform behind them, Java banking applications, and a game-theory final year project.',
  href: '/preview/work',
} as const;

/** Work's two pages, in the Work list's order. */
export const WORK_PAGES = [PROJECTS_PAGE, SKILLS_PAGE] as const;

export const FACTS: { label: string; value: string }[] = [
  { label: 'Role', value: 'Software Engineer, Primustech Pte. Ltd' },
  { label: 'Based in', value: 'Singapore, on an Employment Pass' },
  { label: 'Working since', value: 'January 2022' },
  { label: 'Degree', value: 'Mathematics with Computing, TARUMT, 2022' },
  { label: 'Speaks', value: 'Mandarin, English, Malay' },
];

export const SKILLS: { label: string; items: string[] }[] = [
  { label: 'Languages', items: ['Python', 'JavaScript', 'TypeScript', 'Java'] },
  {
    label: 'AI / agent',
    items: [
      'Multi-agent orchestration',
      'agentic RAG',
      'prompt engineering',
      'function calling',
      'LLM observability and tracing (Langfuse, OpenTelemetry)',
    ],
  },
  { label: 'Frameworks', items: ['Agno', 'FastAPI', 'Spring Boot', 'MyBatis', 'Hibernate', 'Vert.x', 'Express', 'React'] },
  {
    label: 'Cloud / DevOps',
    items: ['GCP (Cloud Run, Cloud Build, VM instances, Cloud Storage, Secret Manager)', 'Docker', 'Terraform', 'CI/CD', 'Git'],
  },
  { label: 'Databases', items: ['PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'Milvus', 'ClickHouse', 'FalkorDB'] },
];
