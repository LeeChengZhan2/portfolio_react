# CLAUDE.md

**Keep this file and `.claude/rules/` to rules and traps true of the code now.** This file loads
into every session. Session logs belong in neither: no verification check counts, no
before/after size tables, no write-ups of removed features. Those go in commit messages, and git
keeps the history. When code is removed, remove what these files say about it. What only one
file needs to know goes in a comment in that file.

Branch `rebuild/astro`: an Astro rebuild of a CRA portfolio; `src/` is the live site. `legacy/`
(the old CRA app) is porting reference only, with no build script and imported by nothing;
delete it once phase 5 content is written. Plan and rationale:
[docs/REBUILD.md](docs/REBUILD.md).

## Commands

```bash
npm run dev      # astro dev
npm run build    # astro check && astro build → dist/
npm run links    # internal link checker; run after build
npm run preview  # serve dist/ — a daemon on :4321; `astro preview stop` to move it
```

- **Run `npm run build && npm run links` before every commit**; the link checker keeps dead
  anchors out.
- **`astro check` does not validate CSS:** a broken `@theme` or unknown `@apply` utility passes
  `check` and fails only in `astro build`, and neither shows how the page looks. Check visual
  and interactive changes in a real browser.
- **Check against `npm run build && npm run preview`, not a long-running `astro dev`:** after
  HMR, dev can serve a component's old scoped stylesheet, so new markup gets old CSS and looks
  like a code bug (once the map's control panel sat unpositioned under the canvas: "the buttons
  do nothing"). `document.elementFromPoint` at a control tells a stale stylesheet from a real
  stacking bug. Restart dev after changing a `<style>` block.
- **Browser checks:** drive the installed Chrome with `playwright-core` (Playwright's own
  browsers are not installed). Headless Edge silently does nothing while its Startup boost runs.
  A headless window cannot be 390px wide: use a 390px iframe on a same-origin helper page.

## Status and next up

Phases 1–4 done: 24 pages build clean, with light and dark themes, the travel map, and showcase
layouts on two work pages.

**Responsive work comes before phase 5 content**, on purpose: layout changes reflow prose, so
case studies written first would need rewriting. In order:

1. **Mobile nav, the one real breakage.** `Header.astro` (the classic pages') dropdowns open on
   `group-hover`/`group-focus-within`: keyboard works, touch does not (tapping "About Me"
   follows the link). Below `sm` it needs a real toggle with `aria-expanded`/`aria-controls`,
   Escape to close, and focus handling.
   - **Not a React island.** The header is on every page, and one island there puts the React
     runtime on all of them. Write a delegated script in `src/scripts/`, as `copy.ts` and
     `theme.ts` are.
   - **Copy the redesign menu lists' pattern (`src/preview/journey/menu.ts`):** click-driven,
     delegated, `aria-expanded`/`aria-controls`, Escape returns focus, outside click and
     focus-out dismiss, hidden behind `html.js`.
   - Keep `ThemeToggle` (in `.nav-container`) reachable when the nav collapses, outside the
     drawer.
   - Keep the dropdowns `right-0` below `sm`, centred from `sm` up: a centred panel overhung a
     390px viewport, scrolling it sideways while invisible.
2. **Watch the hero parallax scroll on a real phone** (never done); decide the optional
   `scale: 1.08 → 1` (REBUILD §12) then.
3. **Audit every page at 390px.** `/classic/about/[slug]` and `/classic/work/[slug]` were never looked at
   narrow: check legacy's hard two-column `about-flex-container` was not ported. The travel
   pages were, except the cover frame and gallery grid, which need real photos.

**Then phase 5, content.** Trip pages and About essays are the author's to write (see "Content:
travel"). The note at the foot of each work entry lists what still needs the author's own
material; most valuable: a real debugging story on `bms-platform`, and naming the building-data
standard on `cloud-data-platform`. The footer's "Download CV" still links the March 2023 `.docx`
in `public/assets/documents/`, two jobs out of date.

**Open decisions, the author's, not code:** site-wide `noindex` until launch (`BaseLayout`
supports it per page; canonicals point at the unregistered `leechengzhan.com`); a visible
carousel pause button for WCAG 2.2.2 (new UI, so it waits on design direction, REBUILD §12).

## Routes

The redesign, built at `/preview` and moved to the root on 17 Dec 2026: `/`, `/about` (Life),
`/about/{travel,photography,investing}`, `/about/travel/<trip>` (nine), `/work`, `/work/skills`,
`/work/<slug>` (seven), `/404`. The site before it is under `/classic`: `/classic`,
`/classic/about`, `/classic/about/{personal,travel,photography,investing}`, its trips and work
pages, `/classic/404`.

- **The swap moved addresses only** (the author's instruction, 17 Dec 2026): the redesign's
  pages still carry `noindex`, titles ending in "preview" and Home's "A preview of…"
  description, the classic pages none of that, until the author says otherwise.
- The redesign is built from `src/preview/journey/` alone (the folder kept its name), and it
  hides BaseLayout's header and footer to draw its own. It reads the classic pages'
  collections.
- `/classic` is out of the sitemap (`astro.config.mjs`). Its pages are in `src/pages/classic/`,
  and BaseLayout's `Header.astro` is its header. **Every link a classic page draws goes through
  `toClassic()`** (`src/lib/classic.ts`), its markdown bodies through `ClassicRelink.astro`:
  content and templates name root addresses, which are the redesign's. The header's "Preview"
  link goes to `/`.
- **A redesign page changes the layout, never the content** (the author's call, 10 Dec 2026):
  the classic page's words, labels, counts, dates and separators, word for word, and every view
  and fact it shows. Home and Investing are the exceptions, each redrawn to the author's own
  brief. Travel and its trips match their classic pages but for the back link's `←`, which
  every redesign page draws as its chevron icon. The About and Work pages still differ in small
  ways (`·` lists set with commas, the work pages' Role, Company and Year labels, hidden `↗` and
  `→`) until the author decides.
- **The redesign is for recruiters first** (the author's pick, 15 Dec 2026). The menu
  order stays Home, Life, Work, Contact. Do not move Work. The classic `/about` page's job words
  are `/work/skills` ("Skills and experience", redesign only, data in `skills.ts`). The
  Work key and Home's About button open it. Work's list starts with the projects page and it,
  side by side, projects first. Like the Life key, the Work key names the page it is on: Skills, or Projects on
  the projects page and every project page. Life, in About's place, is Life, Travel,
  Photography, Investing (`about-pages.ts`, read by the menu, Home's rows and every way-on
  pager). Life is Personal's words at `/about`, under the classic About page's intro, so there
  is no `/about/personal` (only `/classic/about/personal`), and `toPreview()` sends
  `/about/personal` to Life. On a Life
  section, or a trip, the key names the section (`section` on `Menu.astro`). On a phone it shows
  Photo or Invest.
- **Every content link a redesign page draws goes through `toPreview()`**
  (`src/preview/journey/links.ts`; it only moves `/about/personal` now); markdown bodies are
  rewritten by `Relink.astro` and `Essay.astro`, which also drop the bodies' HTML comments.
  Reused classic components take an
  override, not a fork: `Carousel`'s item `href`; `reveal={false}` on `WorkPicture`,
  `WorkSteps`, `WorkAgentDemo`.
- `pages.css` restyles those under `.jr .pg-demo`, and the unforked `MapShowcase` under
  `.jr .pg-map` (a map change shows on both travel pages; read the map's rules before restyling
  it). Their scoped selectors are class plus attribute: a rule without `.jr` in front loses.
- The redesign's travel views run on the classic page's head script and `trips-view.ts`, with the
  same `<html>` classes and storage key, so a reader's choice carries between the two pages and
  a change to either script reaches both.
- **Astro counts a named slot passed inside a condition as given** (`Astro.slots.has()` is true
  even when the condition is false). `Essay.astro` renders `before`/`after` first and drops them
  when empty.
- `src/pages/classic/about/[slug].astro` filters `travel` out of `getStaticPaths`, because
  `about/travel/index.astro` emits the same file and Astro would pick a winner silently.
  `travel` stays in the list the prev/next pager reads. The redesign's `about/[slug].astro` does
  the same.

## Stack

Framework `astro` 7 (Vite 8); islands `react`/`react-dom` 19; styling `tailwindcss` 4 via
`@tailwindcss/vite`; animation `gsap` 3.15 + `@gsap/react`; smooth scroll `lenis`; map
`maplibre-gl` 6. Removed in the rebuild; do not bring back: `react-scripts`, `react-router-dom`,
`@headlessui/react`, `framer-motion`, `motion`, `embla-carousel-*`, `web-vitals`, `three`.

### Locked decisions — do not re-litigate

1. TypeScript, strict.
2. Multi-page: each About section and work entry is its own route, not an anchor on one page.
   Merge a section back into `/about` only if it stays too thin for a page.
3. The carousel keeps its behaviour (seamless loop, smooth slow-down on hover) on GSAP
   `horizontalLoop()` with a tweened `timeScale()`. Not Embla: its auto-scroll plugin only
   offers a hard stop on hover.
4. Scroll animation lives in `src/scripts/reveal.ts`, driven by `data-reveal` attributes.

## JavaScript budget and islands

- **An island in a site-wide component (header, footer, layout) puts the React runtime (~56 KB
  gz) on every page**; the copy buttons once did, doubling every page's JS. Islands go on leaf
  pages; site-wide interactivity is a delegated listener in `src/scripts/` (`copy.ts`,
  `theme.ts`).
- `src/components/astro/` is zero-JS and the default; `src/components/react/` is islands only.
  The one island: `Carousel.tsx` (see "Carousel").
- **Never statically import a value from a module otherwise reached by dynamic `import()`:**
  Rollup hoists the whole module into the eager bundle, and the only sign is an
  `INEFFECTIVE_DYNAMIC_IMPORT` build warning that reads like a style note. Shared constants go
  in a third module (`mapglobe/modes.ts` exists for this); `import type` is free.
- **A dependency first reached from a lazy import goes in `vite.optimizeDeps.include`**
  (`astro.config.mjs`; `gsap`, `gsap/ScrollTrigger`, `@gsap/react`, `maplibre-gl` are there).
  Otherwise dev finds it mid-session, re-optimizes, and the in-flight import dies on
  `504 (Outdated Optimize Dep)`: the island never hydrates or the map never loads, with nothing
  visibly broken. Production builds never have this.
- **Measure JS by walking the emitted module graph**, not `<script src>` in the HTML (GSAP is
  reached through static imports between chunks). Re-chunking moves totals by tenths of a KB:
  compare only within one session, building before and after.
- Rough gzipped figures: ~52 KB eager JS on every page; the carousel island ~58 KB, fetched only
  on `/` and `/classic`, when it scrolls into view; on either travel page, the map app (10 KB) and
  MapLibre (256 KB plus its worker), only in the Map view, though MapLibre's 10 KB stylesheet is
  render-blocking there.

## Tailwind v4

- **`@apply` in an Astro `<style>` needs `@reference "#styles";` as its first line**, or the
  build fails with "Cannot apply unknown utility class" (`#styles`: a `package.json` subpath
  import for `src/styles/global.css`).
- **Tailwind scans every non-ignored file, prose included, and emits every class name it finds
  into the stylesheet all pages share.** `global.css` excludes `CLAUDE.md`, `.claude/rules/`,
  `AGENTS.md`, `README.md` and `docs/` with `@source not`, so these docs can name utilities.
  `src/content/` is scanned on purpose (a content author may use a class).
  `public/globe/README.md` is scanned too; exclude it if that is unwanted.
- **A utility `@apply`'d in one component's scoped `<style>` still ships site-wide** (in
  `BaseLayout.*.css`): a value only one component uses is a plain declaration; `@apply` only
  utilities the site already uses elsewhere.
- **Comments are source text:** a utility named in a component comment ships (it happened with
  `invert`, twice, and `shrink`). `@container` shares its name with the `container` utility, so
  writing one ships it: use media queries, and keep the word out of comments.
- **A class assembled at runtime is never generated:** write each variant as a complete literal
  string (the carousel's `CARD` / `CARD_CURRENT`).
- **`cmp` the built `BaseLayout.*.css` before and after** any component or comment change to see
  whether the shared sheet moved.

## Theming

**Markup uses semantic tokens, never a literal shade or raw hex:** `text-gray-700` in a
component is a bug (it ignores the theme). The tokens are the `@theme static` block in
`src/styles/global.css`; light is Soft gray, the one light palette:

| Role | Token | Light | Dark |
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

- `band` and `surface-2` are separate (close in light, apart in dark): receding is darker on a
  light page and lighter on a dark one, and cards must read as raised in both.
- `invert`/`on-invert` co-vary with `accent`, so `hover:bg-accent` needs no hover text colour.
- `kleinblue` stays in the palette, never in markup (1.8:1 on the dark page); `accent` aliases
  it in light.
- In dark the footer is a band (`--color-footer: var(--color-band)`, aliased so they cannot
  drift). Rejected: `#17171a` (read as a stray card), `#08080a` (invisible), the blue slate
  `#0f1c36` (out of place).
- The dark ramp is spaced in perceptual (OKLab) steps, not hex steps; compressing it to look
  sleeker once made cards flat and bands run together.

Rules:

- **Light is the default; the OS is not consulted.** The only dark selector is `:root.dark`, set
  only by the toggle; there is deliberately no `prefers-color-scheme` block.
- **Keep `@theme static`, never `@theme inline`:** `inline` bakes literal values into utilities,
  defeating the overrides; `static` stops Tailwind pruning tokens reached only through `@apply`.
- **One light palette, Soft gray** (the author's call, 9 Dec 2026): the base `@theme static`
  values, no class on `<html>`. Classic, the original white theme, was removed the same day, and
  six tinted palettes on 3 Dec, with the picker that chose between them. Removed palettes were
  the author's call; do not bring one back unasked. Dim slate in particular must not return
  under another name.
- **One storage key:** `theme` (`dark`/`light`); the old picker's `light-theme` key is ignored.
- `BaseLayout.astro`'s `is:inline` head script applies `.dark` before first paint.
  `src/scripts/theme.ts`, a delegated listener (not an island), handles clicks on any
  `[data-theme-toggle]` (the header's `ThemeToggle.astro`, the redesign menu's key). A toggle
  ships light's `aria-pressed` and label; `theme.ts` corrects them on load. The browser
  `theme-color` is read off the resolved page with `getComputedStyle`, not from a table.
- Every failure lands on light: no JS (no class; toggles hide behind `html.js`), `localStorage`
  throwing in private mode (caught), a hand-edited stored value (only `dark` does anything).
- The travel map's colours and label contrast are derived from these tokens: read its Colour
  rules (`.claude/rules/travel-map.md`) before changing one.

## Styling

- Tailwind for layout and spacing, scoped styles for component detail. Text uses system faces
  (`--font-sans`, `--font-mono`); the one web font is Caveat on `/about/travel`.
- `global.css` holds a raw palette `@theme` (mostly unreferenced, pending REBUILD §12) and the
  `@theme static` tokens everything uses.
- `tabular-nums` is for numbers that change or line up in columns (the map's live readouts); a
  still figure, like a work stat tile, uses proportional digits.
- **No scrollbar anywhere** (the author's call, 10 Dec 2026): `scrollbar-width: none` on `html`
  in `global.css` and on every box that scrolls (the carousel before its loop starts), new ones
  included. Do not bring a bar back or restyle it unasked.
- **Rounded rectangles get Apple's continuous corner** (the author's call, 9 Dec 2026):
  `squircle-*` utilities instead of `rounded-*`, or plain CSS
  `border-radius: calc(R * var(--corner-scale)); corner-shape: squircle;`, always both in one
  rule (a scaled radius without the shape is an over-round circle in Chrome). `--corner-scale`
  is 1.72 (cutting the same area as the circle) only where `corner-shape` is supported, else 1,
  so Safari and Firefox draw exactly the old corners. Circles and pills (`rounded-full`,
  `999px`, `50%`, `--jr-r-pill`) stay round and need nothing. A layer with
  `border-radius: inherit` also takes `corner-shape: inherit`. Never set the shape on a broad
  selector: `:focus-visible` gives every focused element a radius, and a squircle there would
  reshape focused pills.
- **`var()` fails in an SVG presentation attribute:** `fill="var(--color-band)"` does not parse
  and paints black in both themes, with a clean build. Give the shape a class; colour it in CSS.
- **An element that sets `display` ignores the `hidden` attribute** (the UA rule loses): add an
  explicit `[hidden] { display: none }` rule.
- **Astro drops whitespace between a text node and an inline tag at a line break**, gluing words
  ("underneath.Explore", "Allputs"): keep an inline tag on one line with the words either side.
  Only rendered text in `dist/` shows it.
- **HTML comments ship** from `.astro` templates and markdown bodies. Private notes go in
  `{/* */}` in templates or YAML comments in frontmatter.

## Reveal animation

- `global.css` sets the hidden starting states behind `html.js` (added by an inline head script
  in `BaseLayout.astro`), so a JS failure means no animation, never invisible content;
  `src/scripts/reveal.ts` animates to the resting state.
- **A new `data-reveal` value goes in both:** in the CSS but not `reveal.ts`, it stays invisible
  forever. Supported: `fade`, `fade-up`, `slide-left`, `slide-right`, `split-chars`,
  `split-lines`.
- **Never put a link, button or badge inside a `split-*` element:** SplitText copies nested
  elements into `aria-hidden` pieces, leaving a focusable link a screen reader cannot reach. Use
  `fade-up` there.
- **Nothing inside a `<details>` carries a reveal:** a closed one has no layout, so the trigger
  fires in the wrong place or never and the content stays at opacity 0.
- Triggers are `once: true`, so `ScrollTrigger.refresh()` cannot re-hide anything;
  `trips-view.ts` relies on that, refreshing after every view switch.

## Animation rules

- Never animate `background-position` from scroll; `transform` a real element inside an
  `overflow: hidden` frame.
- One smoothing layer: Lenis smooths scroll, so ScrollTrigger uses `scrub: true`. Do not bring
  back legacy's second lerp on top.
- Lenis drives ScrollTrigger explicitly (`lenis.on('scroll', ScrollTrigger.update)`) from one
  `gsap.ticker` loop, not two rAF loops.
- Parallax needs two layers at different rates (hero image `+12%`, hero text `-30%`).
- Honour `prefers-reduced-motion` in `reveal.ts`, the carousel and anything new.
- GSAP is fully free, ScrollTrigger, SplitText, Draggable and MorphSVG included.
- **A cross-document view transition's opt-in goes in an inline `<style>` in the head**
  (BaseLayout's `head` slot), as `src/preview/journey/SlideOptIn.astro` does for the redesign's
  menu. Chrome reads it once, as the parser reaches `<body>`; an `@view-transition` in a linked
  stylesheet loses that race whenever the page comes from cache, and the transition is skipped
  with only an unhandled `InvalidStateError` in the console.

## Carousel (`src/components/react/Carousel.tsx`)

The only island, `client:visible` on `/` and `/classic`. `horizontalLoop()` is ported into
`src/scripts/horizontal-loop.ts`; hover tweens the timeline's `timeScale()`. `/classic` keeps
legacy's speeds: 120 px/s, 36 px/s hovered, eased `power2.out` over 0.6 s. `/` passes its own
via the `speed` and `hoverTimeScale` props: 90 px/s, easing to a stop under the mouse (the
author's call). Both give each card its `href`: the island re-renders the cards in the browser,
so an address rewritten in the server HTML alone would not last.

Deliberate, though they look like bugs:

- The server HTML holds 3 cards; the island re-renders to 12 once the loop will run. Copies
  carry `aria-hidden` and `tabIndex={-1}`.
- `overflow-x: auto` until the loop starts, then `hidden`: every card is reachable without JS,
  before hydration and under reduced motion.
- Hover is gated on `pointerType === 'mouse'`: touch fires `pointerenter` with no matching
  `pointerleave`.
- Focus stops the loop outright (`timeScale` 0) so a keyboard user can click a link.
- No drag: `draggable: true` pulls in Draggable and InertiaPlugin (~15 KB gz). Restore it from
  the CodePen linked in `horizontal-loop.ts` if wanted.

Re-check in a real browser after any change; `astro check` proves nothing about motion.

## Content: work (`src/content/work/*.md`)

- A zod-validated collection: a new project is a new file; never hardcode project cards.
- `getWork()` sorts by `order` (`year` only breaks ties) and drives `/work` and the home
  carousel (`getFeaturedWork()`).
- `year` is the first year; `endYear` makes a range, formatted only by `formatYears()` in
  `src/lib/content.ts`; zod rejects an `endYear` not after `year`.
- `/work` shows `company`, falling back to `role` (`open-source` relies on that); the detail
  page shows both.
- `current: true` marks work still in flight: `/work` groups it under "Currently building", the
  rest under "Previously" (an empty group drops out); the detail page and carousel card show a
  "Current" badge. The field is named for the badge's word: rename both or neither. Not
  "Ongoing" (it hints at unfinished work), not "Live" (`bms-platform` is live but not current).
- The detail page's badge sits beside the back link, outside the `<h1>` (SplitText splits it).
  Rows are `WorkRow.astro`, an `h3` under the group `h2`s; the last row's border is on the
  `<li>` in `work/index.astro`, as the row has its own style scope.
- Keep `summary` well under its 180-character cap; past about seven `stack` chips the carousel
  cards grow, and all stretch to match.
- **Content follows the author's CV**, one entry per project, not per employer. Spring Boot
  belongs to the Singapore BMS work and Kafka appears nowhere: add neither to `alliance-bank` or
  `bank-negara`. The years are the author's: the cloud data platform (2026) does not predate the
  AI agent (2025–2026), and `bank-negara` (2022) came before `alliance-bank` (2023).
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

- The components own those two headings; an entry using them must not write the same sections in
  its body.
- Quote what YAML would retype: `value: "10"`, `"Yes"`.
- Only `p`, `h2`, `ul` and links are styled inside `.page__body`.
- `chat` stays user-level: what someone types and what comes back, made-up numbers labelled as
  such, never how the answer is produced.

### Showcase layout (`ai-agent-bms`, `cloud-data-platform`)

An entry with a `showcase` object renders through `WorkShowcase.astro`, not the standard
article; zod checks every field. Only the author's own work is open by default: the first view
(summary, role, "What I did" from the body, a grouped "Stack"), then either "Agents I built"
(`showcase.agents`, cards in `WorkAgentDemo.astro`) or "What I built" (`showcase.built`: a
"Where it fits" picture and a numbered "My part" flow, in `WorkPicture`, `WorkSteps`,
`WorkShow`, `WorkGraphDemo`). The whole team project is a `<details>` below
(`showcase.platform`), the author's items badged "Mine" or "Shared". `site` draws a "Visit
aibe.now ↗" button under the role line. The two pages link to each other.

- **Check every claim and "Mine" badge against the work repo's history first**; keep that
  evidence out of this repo. Being the top committer on something is not "most of it".
- **Every example shows something the product really does, with made-up data.** Check the
  agent's own tools before writing a chat (what a list shows, what an action needs first, what
  it always asks for). One made-up building across every card and step; generic names only,
  never real zone, room or office names, even generic-looking ones.
- **One figure each, the author's choice:** "1000+ questions a month" and "2B+ sensor readings".
  No building or vendor counts.
- Card headings: two words at most. The stack is grouped under plain-English labels, not
  explained. "What I built" is in everyday words for a reader who knows nothing about buildings;
  the standard's codes appear only in the model tree.
- WhatsApp chats have no quick-reply buttons (that channel cannot send them) and use WhatsApp's
  own colours at the author's request, the site's one exception to the token rule; the web
  version uses the tokens.
- The chat and example switches are radio inputs and `:has()`, no script; each radio group needs
  a page-unique name (`uid`). A card's chats share one grid cell, the others
  `visibility: hidden`, so switching never moves the page.
- Use animation longhands for the chat entrance: the minifier turned a shorthand with no name
  into `animation: none`.
- Join numbers in a message with no-break spaces; put a word joiner (U+2060) after a range dash.
  WhatsApp times are generated ending at 9:41, so an example must not mention a later hour.
- The data platform's step 1 examples live on `example.com` (zod enforces it), and their JSON
  must parse. Its graph has the shape of the author's real graph with made-up names: add to it
  only by taking something away, and re-check it for overlaps at 1280, 1024, 768, 390 and 360px.
- Labels on the band are `fg-muted` (`fg-meta` is only 4.85:1 on `band`).
- The first view fits "What I did" on 1280×800 and 390×844 screens; re-measure after changing
  anything above it.
- Notes about an entry go in YAML comments in its frontmatter.
- Testing quirks: a `:has()` change shows on the frame after a key press; content in a closed
  `<details>` keeps the previous theme's colours in `getComputedStyle` until opened.

## Content: travel (`src/content/trips/*.md`)

- One file per trip, on the `/about/travel` timeline and at `/about/travel/<id>`.
  `src/content/sections/travel.md` is the essay under the timeline.
- **Dates are quoted strings carrying their precision:** `'2024'`, `'2024-10'` or
  `'2024-10-15'`. Unquoted, YAML makes a `Date`: a day early west of Greenwich, and unable to
  say "October 2024". `formatTripDates()` and `tripDays()` in `src/lib/content.ts` are the only
  formatters; neither invents a day.
- Sorted by `start`, newest first; no `order` field, on purpose. A `summary` must not open with
  a duration.
- Two cities on one trip are one entry (`Taichung & Taipei`, `Guangzhou & Shenzhen`,
  `Seoul & Busan`). A country works as a slug only while one trip goes there.
- `public/globe/visited.json` ids are trip ids and must match `src/content/trips/*.md`
  filenames. A trip to two distant cities carries the second outline under `more` (Seoul &
  Busan).
- A trail belongs to the trip whose dates contain it: `walkedOn()` in `src/lib/content.ts`
  derives it at the trip's precision; nothing declares it. A trail inside two trips fails the
  build (two trips overlap).
- The timeline draws one dot per year, not per trip; its geometry (`--rail`, `--dot-radius`,
  `--dot-top`) is declared once on `.timeline` in `TravelContent.astro` and inherited by
  `TripEntry.astro`.
- Day headings (`### Day 3 — Sun 5 Nov`) are generated from the dates and pasted in: correct the
  dates, correct the headings.
- Photos go in `src/assets/travel/<id>/`, never `public/` (see the README there). A `cover`
  needs `coverAlt`; every gallery photo needs an `alt`, which is also its caption.
- **Trip photos:** `tripPhotos()` in `src/lib/content.ts` takes the frontmatter `cover`, else
  `src/assets/travel/<id>/cover.*`. Only `cover.*` is matched, because `import.meta.glob`
  publishes every file it matches and an undrawn one ships whole, GPS data included. A folder
  naming no trip fails the build; two covers in one folder is an error. The originals in the
  repo keep their GPS data.
- **`highlights` are seeded guesses** (the obvious landmarks), not a record of where the author
  went; each file says so. Do not clear them without replacing them.
- **All nine trips are Claude-scaffolded drafts** (dates and empty day headings, nothing about
  the trips themselves); writing them is the author's job. The essay's paragraph on trips
  starting on a Friday rests on the known dates: re-check it when the three month-precision
  trips get their days.

### Adding a trip

1. `src/content/trips/<id>.md`: copy a sibling, quote the dates, generate the day headings.
2. Its footprint: `node scripts/build-footprint.mjs <urban-areas.geojson> <id> <lon,lat> …`, one
   point per city (see `public/globe/README.md`). Without one the trip is on the list but not
   the map.
3. `src/content/sections/travel.md`: its summary counts the trips and the essay counts their
   weekdays, by hand.
4. A photo, when there is one: `src/assets/travel/<id>/cover.jpg`, with nothing to edit.

### Adding a trail

Routes come from Strava via the claude.ai Strava connector (`mcp__claude_ai_Strava__*`), fetched
only when the author asks and only for activities they name; their everyday runs never go on the
site. Nothing in the build or on the page talks to Strava. Without the connector tools, stop and
say so.

1. Find the activity with `search_activities` or `list_activities` around its date, **without
   `use_preferred_units`**, so figures come back raw SI. Match on the id
   (`strava.com/activities/<id>`) and write that one activity object to a scratch file.
2. `get_activity_streams` with `time`, `location`, `altitude` and `heart_rate` (plus `watts` for
   a run) and **no `resolution`**. The harness saves the large response to a file; pass the file
   on without reading it in.
3. `node scripts/save-strava-trail.mjs <activity.json> <streams-file> <hike|run>` writes
   `~/Downloads/gpx/<folder>/<stem>.json`, outside the repo because it is the whole recording,
   heart rate included; `--stem` names it. The script refuses a preferred-units summary, streams
   from another activity, and any path inside the repo.
4. A name without the `<place>, <region…> <activity>` shape (the runs) needs an entry in
   `OVERRIDES` in `scripts/build-trails.mjs`.
5. `node scripts/build-trails.mjs`, then `npm run build && npm run links`, then look at the map
   on preview. Kind, climb class, trip nesting and the panel outline all follow from the
   manifest.

- **Distance, climb, moving and elapsed time are Strava's summary figures, copied** (Strava's
  totals are not sums of its own points). Date and clock come from `start_local`; descent,
  elevation range, shape and point count from the points.
- **A build never drops a route on its own:** if a manifest route's source file is missing on
  this machine, it lists the ids and writes nothing. To take a route off at the author's
  request: `node scripts/build-trails.mjs --remove <id>`.
- A Strava Walk builds as a hike. A GPX export in `hike/` or `run/` still works as a fallback,
  with two known-wrong rules: moving time undercounts a steep climb, and the clock is estimated
  from longitude (an hour early in Malaysia and Sichuan).
- Keep the per-point seconds: phone photos are meant to find their place on a route by time.

## Content: investing (`src/data/investing.json`, `src/data/moomoo.json`)

- The author's eToro and Moomoo accounts, each written by a script run by hand, **only when the
  author asks**; never edit either file. Nothing in the build or on the page talks to eToro or
  Moomoo.
- **No Moomoo price, quantity, amount of money, cash or account number in the repo or on a
  page:** dates and percentages only. eToro publishes its purchase prices, so that history shows
  them.
- The classic page draws eToro alone. The redesign's draws both (`src/preview/journey/investing/`): a
  pill a year, then a card an account, which opens what is held there.
- Both accounts go through the same parts, so a change to a graph reaches both. eToro's graphs
  and purchase history are settled (the author's call, 16 Dec 2026): leave them as they are when
  working on Moomoo's.
- On the redesign no words say what the figures show, such as "14 holdings, +7%" (the author's
  call): each platform says only since when.

### Refreshing the eToro record

`node scripts/fetch-etoro.mjs`; the profile is public, so there is no login.

### Refreshing the Moomoo portfolio

With moomoo OpenD open and logged in on this machine:

```bash
~/.venvs/moomoo/Scripts/python scripts/fetch-moomoo.py
```

Then `npm run build && npm run links`, and look at `/about/investing`.

- **Read only.** Never add a call to `unlock_trade`, or one that places, changes or cancels an
  order, and never ask for the trading password.
- The whole answers stay outside the repo, in `~/Downloads/moomoo/`. Keep the newest: without
  it the next run asks for two years of cash flows again, a day at a time.
- It stops rather than guess, and says what to do. A new holding needs a short name in the
  script's `NAMES` and a sector in `SECTOR_OF` (`moomoo.ts`).
- Moomoo gives no yearly returns: the script works them out from the trades and cash flows,
  time-weighted as eToro's are. A holding's return is against the average price paid.

## The travel map (`/about/travel`)

Its rules are in [.claude/rules/travel-map.md](.claude/rules/travel-map.md): views, loading,
files, engine traps, colour, data, the author's decisions, implementation notes, what is known
and left alone, and how to measure the map. They load when Claude opens a file their `paths:`
list names (the map and timeline code and data, the two travel index pages, the travel essay,
the trail scripts), not through a search, a diff or a script run. So read the file yourself
before map work that opens none of those: running the trail scripts ("Adding a trail"),
restyling the preview's map in `pages.css`, changing a theme token, or checking, auditing or
measuring a travel page in a browser. New map rules go there, not here.

## Legacy (`legacy/`)

Bugs the CRA app shipped and the rebuild fixed; do not re-report them: header dropdown anchors
to IDs that never existed (routes now); document links that 404'd under the old base path (the
site is served from a domain root now); `smoothTouch`, not a Lenis option (`smooth-scroll.ts`
keeps touch native on purpose); `reportWebVitals()` called with no argument; four dependencies
nothing imported.

## Conventions

`AGENTS.md` describes the pre-rebuild CRA app and is out of date (REBUILD §10 rewrites it in
phase 6); only its commit advice applies: short imperative subjects, one logical change per
commit. There are no tests.
