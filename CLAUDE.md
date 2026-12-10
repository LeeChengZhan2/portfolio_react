# CLAUDE.md

Guidance for Claude Code in this repository.

**Keep this file to rules and traps that are true of the code now.** It is loaded into every
session. Session logs do not belong here: no verification check counts, no before/after size
tables, no write-ups of removed features. Those go in the commit message, and git keeps the
history. When code is removed, remove what this file says about it. Anything only one file
needs to know goes in a comment in that file.

On branch `rebuild/astro`, an Astro rebuild of a CRA portfolio. `src/` is the live site.
`legacy/` holds the old CRA app as porting reference only (no build script, imported by
nothing); delete it once phase 5 content is written. Plan and rationale:
[docs/REBUILD.md](docs/REBUILD.md).

## Commands

```bash
npm run dev      # astro dev
npm run build    # astro check && astro build → dist/
npm run links    # internal link checker; run after build
npm run preview  # serve dist/ — a daemon on :4321; `astro preview stop` to move it
```

- **Run `npm run build && npm run links` before every commit.** The link checker is what keeps
  dead anchors from coming back.
- **`astro check` does not validate CSS.** A broken `@theme` or an unknown utility in `@apply`
  passes `check` and fails only in `astro build`, and neither tells you whether the page looks
  right. Check visual and interactive changes in a real browser.
- **Check against `npm run build && npm run preview`, not a long-running `astro dev`.** Dev can
  go on serving a component's previous scoped stylesheet after HMR, so new markup renders with
  old CSS and looks like a code bug. It once left the map's control panel unpositioned under
  the canvas, so "the buttons do nothing". `document.elementFromPoint` at a control tells a
  stale stylesheet from a real stacking bug. Restart dev after changing a `<style>` block.
- **Browser checks:** drive the installed Chrome with `playwright-core` (Playwright's own
  browsers are not installed). Headless Edge silently does nothing while Edge's Startup boost
  is running. A headless window cannot be 390px wide; put the page in a 390px iframe on a
  same-origin helper page.

## Status and next up

Phases 1–4 are done: 24 pages build clean, with a light and a dark theme, the travel map, and
showcase layouts on two work pages.

**Responsive work comes before phase 5 content**, on purpose: layout changes reflow prose, so
writing the case studies first would mean rewriting them. In order:

1. **Mobile nav, the one real breakage.** The `Header.astro` dropdowns open on `group-hover`
   and `group-focus-within`, so keyboard works and touch does not: tapping "About Me" follows
   the link. It needs a real toggle below `sm`, with `aria-expanded`/`aria-controls`, Escape to
   close, and focus handling.
   - **Not a React island.** The header is on every page, and one island there puts the React
     runtime on all of them. Write a delegated script in `src/scripts/`, as `copy.ts` and
     `theme.ts` are.
   - **Copy the pattern of the `/preview` menu's lists (`src/preview/journey/menu.ts`):**
     click-driven, delegated, `aria-expanded`/`aria-controls`, Escape returns focus, outside
     click and focus-out dismiss, hidden behind `html.js`.
   - `ThemeToggle` sits in `.nav-container`. Keep it reachable when the nav collapses rather
     than inside the drawer.
   - The dropdowns are anchored `right-0` below `sm` and centred from `sm` up: a centred panel
     overhung a 390px viewport and caused sideways scroll while invisible. Keep that split.
2. **Watch the hero parallax on a real phone.** It has never been watched scrolling. Decide the
   optional `scale: 1.08 → 1` (REBUILD §12) at the same time.
3. **Audit every page at 390px.** `/about/[slug]` and `/work/[slug]` have never been looked at
   narrow; check legacy's hard two-column `about-flex-container` was not ported. The travel
   pages have been, apart from the cover frame and gallery grid, which need real photos.

**Then phase 5, content.** Trip pages and the About essays are the author's to write (see
"Content: travel"). The note at the foot of each work entry lists what still needs the
author's own material; the most valuable are a real debugging story on `bms-platform` and
naming the building-data standard on `cloud-data-platform`. The footer's "Download CV" still
links the March 2023 `.docx` in `public/assets/documents/`, two jobs out of date.

**Open decisions, the author's rather than code:** site-wide `noindex` until launch
(`BaseLayout` supports it per page; canonicals point at the unregistered `leechengzhan.com`),
and a visible carousel pause button for WCAG 2.2.2 (it adds UI, so it waits on design
direction, REBUILD §12).

## Routes

`/`, `/about`, `/about/{personal,travel,photography,investing}`, `/about/travel/<trip>` (nine),
`/work`, `/work/<slug>` (seven), `/404`, and each of them again under `/preview`, the redesign.

- `/preview` is the redesign in progress, built from `src/preview/journey/` alone: `noindex`,
  out of the sitemap, and it hides BaseLayout's header and footer to draw its own. It reads
  the live pages' collections.
- **A preview page changes the layout, never the content** (the author's call, 10 Dec 2026): the
  live page's words, labels, counts, dates and separators, word for word, and every view and
  fact it shows. Home is the exception, redrawn to the author's own brief. Travel and its trips
  match their live pages but for the back link's `←`, which every preview page draws as its
  chevron icon. The About and Work pages still differ in small ways (`·` lists set with commas,
  the work pages' Role, Company and Year labels, hidden `↗` and `→`) until the author decides.
- **Every link a preview page draws goes through `toPreview()`** (`src/preview/journey/links.ts`).
  Markdown bodies are rewritten by `Relink.astro` and `Essay.astro`, which also drop the bodies'
  HTML comments. Live components the preview reuses take an override rather than a fork:
  `Carousel`'s item `href`, and `reveal={false}` on `WorkPicture`, `WorkSteps` and
  `WorkAgentDemo`.
- `pages.css` restyles those components under `.jr .pg-demo`, and `MapShowcase` as it is under
  `.jr .pg-map`, so a change to the map shows on both travel pages. Their scoped selectors are a
  class plus an attribute, so a rule without `.jr` in front loses.
- The preview's travel views run on the live page's head script and `trips-view.ts`, with the
  same `<html>` classes and storage key, so a reader's choice carries between the two pages
  and a change to either script reaches both.
- **Astro counts a named slot passed inside a condition as given:** `Astro.slots.has()` is true
  even when the condition is false. `Essay.astro` renders `before` and `after` first and drops
  them when empty.
- `src/pages/about/[slug].astro` filters `travel` out of `getStaticPaths`, because
  `about/travel/index.astro` emits the same file and Astro would pick a winner silently.
  `travel` stays in the list the prev/next pager reads. The preview's `about/[slug].astro`
  does the same.

## Stack

| Layer | Package |
|---|---|
| Framework | `astro` 7 (Vite 8) |
| Islands | `react` / `react-dom` 19 |
| Styling | `tailwindcss` 4 via `@tailwindcss/vite` |
| Animation | `gsap` 3.15 + `@gsap/react` |
| Smooth scroll | `lenis` |
| Map | `maplibre-gl` 6 |

Removed in the rebuild; do not bring back: `react-scripts`, `react-router-dom`,
`@headlessui/react`, `framer-motion`, `motion`, `embla-carousel-*`, `web-vitals`, `three`.

### Locked decisions — do not re-litigate

1. TypeScript, strict.
2. Multi-page: each About section and each work entry is its own route, not an anchor on one
   page. Merge a section back into `/about` only if it stays too thin to justify a page.
3. The carousel keeps its behaviour (seamless loop, smooth slow-down on hover), built on GSAP
   `horizontalLoop()` with a tweened `timeScale()`. Embla is gone: its auto-scroll plugin only
   offers a hard stop on hover.
4. Scroll animation lives in `src/scripts/reveal.ts`, driven by `data-reveal` attributes.

## JavaScript budget and islands

- **An island in a site-wide component (header, footer, layout) puts the React runtime, about
  56 KB gz, on every page.** Islands belong on leaf pages. Site-wide interactivity is a
  delegated listener in `src/scripts/` (`copy.ts`, `theme.ts`). The copy buttons were once an
  island and doubled every page's JS.
- `src/components/astro/` is zero-JS and the default. `src/components/react/` is islands only;
  the one island is `Carousel.tsx`, `client:visible` on `/`.
- **Never statically import a value from a module that is otherwise reached through a dynamic
  `import()`.** Rollup then hoists the whole module into the eager bundle, and the only sign is
  an `INEFFECTIVE_DYNAMIC_IMPORT` build warning that reads like a style note. Put shared
  constants in a third module (`mapglobe/modes.ts` exists for this). `import type` is free.
- **A dependency first reached from a lazy import goes in `vite.optimizeDeps.include`** in
  `astro.config.mjs` (`gsap`, `gsap/ScrollTrigger`, `@gsap/react` and `maplibre-gl` are
  there). Otherwise dev discovers it mid-session, re-optimizes, and the in-flight import dies on
  `504 (Outdated Optimize Dep)`: the island never hydrates or the map never loads, and nothing
  on the page looks broken. Production builds never have this.
- **Measure JS by walking the emitted module graph**, not by scraping `<script src>` from the
  HTML: GSAP is reached through static imports between chunks. Re-chunking moves totals by
  tenths of a KB, so compare sizes only within one session, building before and after.
- Rough figures, gzipped: about 52 KB of eager JS on every page. The carousel island is about
  58 KB, fetched only on `/` when it scrolls into view. On `/about/travel` the map app (10 KB)
  and MapLibre (256 KB, plus its worker) load only in the Map view, and MapLibre's 10 KB
  stylesheet is render-blocking there.

## Tailwind v4

- **`@apply` in an Astro `<style>` block needs `@reference "#styles";` as its first line**, or
  the build fails with "Cannot apply unknown utility class". `#styles` is a `package.json`
  subpath import for `src/styles/global.css`.
- **Tailwind scans every non-ignored file, prose included, and emits every class name it finds
  into the stylesheet all pages share.** `global.css` excludes `CLAUDE.md`, `AGENTS.md`,
  `README.md` and `docs/` with `@source not`, which is why this file can name utilities.
  `src/content/` is deliberately scanned, since a content author may use a class.
  `public/globe/README.md` is scanned too; add an exclusion if that is unwanted.
- **A utility `@apply`'d in one component's scoped `<style>` still ships site-wide**, in
  `BaseLayout.*.css`. So a value only one component uses is a plain declaration; `@apply` only
  utilities the site already uses elsewhere.
- **Comments are source text.** A utility name in a component comment ships that utility; it
  has happened with `invert` (twice) and `shrink`. And `@container` shares its name with the
  `container` utility, so a component that writes one ships it: use media queries, and keep the
  word out of comments.
- **A class assembled at runtime is never generated.** Write each variant as a complete literal
  string (the carousel's `CARD` / `CARD_ONGOING`).
- **`cmp` the built `BaseLayout.*.css` before and after** any component or comment change to
  know whether the shared sheet moved.

## Theming

**Markup uses semantic tokens, never a literal shade or raw hex.** `text-gray-700` in a
component is a bug, because it ignores the theme. The tokens are the `@theme static` block in
`src/styles/global.css`. Light is Soft gray, the one light palette:

| Role | Token | Light (Soft gray) | Dark |
|---|---|---|---|
| Page | `bg` | `#f4f5f7` | `#0d0d0f` |
| Full-width band stepping off the page | `band` | `#e9ebef` | `#17171c` |
| Panel raised above page or band | `surface` | `#fdfdfe` | `#212128` |
| Recessed detail: chips, hovers | `surface-2` | `#e4e7ec` | `#2e2e37` |
| Headings, strong text | `fg` | `#1f242b` | `#f2f2f3` |
| Body prose | `fg-body` | `#414a55` | `#c3c3c9` |
| Summaries | `fg-muted` | `#525c68` | `#a6a6ae` |
| Eyebrows, years, labels | `fg-meta` | `#5e6673` | `#94949e` |
| Icons | `fg-faint` | `#7d8590` | `#7d7d88` |
| Hairlines | `line` / `line-strong` | `#dee2e8` / `#c8ced6` | `#3a3a46` / `#52525f` |
| Links, hovers, focus ring | `accent` | `#002fa7` | `#7aa2ff` |
| Solid buttons | `invert` / `on-invert` | `#1f242b` / `#ffffff` | `#f2f2f3` / `#0d0d0f` |
| Footer | `footer` / `footer-fg` | `#232a33` / `#dee2e8` | = `band` / `#c3c3c9` |

Deliberate, so do not "fix":

- `band` and `surface-2` are separate tokens (close in light, apart in dark): receding
  means darker on a light page and lighter on a dark one, and cards must read as raised in both.
- `invert`/`on-invert` co-vary with `accent`, so `hover:bg-accent` needs no hover text colour.
- `kleinblue` stays in the palette but markup never uses it: it is 1.8:1 on the dark page.
  `accent` aliases it in light.
- In dark the footer is a band (`--color-footer: var(--color-band)`, aliased so the two cannot
  drift). Rejected: `#17171a` (read as a stray card), `#08080a` (invisible), the blue slate
  `#0f1c36` (out of place).
- The dark ramp is spaced in perceptual (OKLab) steps, not hex steps. Compressing it to look
  sleeker is what once made cards flat and bands run together.

Rules:

- **Light is the default and the OS is not consulted.** The only dark selector is
  `:root.dark`, set only by the toggle. There is deliberately no `prefers-color-scheme` block.
- **Keep `@theme static`; never `@theme inline`.** `inline` bakes literal values into
  utilities and defeats the overrides; `static` stops Tailwind pruning tokens reached only
  through `@apply`.
- **One light palette, Soft gray** (the author's call, 9 Dec 2026): the base `@theme static`
  values, with no class on `<html>`. Classic, the original white theme, was removed the same
  day, and six tinted palettes on 3 Dec, with the picker that chose between them. Removed
  palettes were the author's call; do not bring one back unasked. Dim slate in particular must
  not return under another name.
- **One storage key:** `theme` (`dark`/`light`). A `light-theme` key left by the old picker is
  ignored.
- The `is:inline` head script in `BaseLayout.astro` applies `.dark` before first paint;
  `src/scripts/theme.ts` handles clicks on any `[data-theme-toggle]`, the header's
  `ThemeToggle.astro` and the `/preview` menu's key: a delegated listener, not an island.
- A toggle ships light's `aria-pressed` and label, and `theme.ts` corrects them on load. The
  browser `theme-color` is read off the resolved page with `getComputedStyle`, not from a
  table.
- Every failure lands on light: no JS (no class, and the toggles hide behind `html.js`),
  `localStorage` throwing in private mode (caught), a hand-edited stored value (only `dark`
  does anything).

## Styling

- Tailwind for layout and spacing; scoped styles for component detail. Text uses the system's
  own faces (`--font-sans`, `--font-mono`); the one web font is Caveat on `/about/travel`.
- `global.css` holds a raw palette `@theme` (mostly unreferenced, pending REBUILD §12) and the
  `@theme static` tokens everything uses.
- `tabular-nums` is for numbers that change or line up in columns (the map's live readouts);
  a still figure, such as a work stat tile, uses proportional digits.
- **No scrollbar shows anywhere on the site** (the author's call, 10 Dec 2026): `scrollbar-width:
  none` on `html` in `global.css`, and on any box that scrolls (the carousel before its loop
  starts). A new scrolling box hides its bar too. Do not bring a bar back or restyle it unasked.
- **A rounded rectangle has Apple's continuous corner** (the author's call, 9 Dec 2026): the
  `squircle-*` utilities in place of `rounded-*`, or in plain CSS
  `border-radius: calc(R * var(--corner-scale)); corner-shape: squircle;`, always both in one
  rule. A scaled radius without the shape is an over-round circle in Chrome. Circles and pills
  (`rounded-full`, `999px`, `50%`, `--jr-r-pill`) stay round and need nothing. `--corner-scale`
  is 1.72 (same area cut off as the circle) only where `corner-shape` is supported, and 1
  elsewhere, so Safari and Firefox draw exactly the old corners. A layer with
  `border-radius: inherit` also takes `corner-shape: inherit`. Never set the shape on a broad
  selector: `:focus-visible` gives every focused element a radius, and a squircle there would
  reshape focused pills.
- **`var()` does not work in an SVG presentation attribute.** `fill="var(--color-band)"` fails
  to parse and falls back to black, in both themes, with a clean build. Give the shape a class
  and colour it in CSS.
- **An element that sets `display` ignores the `hidden` attribute**, because the UA rule loses.
  Add an explicit `[hidden] { display: none }` rule.
- **Astro drops the whitespace between a text node and an inline tag at a line break**, gluing
  words ("underneath.Explore", "Allputs"). Keep an inline tag on the same line as the words on
  both sides of it. Only the rendered text in `dist/` shows these.
- **HTML comments ship.** Comments in `.astro` templates and in markdown bodies appear in the
  built HTML. Private notes go in `{/* */}` in templates or YAML comments in frontmatter.

## Reveal animation

- `global.css` sets the hidden starting states, gated behind `html.js` (added by an inline head
  script in `BaseLayout.astro`), so a JS failure means no animation, never invisible content.
  `src/scripts/reveal.ts` animates to the resting state.
- **A new `data-reveal` value goes in both.** One in the CSS but not in `reveal.ts` stays
  invisible forever. Supported: `fade`, `fade-up`, `slide-left`, `slide-right`, `split-chars`,
  `split-lines`.
- **Never put a link, button or badge inside a `split-*` element.** SplitText copies nested
  elements into `aria-hidden` pieces, leaving a focusable link a screen reader cannot reach.
  Use `fade-up` there.
- **Nothing inside a `<details>` carries a reveal.** A closed `<details>` has no layout, so the
  trigger fires in the wrong place or never, and the content stays at opacity 0.

## Animation rules

- Never animate `background-position` from scroll; `transform` a real element inside an
  `overflow: hidden` frame.
- One smoothing layer: Lenis smooths scroll, so ScrollTrigger uses `scrub: true`. Legacy
  stacked a second lerp on top; do not reintroduce it.
- Lenis drives ScrollTrigger explicitly (`lenis.on('scroll', ScrollTrigger.update)`) from a
  single `gsap.ticker` loop, not two rAF loops.
- Parallax needs two layers at different rates (hero image `+12%`, hero text `-30%`).
- Honour `prefers-reduced-motion` in `reveal.ts`, the carousel and anything new.
- GSAP is fully free, ScrollTrigger, SplitText, Draggable and MorphSVG included.
- **A cross-document view transition's opt-in goes in an inline `<style>` in the head**
  (BaseLayout's `head` slot), as `src/preview/journey/SlideOptIn.astro` does for the
  `/preview` menu. Chrome reads it once, as the parser reaches `<body>`. An `@view-transition`
  in a linked stylesheet loses that race whenever the page comes from cache, and the
  transition is skipped with only an unhandled `InvalidStateError` in the console.

## Carousel (`src/components/react/Carousel.tsx`)

The only island, `client:visible` on `/` and `/preview`. `horizontalLoop()` is ported into
`src/scripts/horizontal-loop.ts`; hover tweens the timeline's `timeScale()`. On `/` speeds
match legacy: 120 px/s, 36 px/s hovered, eased with `power2.out` over 0.6 s. `/preview`
passes its own through the `speed` and `hoverTimeScale` props: 90 px/s, easing to a stop
under the mouse (the author's call). It also gives each card an `href` to its preview page.

These look like bugs and are deliberate:

- The server HTML holds 3 cards; the island re-renders to 12 once the loop will run. Copies
  carry `aria-hidden` and `tabIndex={-1}`.
- `overflow-x: auto` until the loop starts, then `hidden`, so every card is reachable without
  JS, before hydration and under reduced motion.
- Hover is gated on `pointerType === 'mouse'`: touch fires `pointerenter` and never a matching
  `pointerleave`.
- Focus stops the loop outright (`timeScale` 0) so a keyboard user can click a link.
- No drag: `draggable: true` pulls in Draggable and InertiaPlugin (~15 KB gz). Restore it from
  the CodePen linked in `horizontal-loop.ts` if it is wanted.

Re-check in a real browser after any change; `astro check` proves nothing about motion.

## Content: work (`src/content/work/*.md`)

- A zod-validated collection. Adding a project means adding a file; never hardcode project
  cards.
- `getWork()` sorts by `order`, with `year` only as a tiebreaker. It drives `/work` and the home
  carousel (`getFeaturedWork()`).
- `year` is the first year; `endYear` makes a range, formatted only by `formatYears()` in
  `src/lib/content.ts`. zod rejects an `endYear` that is not after `year`.
- `/work` shows `company`, falling back to `role` (which `open-source` relies on); the detail
  page shows both.
- `current: true` marks work still in flight. `/work` groups it under "Currently building" and
  the rest under "Previously" (an empty group drops out); the detail page and the carousel card
  show a "Current" badge. The field is named for the badge's word: rename both or neither. Not
  "Ongoing" (it hints at unfinished work) and not "Live" (`bms-platform` is live but not
  current).
- The detail page's badge sits beside the back link, outside the `<h1>`, which SplitText
  splits. Rows are `WorkRow.astro`, an `h3` under the group `h2`s; the last row's border is on
  the `<li>` in `work/index.astro` because the row has its own style scope.
- Keep `summary` well under its 180-character cap; past about seven `stack` chips the carousel
  cards grow, and all of them stretch to match.
- **Content follows the author's CV**, one entry per project rather than per employer. Spring
  Boot belongs to the Singapore BMS work and Kafka appears nowhere: do not add either to
  `alliance-bank` or `bank-negara`. The years are the author's: the cloud data platform (2026)
  does not predate the AI agent (2025–2026), and `bank-negara` (2022) came before
  `alliance-bank` (2023).
- **A work page is public, so it carries common-level facts only.** What the product does, the
  author's part, results and the tech list are fine. A confidential project's internal design,
  data flow, architecture or incident details are not, anywhere on the page, comments included.

### Case-study fields

Optional frontmatter that `work/[slug].astro` renders around the body:

| Field | Component | Renders |
|---|---|---|
| `highlights` (≤4 `{value, label}`) | `WorkHighlights.astro` | stat tiles under the header |
| `chat` (2–8 messages) | `WorkChat.astro` | an example conversation |
| `flow` (2–4 steps) | `WorkFlow.astro` | "How it works", after the body |
| `challenges` | `WorkChallenges.astro` | "Problems I solved" |

- The components own those two headings; an entry using them must not write the same sections
  in its body.
- Quote what YAML would retype: `value: "10"`, `"Yes"`.
- Only `p`, `h2`, `ul` and links are styled inside `.page__body`.
- `chat` stays user-level: what someone types and what comes back, with made-up numbers labelled
  as such, never how the answer is produced.

### Showcase layout (`ai-agent-bms`, `cloud-data-platform`)

An entry with a `showcase` object renders through `WorkShowcase.astro` instead of the standard
article; zod checks every field. Open by default is only the author's own work: the first view
(summary, role, "What I did" from the body, a grouped "Stack"), then either "Agents I built"
(`showcase.agents`, cards in `WorkAgentDemo.astro`) or "What I built" (`showcase.built`, a
"Where it fits" picture and a numbered "My part" flow, in `WorkPicture`, `WorkSteps`,
`WorkShow` and `WorkGraphDemo`). The whole team project is a
`<details>` below it (`showcase.platform`), with the author's items badged "Mine" or "Shared".
`site` draws a "Visit aibe.now ↗" button under the role line. The two pages link to each other.

- **Check every claim and "Mine" badge against the work repo's history first**, and keep that
  evidence out of this repo. Being the top committer on something is not "most of it".
- **Every example shows something the product really does, with made-up data.** Check the
  agent's own tools before writing a chat: what a list shows, what an action needs first, what
  it always asks for. The made-up building is one building across every card and step. Use
  generic names only; real zone, room and office names are not used even when they look
  generic.
- **One figure each, chosen by the author:** "1000+ questions a month" and "2B+ sensor
  readings". No building or vendor counts.
- Card headings are two words at most. The stack is grouped under plain-English labels, not
  explained. "What I built" is written for a reader who knows nothing about buildings, in
  everyday words; the standard's codes appear only in the model tree.
- WhatsApp chats have no quick-reply buttons, because that channel cannot send them. The
  WhatsApp version is drawn in WhatsApp's own colours, the site's one exception to the token
  rule, at the author's request; the web version uses the tokens.
- The chat and example switches are radio inputs and `:has()`, with no script; each radio group
  needs a page-unique name (`uid`). A card's chats share one grid cell, the others
  `visibility: hidden`, so switching never moves the page.
- Use animation longhands for the chat entrance: the minifier turned a shorthand with no name
  into `animation: none`.
- Join numbers in a message with no-break spaces, and put a word joiner (U+2060) after a range
  dash. WhatsApp times are generated ending at 9:41, so an example must not mention a later
  hour.
- The data platform's step 1 examples live on `example.com` (zod enforces it) and their JSON
  must parse. Its graph has the shape of the author's real graph with made-up names: add to it
  only by taking something away, and re-check it for overlaps at 1280, 1024, 768, 390 and
  360px.
- Labels on the band are `fg-muted`: `fg-meta` is only 4.85:1 on `band`.
- The first view fits "What I did" on a 1280×800 and a 390×844 screen; re-measure after
  changing anything above it.
- Notes about an entry go in YAML comments in its frontmatter.
- Testing quirks: a `:has()` change shows on the frame after a key press, and content in a
  closed `<details>` keeps the previous theme's colours in `getComputedStyle` until opened.

## Content: travel (`src/content/trips/*.md`)

- One file per trip, shown on the `/about/travel` timeline and at `/about/travel/<id>`.
  `src/content/sections/travel.md` is the essay under the timeline.
- **Dates are quoted strings that carry their precision:** `'2024'`, `'2024-10'` or
  `'2024-10-15'`. Unquoted, YAML makes a `Date`, which is a day early west of Greenwich and
  cannot say "October 2024". `formatTripDates()` and `tripDays()` in `src/lib/content.ts` are
  the only formatters, and neither invents a day.
- Sorted by `start`, newest first; there is no `order` field on purpose. A `summary` must not
  open with a duration.
- Two cities on one trip are one entry (`Taichung & Taipei`, `Guangzhou & Shenzhen`,
  `Seoul & Busan`). A country works as a slug only while one trip goes there.
- A trail belongs to the trip whose dates contain it: `walkedOn()` in `src/lib/content.ts`
  derives it, at the trip's precision, and nothing declares it. A trail inside two trips fails
  the build, because it means two trips overlap.
- The timeline draws one dot per year, not per trip. Its geometry (`--rail`, `--dot-radius`,
  `--dot-top`) is declared once on `.timeline` in `TravelContent.astro` and inherited by
  `TripEntry.astro`.
- Day headings (`### Day 3 — Sun 5 Nov`) are generated from the dates and pasted in: correct the
  dates, correct the headings.
- Photos go in `src/assets/travel/<id>/`, never `public/` (see the README there). A `cover`
  needs `coverAlt`; every gallery photo needs an `alt`, which is also its caption.
- **`highlights` are seeded guesses** (the obvious landmarks), not a record of where the author
  went, and each file says so. Do not clear them without replacing them.
- **All nine trips are Claude-scaffolded drafts**: dates and empty day headings, nothing about
  the trips themselves. Writing them is the author's job. The essay's paragraph on trips
  starting on a Friday rests on the known dates; re-check it when the three month-precision
  trips get their days.

### Adding a trip

1. `src/content/trips/<id>.md`: copy a sibling, quote the dates, generate the day headings.
2. Its footprint: `node scripts/build-footprint.mjs <urban-areas.geojson> <id> <lon,lat> …`,
   one point per city (see `public/globe/README.md`). Without one the trip is on the list but
   not on the map.
3. `src/content/sections/travel.md`: its summary counts the trips and the essay counts their
   weekdays, by hand.
4. A photo, when there is one: `src/assets/travel/<id>/cover.jpg`, with nothing to edit.

### Adding a trail

Routes come from Strava through the claude.ai Strava connector (`mcp__claude_ai_Strava__*`),
fetched only when the author asks and only for activities they name; their everyday runs never
go on the site. Nothing in the build or on the page talks to Strava. Without the connector
tools, stop and say so.

1. Find the activity with `search_activities` or `list_activities` around its date, **without
   `use_preferred_units`**, so figures come back raw SI. Match on the id
   (`strava.com/activities/<id>`) and write that one activity object to a scratch file.
2. `get_activity_streams` with `time`, `location`, `altitude` and `heart_rate` (plus `watts`
   for a run) and **no `resolution`**. The harness saves the large response to a file; pass the
   file on without reading it in.
3. `node scripts/save-strava-trail.mjs <activity.json> <streams-file> <hike|run>` writes
   `~/Downloads/gpx/<folder>/<stem>.json`, outside the repo because it is the whole recording,
   heart rate included. `--stem` names it. The script refuses a preferred-units summary,
   streams from another activity, and any path inside the repo.
4. A name without the `<place>, <region…> <activity>` shape (the runs) needs an entry in
   `OVERRIDES` in `scripts/build-trails.mjs`.
5. `node scripts/build-trails.mjs`, then `npm run build && npm run links`, then look at the map
   on preview. Kind, climb class, trip nesting and the panel outline all follow from the
   manifest.

- **Distance, climb, moving and elapsed time are Strava's summary figures, copied**: Strava's
  totals are not sums of its own points. Date and clock come from `start_local`. Descent,
  elevation range, shape and point count come from the points.
- **A build never drops a route on its own.** If a manifest route's source file is missing on
  this machine, it lists the ids and writes nothing. To take a route off at the author's
  request: `node scripts/build-trails.mjs --remove <id>`.
- A Strava Walk builds as a hike. A GPX export in `hike/` or `run/` still works as a fallback,
  with two known-wrong rules: moving time undercounts a steep climb, and the clock is estimated
  from longitude (an hour early in Malaysia and Sichuan).
- Keep the per-point seconds: phone photos are meant to find their place on a route by time.

## The travel map (`/about/travel`)

### Views

- The timeline has three views, **Map** (the default), Gallery and Compact, and shows one at a
  time. Each is a class on `<html>` (`trips-map`, `trips-compact`, or neither for Gallery), so
  the first painted frame is right. The page's `is:inline` head script, through BaseLayout's
  `<slot name="head" />`, sets `trips-map` unless `localStorage` `trips-view` holds `gallery` or
  `compact`.
- Gallery and Compact are one DOM: Compact is overrides keyed off `html.trips-compact`, so the
  two cannot drift.
- `TravelContent.astro` is the page body. The map goes in its `map` slot, inside the timeline's
  section, and the switch (`TripsViewToggle.astro`) offers Map only when that slot is filled.
  With no JS: the list, no map, no switch.
- **`trips-view.ts` must call `ScrollTrigger.refresh()` (in a rAF) after every switch.** The
  page height changes by thousands of pixels; without it, reveals below the fold stay hidden and
  the last one never appears. Triggers are `once: true`, so a refresh cannot re-hide anything.

### Loading

- Not an island. `src/scripts/mapglobe/showcase.ts` is an `IntersectionObserver`
  (`rootMargin: 600px`) that dynamically imports `showcase-app.ts`, which imports the engine. A
  map in a hidden view never intersects, so Gallery and Compact readers never download it.
- `engine.ts` imports `maplibre-gl.css`, and Astro hoists it into a render-blocking `<link>` on
  `/about/travel`: the one part of MapLibre that is not deferred.
- **Relief is on by default**, so the Map view contacts Mapterhorn for DEM tiles on arrival. It
  is the only third party. Defaults are written once, in the markup: the app reads its starting
  layers off the switches.
- The app repaints on an `<html>` class change only when `dark` or a `theme-*` class changed. A
  view change is not a theme change, and a repaint re-drapes terrain, which flashes.
- Put away mid-tour or mid-flight, the map stops (`interrupt()`). Put away while loading, it
  owes a home camera (`homeOwed`), because a hidden stage measures nothing.

### Files

| File | Holds |
|---|---|
| `src/components/astro/MapShowcase.astro` | the stage, panel and controls; trail outlines and kinds, made at build time |
| `src/scripts/mapglobe/showcase.ts`, `showcase-app.ts` | the eager bootstrap; the app |
| `src/scripts/mapglobe/engine.ts` | the MapLibre engine. Its comments record its traps: read them before changing it |
| `src/scripts/mapglobe/modes.ts` | constants both sides need, kept apart so the engine stays lazy |
| `src/scripts/mapglobe/profile.ts` | `TrailProfile` and `loadProfile` |
| `src/scripts/globe/palette.ts` | derives every map colour from the page |
| `public/globe/` | geometry, labels, footprints and trails; provenance and regeneration in its README |
| `src/data/trails.json` | the trails manifest, written by `scripts/build-trails.mjs` |

### Engine traps

The engine's comments have the detail. These bite hardest:

- **The style has no `glyphs` key: omitted, not `undefined`.** MapLibre validates the key's
  presence, so `undefined` throws inside `_load` and `load` never fires, a silent hang. Labels
  are HTML markers; there is no symbol layer and no glyph server. `load` is raced against a 15 s
  timeout, and `map.on('error')` logs to the console (MapLibre reports failures as events),
  filtering Mapterhorn's expected 404s: its pyramid has no tiles over open ocean.
- **`setWorkerUrl()` runs at module scope, with the worker imported as `?worker&url`.** Plain
  `?url` does not bundle the worker's sibling module. Without it the worker resolves beside the
  hashed chunk and fails silently in production.
- **Named imports from `maplibre-gl`**; v6 has no default export.
- **The DEM source is `{ type: 'raster-dem', url: DEM_URL }` and nothing else.** Mapterhorn's
  TileJSON declares `tileSize: 512` and `encoding: terrarium`; overriding `tileSize` turns
  elevation into noise.
- **A source is fetched when it is added**, not when a layer using it shows, so
  `ensureHillshade()` and `ensureTerrainSource()` add them on first use, and each layer's data
  is fetched the first time it is switched on (`ensureData`).
- **Projection and terrain order:** mercator before `setTerrain`, and `setTerrain(null)` before
  switching back to the globe. Terrain attaches when the camera settles
  (`attachTerrainWhenSettled`). The trails overview stays on the globe without a mesh; only a
  single route is mercator with terrain.
- **A theme change on draped terrain needs the terrain detached and re-attached after
  `once('idle')`.** `setPaintProperty` does not invalidate the drape, and the same tick or the
  next `render` is too early.
- **Hillshade shadows mix toward black and highlights toward white**, not toward `fg`, which is
  light in dark mode and would invert the relief.
- `sky`, `horizon` and `fog` take the ground colour with `atmosphere-blend` 0, so the globe sits
  on the page instead of floating in space.
- **On a globe, a camera `offset` turns the earth; only `padding` moves the sphere.** The home
  view pads by the panel's width. Padding persists and `fitBounds` frames inside it, so call
  `clearPadding()` before every engine fit and every way into Terrain.
- **Fits are flat:** `cameraForBounds` ignores terrain and pitch, framing at sea level. A single
  route's fit is capped at `TRACK_MAX_ZOOM` (`DEM_MAX_ZOOM + 1.5`), which sets where the camera
  lands, not how close the reader may zoom.
- **HTML markers:** add classes with `classList`, never by assigning `className` (MapLibre's own
  class carries `position: absolute`). Offset with `translate`, never `transform` (MapLibre
  rewrites it every frame). Fade with `filter`, never `opacity` (MapLibre writes opacity inline
  to hide markers behind the globe). `opacityWhenCovered: '0'`, so a hidden label cannot take a
  slot or a click. Labels take `pointer-events: none` and `display: block`.
- **Collisions:** `declutter()` runs on every render. Reserved controls go first, then cards in
  priority order, nearest the frame's centre first. Below `NUDGE_MIN_ZOOM` (10) colliding cards
  merge into one card naming both, absorbing greedily on the members' own boxes (single linkage
  chained most of Asia into a few cards). From z10 a card steps a box-height clear instead,
  unless the two anchors are under `NUDGE_MIN_APART` (9px, the start dot's diameter) apart.
  Check pixel thresholds with `map.project` in the real pitched frame, never from metres.
- **Reserved controls:** an element with `data-mapglobe-reserve` under `reserveRoot` keeps cards
  off itself and is cleared by `framePadding()`, each box on its cheaper axis; a box that does
  not overlap the map is ignored. The panel reserves a full-height column whatever it holds, so
  fits do not jump when the filter hides a row.
- **A flyover calls `setQuiet(true)`, taking every label off the map.** Each per-frame `jumpTo`
  fires `moveend`, and MapLibre answers with a GPU `readPixels` per marker: 67 stalls a frame
  with 18 labels.
- MapLibre resizes itself when its container changes (it keeps a `ResizeObserver`), so a CSS
  layout change needs no engine call.
- **The wheel:** a plain wheel scrolls the page; Ctrl or ⌘ + wheel, and a trackpad pinch, zoom
  the map. A capture listener on the container switches MapLibre's scroll zoom on or off before
  MapLibre sees the event, so a plain wheel bubbles on to Lenis. A zooming wheel also sets
  `data-lenis-prevent`, because Lenis skips Ctrl but not ⌘. In full screen a plain wheel zooms.
  MapLibre's `cooperativeGestures` is not used: its other half changes touch, a separate
  decision.

### Colour

- **No map colour is chosen.** `palette.ts` steps a fixed OKLab distance from the ground behind
  the map toward `--color-fg`: sea 0.10, land 0.20, boundary 0.36, coast 0.50. It works in every
  theme and inverts in dark by itself. The ground is the canvas's first painted ancestor
  (`groundColour()`).
- The one underived colour is `--color-accent`: visited footprints and the selected route.
  `palette.ts` reads it and `--color-fg` off the map's own element, not `<html>`, so a page can
  set them for the map alone (the preview gives it its cobalt).
- Trail kinds have colours of their own, scoped to the showcase as `--mapglobe-kind-*` on `.xp`
  (light `#ad390a` / `#166534` / `#7e22ce`, dark `#fb923c` / `#4ade80` / `#c084fc`), measured
  at 3:1 on the derived land and 4.5:1 on a panel. The engine reads them in `kindPaint()` and
  falls back to the accent without them. They always come with a sign per kind, never instead
  of one.
- Labels (the author's ladder): trip cards `fg`, bold, boxed; peaks `fg-body`; countries and
  cities `fg-meta` behind a six-deep `--color-bg` text-shadow halo. The halo is load-bearing,
  since `fg-meta` is under 3:1 on bare land, and `fg-faint` never appears on a label.

### Data

- Footprints are Natural Earth built-up areas, not administrative boundaries: Tokyo's is about
  8.6 times Tokyo Metropolis and does not match Google's dotted line. Changing that means
  choosing between admin boundaries, a sharper built-up layer, or the places actually visited.
- `visited.json` ids are trip ids and must match `src/content/trips/*.md` filenames. A trip to
  two distant cities carries the second outline under `more` (Seoul & Busan).
- The land fill comes from `land-polygons.json` and the coastline from `land.json`: the polygon
  file closes Antarctica along the pole, an edge that must not be stroked. Antarctica still
  loses a wedge at the pole to MapLibre's globe triangulation; dropping it from the fill would
  fix that, and is an appearance decision not yet taken.
- **Heart rate ships, by the author's decision** ("public in Strava also").
  `build-trails.mjs` writes `hr`, and `power` on runs, into every public `*.profile.json`,
  though nothing draws it. Stopping means removing those lines and rebuilding, which needs the
  source recordings.
- A profile is resampled by distance from the full recording, separately from the drawn line
  (simplified by shape, which drops a summit on a straight stretch). The recording's true top
  and bottom are pinned into the nearest sample, so the chart agrees with the printed range.

### The showcase: the author's decisions

Each was an explicit call. Do not revert one unasked.

- **One map, two views, no tabs.** Globe (engine mode `combined`, flat: trips and trails) and
  Terrain (mode `terrain`, the app's view `'survey'`: every route grouped by area, pitched,
  with relief). A trip opens only
  on the Globe, and a trail only on the Terrain, never one the reader did not pick. The
  breadcrumb (`Earth › …`, `All trails › …`) is the way back.
- **The panel is on the left** (`min(25rem, 32%)`), above the map on a phone. The globe is
  centred in the space to its right. Nobody asked for the globe to move, and moving it was
  reverted at once.
- **No titles, dates or counts where a glance lands.** "Trips" and "Trails" exist only as
  screen-reader headings, and map cards show the name alone.
- **One handwritten line per face, set alike:** "Pick a memory to fly there." just above the
  photo, and "Pick a trail to fly down to it." at the top of the Terrain face, in Caveat Medium
  at 1.23rem in `fg`.
- **The Globe face shows one photo at a time** (4:3, the column's width), cross-fading every
  6.5 s, with a progress bar, previous/pause/next, then the country and the place. No summary.
  The timing is CSS (`animationend` turns it), and it pauses for a set of reasons (`holds`):
  hover, keyboard focus, the pause button, an open trip, the Terrain view, off screen, a hidden
  tab, a pointed card. It never plays on its own under reduced motion. Trips with photos come
  first, newest first; the rest show a hatched "Photo to come".
- **The Terrain face shows a tile per route drawn as its outline**, in a row per kind under its
  sign.
- **Three kinds of trail:** a hike that gains 400 m or more is a climb. `CLIMB_ASCENT_M` in
  MapShowcase.astro decides it once and passes it on as `trailKinds`. The signs are drawn once
  in `KIND_ICON` and painted as CSS masks from `--xp-icon-*`, in `CanvasText` under forced
  colours.
- **Relief is one gentle strength** (a 45° sun, `standard` method, the `globe` row of `SHADE`).
  Stronger settings were rejected as too obvious, and darker still reads as a satellite render.
- **"Filter trails"** on the Terrain view: Climbs, Hikes, Runs. It filters map and panel
  together (`setTrailFilter` re-lays out the overview); with no trail open the page re-frames
  to what is shown; the last kind on is locked; the Globe always shows every trail.
- **Pointing links the halves** (`spot()` in showcase-app.ts): a tile or the photo lights its
  card and fades the others, and a card lights its tile or brings its photo up. Mouse, pen and
  focus only, not touch. Area and
  merged cards list their members in `data-mapglobe-members`.
- **The chronology is the author's own and hidden by design.** It slides up only when an idle
  mouse reaches the frame's bottom 24px: never for keyboard or touch, never on a phone, and
  nothing on the page mentions it. Its play button is the only way to start the tour.
- **Tour:** the trips oldest first, flying to each with a caption; End leaves the reader at that
  trip. Reduced motion waits for Next.
- **Flyover:** from a trail's panel, with pause, 1×/2×/4×, scrub and Re-centre; any gesture on
  the map pauses it. No flyover under reduced motion.
- **Zoom hint** ("Hold Ctrl and scroll to zoom the map", ⌘ on a Mac): permanent, bottom right,
  6px above the credit and moving with it. Hidden in full screen, during a flyover, without
  hover and on a phone. Map chrome goes in a corner, never over the earth; a pop-up over the
  globe, the top right and the bottom left were all rejected.
- **Rejected panel designs, not to retry:** slogans ("Places I've been."), the titles
  "Trips"/"Trails", a wordless sheet, a collage, a grid of photos at any size, footprint
  drawings instead of photos, highlight chips, and the line set in the site's sans.

### Showcase implementation notes

- Elements built in script need `:global(…)` under `.xp`: Astro's scope attribute is only on
  the file's own markup. `.xp [hidden] { display: none !important }` settles the `hidden` trap
  for the section.
- MapShowcase.astro has no `@apply`; every rule is a plain declaration on the tokens.
- **Caveat Medium is the site's only web font**, on this page only:
  `src/assets/fonts/caveat-500.woff2`, served from this site (no Google request), cut to English
  text with a `unicode-range` (44.5 KB; Caveat's alternate letterforms make that the floor), not
  preloaded. SIL OFL 1.1, noted over the `@font-face`; no licence file in `src/`, which Tailwind
  scans. To re-cut it, ask the Google Fonts CSS2 API for `family=Caveat:wght@500` with `text=`
  set to printable ASCII plus `·–—‘’“”…` and a no-break space, sending a browser User-Agent so
  it answers in woff2.
- **Trip photos:** `tripPhotos()` in `src/lib/content.ts` takes the frontmatter `cover`, or
  failing that `src/assets/travel/<id>/cover.*`. Only `cover.*` is matched, because
  `import.meta.glob` publishes every file it matches and an undrawn one ships whole, GPS data
  included. A folder that names no trip fails the build, and two covers in one folder is an
  error. The originals in the repo keep their GPS data.

### Known and left alone

- **The essay under the timeline reads as if the list is above it** ("Why the list looks like
  this"); in the Map view it is not. The author's prose.
- **On a phone one finger moves the globe rather than the page.** The fix, two fingers to move
  the map, changes phone handling and waits on the author.
- **The home globe is measured at the map's entrance `scale: 0.985`**, so it lands about 1.5%
  smaller and 5px left of what `homeCamera()` intends. Fixing it moves the default globe; it
  waits on the author.
- **Switching trails inside Terrain frames the second about 285px high**, because the fit starts
  from a drilled camera. The fix belongs in the engine.
- **Flying down to a trail from the globe, the route sits off frame for up to a second** while
  the DEM fills in under a camera framed at sea level. Three fixes were measured and are worse
  than the bug, so do not retry them: attaching terrain at the start of the fly (closes the gap,
  then mis-frames for good), waiting for the map to go quiet before attaching (the DEM requests
  nothing until `setTerrain`), and priming the mesh before flying (cannot be both short and
  sufficient). The real fix is a terrain-aware fit of the engine's own.
- The tour stays on the globe; with relief on, it fetches hillshade tiles at each stop.
- Over flat coast (the three runs) the hillshade shows a hard diagonal seam at a Mapterhorn tile
  boundary; that is the data. A similar edge in the first seconds after entering the overview is
  tiles still arriving.

### Measuring the map

- Read the canvas with an **element screenshot**, never `drawImage` (no
  `preserveDrawingBuffer`, so it reads black). Hide the overlays when counting map pixels.
- **A transient needs `map.project` polled on an interval**; a screenshot costs 100–300 ms.
- **Frame rates:** SwiftShader makes relief look expensive; use the GPU
  (`--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist --headless=new`). On battery
  everything caps at 30 fps; uncap with `--disable-frame-rate-limit --disable-gpu-vsync`.
  Repeat every case in one session.
- Scroll the map's frame into view, not its section (taller than the viewport); below the fold
  `elementFromPoint` returns null and a wheel scrolls the page.
- Playwright's `ctx.route` delays even cached requests, which breaks tile sharing between
  sources.
- `map` is not reachable from the page. Add a temporary `window` handle to read the zoom, and
  remove it before committing.
- Chrome reports the handwriting font as "Caveat Medium".

## Legacy (`legacy/`)

Bugs the CRA app shipped, already fixed by the rebuild, so do not re-report them: header
dropdown anchors to IDs that never existed (they are routes now); document links that 404'd
under the old base path (the site is served from a domain root now); `smoothTouch`, which is
not a Lenis option (`smooth-scroll.ts` keeps touch native on purpose); `reportWebVitals()`
called with no argument; four dependencies nothing imported.

## Conventions

`AGENTS.md` describes the pre-rebuild CRA app and is out of date (REBUILD §10 rewrites it in
phase 6). Only its commit advice applies: short imperative subjects, one logical change per
commit. There are no tests.
