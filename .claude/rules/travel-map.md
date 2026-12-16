---
paths:
  - "src/components/astro/MapShowcase.astro"
  - "src/components/astro/TravelContent.astro"
  - "src/components/astro/TripEntry.astro"
  - "src/components/astro/TripsViewToggle.astro"
  - "src/scripts/mapglobe/**/*"
  - "src/scripts/globe/**/*"
  - "src/scripts/trips-view.ts"
  - "src/pages/about/travel/index.astro"
  - "src/pages/classic/about/travel/index.astro"
  - "src/content/sections/travel.md"
  - "src/data/trails.json"
  - "public/globe/**/*"
  - "scripts/build-atlas.mjs"
  - "scripts/build-footprint.mjs"
  - "scripts/build-land.mjs"
  - "scripts/build-trails.mjs"
  - "scripts/save-strava-trail.mjs"
---

# The travel map (`/about/travel` and `/classic/about/travel`)

## Views

- The timeline has three views, **Map** (the default), Gallery and Compact, one at a time, each
  a class on `<html>` (`trips-map`, `trips-compact`, neither for Gallery) so the first painted
  frame is right. The page's `is:inline` head script (through BaseLayout's
  `<slot name="head" />`) sets `trips-map` unless `localStorage` `trips-view` holds `gallery` or
  `compact`.
- Gallery and Compact are one DOM; Compact is overrides keyed off `html.trips-compact`, so they
  cannot drift.
- `TravelContent.astro` is the page body. The map goes in its `map` slot, inside the timeline's
  section; the switch (`TripsViewToggle.astro`) offers Map only when that slot is filled. No JS:
  the list, no map, no switch.
- **`trips-view.ts` must call `ScrollTrigger.refresh()` (in a rAF) after every switch:** the
  page height changes by thousands of pixels; without it, reveals below the fold stay hidden and
  the last never appears. Triggers are `once: true`, so a refresh cannot re-hide anything.

## Loading

- Not an island: `src/scripts/mapglobe/showcase.ts`, an `IntersectionObserver`
  (`rootMargin: 600px`), dynamically imports `showcase-app.ts`, which imports the engine. A map
  in a hidden view never intersects, so Gallery and Compact readers never download it.
- `engine.ts` imports `maplibre-gl.css`, which Astro hoists into a render-blocking `<link>` on
  `/about/travel`: the one part of MapLibre not deferred.
- **Relief is on by default**, so the Map view fetches DEM tiles from Mapterhorn, the only third
  party, on arrival. Defaults are written once, in the markup: the app reads its starting layers
  off the switches.
- The app repaints on an `<html>` class change only when `dark` or a `theme-*` class changed: a
  view change is not a theme change, and a repaint re-drapes terrain, which flashes.
- Put away mid-tour or mid-flight, the map stops (`interrupt()`); put away while loading, it
  owes a home camera (`homeOwed`), because a hidden stage measures nothing.

## Files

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

## Engine traps

The engine's comments have the detail. These bite hardest:

- **The style has no `glyphs` key: omitted, not `undefined`.** MapLibre checks the key's
  presence, so `undefined` throws inside `_load` and `load` never fires (a silent hang). Labels
  are HTML markers: no symbol layer, no glyph server. `load` races a 15 s timeout;
  `map.on('error')` logs to the console (MapLibre reports failures as events), filtering
  Mapterhorn's expected 404s (its pyramid has no tiles over open ocean).
- **`setWorkerUrl()` runs at module scope, the worker imported as `?worker&url`.** Plain `?url`
  does not bundle the worker's sibling module. Without `setWorkerUrl()` the worker resolves
  beside the hashed chunk and fails silently in production.
- **Named imports from `maplibre-gl`**; v6 has no default export.
- **The DEM source is `{ type: 'raster-dem', url: DEM_URL }`, nothing more:** Mapterhorn's
  TileJSON declares `tileSize: 512` and `encoding: terrarium`; overriding `tileSize` turns
  elevation into noise.
- **A source is fetched when added**, not when a layer using it shows: `ensureHillshade()` and
  `ensureTerrainSource()` add them on first use, and each layer's data loads the first time it
  is switched on (`ensureData`).
- **Projection and terrain order:** mercator before `setTerrain`; `setTerrain(null)` before
  switching back to the globe. Terrain attaches when the camera settles
  (`attachTerrainWhenSettled`). The trails overview stays on the globe without a mesh; only a
  single route is mercator with terrain.
- **A theme change on draped terrain needs the terrain detached and re-attached after
  `once('idle')`:** `setPaintProperty` does not invalidate the drape, and the same tick or the
  next `render` is too early.
- **Hillshade shadows mix toward black and highlights toward white**, not toward `fg`, which is
  light in dark mode and would invert the relief.
- `sky`, `horizon` and `fog` take the ground colour with `atmosphere-blend` 0, so the globe sits
  on the page instead of floating in space.
- **On a globe, a camera `offset` turns the earth; only `padding` moves the sphere.** The home
  view pads by the panel's width. Padding persists and `fitBounds` frames inside it: call
  `clearPadding()` before every engine fit and every way into Terrain.
- **Fits are flat:** `cameraForBounds` ignores terrain and pitch, framing at sea level. A single
  route's fit is capped at `TRACK_MAX_ZOOM` (`DEM_MAX_ZOOM + 1.5`), which sets where the camera
  lands, not how close the reader may zoom.
- **HTML markers:** add classes with `classList`, never by assigning `className` (MapLibre's own
  class carries `position: absolute`); offset with `translate`, never `transform` (MapLibre
  rewrites it every frame); fade with `filter`, never `opacity` (MapLibre writes opacity inline
  to hide markers behind the globe). `opacityWhenCovered: '0'`, so a hidden label cannot take a
  slot or a click. Labels take `pointer-events: none` and `display: block`.
- **Collisions:** `declutter()` runs every render: reserved controls first, then cards by
  priority, nearest the frame's centre first. Below `NUDGE_MIN_ZOOM` (10) colliding cards merge
  into one card naming both, absorbing greedily on the members' own boxes (single linkage
  chained most of Asia into a few cards). From z10 a card steps a box-height clear instead,
  unless the two anchors are under `NUDGE_MIN_APART` (9px, the start dot's diameter) apart.
  Check pixel thresholds with `map.project` in the real pitched frame, never from metres.
- **Reserved controls:** an element with `data-mapglobe-reserve` under `reserveRoot` keeps cards
  off itself and is cleared by `framePadding()`, each box on its cheaper axis; a box not
  overlapping the map is ignored. The panel reserves a full-height column whatever it holds, so
  fits do not jump when the filter hides a row.
- **A flyover calls `setQuiet(true)`, taking every label off the map:** each per-frame `jumpTo`
  fires `moveend`, which MapLibre answers with a GPU `readPixels` per marker (67 stalls a frame
  with 18 labels).
- MapLibre resizes itself with its container (it keeps a `ResizeObserver`), so a CSS layout
  change needs no engine call.
- **The wheel:** a plain wheel scrolls the page; Ctrl or ⌘ + wheel, and a trackpad pinch, zoom
  the map. A capture listener on the container switches MapLibre's scroll zoom on or off before
  MapLibre sees the event, so a plain wheel bubbles on to Lenis. A zooming wheel also sets
  `data-lenis-prevent` (Lenis skips Ctrl but not ⌘). In full screen a plain wheel zooms.
  MapLibre's `cooperativeGestures` is not used: its other half changes touch, a separate
  decision.

## Colour

- **No map colour is chosen.** `palette.ts` steps a fixed OKLab distance from the ground behind
  the map toward `--color-fg`: sea 0.10, land 0.20, boundary 0.36, coast 0.50. It works in every
  theme and inverts in dark by itself. The ground is the canvas's first painted ancestor
  (`groundColour()`).
- The one underived colour is `--color-accent`: visited footprints and the selected route.
  `palette.ts` reads it and `--color-fg` off the map's own element, not `<html>`, so a page can
  set them for the map alone (the preview gives it its cobalt).
- Trail kinds have their own colours, scoped to the showcase as `--mapglobe-kind-*` on `.xp`
  (light `#ad390a` / `#166534` / `#7e22ce`, dark `#fb923c` / `#4ade80` / `#c084fc`), measured at
  3:1 on the derived land and 4.5:1 on a panel. The engine reads them in `kindPaint()`, falling
  back to the accent without them. They always come with a sign per kind, never instead of one.
- Labels (the author's ladder): trip cards `fg`, bold, boxed; peaks `fg-body`; countries and
  cities `fg-meta` behind a six-deep `--color-bg` text-shadow halo. The halo is load-bearing
  (`fg-meta` is under 3:1 on bare land); `fg-faint` never appears on a label.

## Data

- Footprints are Natural Earth built-up areas, not administrative boundaries: Tokyo's is about
  8.6 times Tokyo Metropolis and does not match Google's dotted line. Changing that means
  choosing between admin boundaries, a sharper built-up layer, or the places actually visited.
- The land fill comes from `land-polygons.json`, the coastline from `land.json`: the polygon
  file closes Antarctica along the pole, an edge that must not be stroked. Antarctica still
  loses a wedge at the pole to MapLibre's globe triangulation; dropping it from the fill would
  fix that, an appearance decision not yet taken.
- **Heart rate ships, by the author's decision** ("public in Strava also"): `build-trails.mjs`
  writes `hr`, and `power` on runs, into every public `*.profile.json`, though nothing draws it.
  Stopping means removing those lines and rebuilding, which needs the source recordings.
- A profile is resampled by distance from the full recording, separately from the drawn line
  (simplified by shape, which drops a summit on a straight stretch). The recording's true top
  and bottom are pinned into the nearest sample, so the chart agrees with the printed range.

## The showcase: the author's decisions

Each was an explicit call; do not revert one unasked.

- **One map, two views, no tabs:** Globe (engine mode `combined`, flat: trips and trails) and
  Terrain (mode `terrain`, the app's view `'survey'`: every route grouped by area, pitched, with
  relief). A trip opens only on the Globe and a trail only on the Terrain, never one the reader
  did not pick. The breadcrumb (`Earth › …`, `All trails › …`) is the way back.
- **The panel is on the left** (`min(25rem, 32%)`), above the map on a phone; the globe is
  centred in the space to its right. Nobody asked for the globe to move, and moving it was
  reverted at once.
- **No titles, dates or counts where a glance lands:** "Trips" and "Trails" exist only as
  screen-reader headings; map cards show the name alone.
- **One handwritten line per face, set alike:** "Pick a memory to fly there." just above the
  photo and "Pick a trail to fly down to it." at the top of the Terrain face, in Caveat Medium
  at 1.23rem in `fg`.
- **The Globe face shows one photo at a time** (4:3, the column's width), cross-fading every 6.5
  s, with a progress bar, previous/pause/next, then the country and the place; no summary. The
  timing is CSS (`animationend` turns it); it pauses for a set of reasons (`holds`): hover,
  keyboard focus, the pause button, an open trip, the Terrain view, off screen, a hidden tab, a
  pointed card. It never plays on its own under reduced motion. Trips with photos come first,
  newest first; the rest show a hatched "Photo to come".
- **The Terrain face shows a tile per route, drawn as its outline**, in a row per kind under its
  sign.
- **Three kinds of trail:** a hike gaining 400 m or more is a climb. `CLIMB_ASCENT_M` in
  MapShowcase.astro decides it once and passes it on as `trailKinds`. The signs are drawn once
  in `KIND_ICON` and painted as CSS masks from `--xp-icon-*`, in `CanvasText` under forced
  colours.
- **Relief is one gentle strength** (a 45° sun, `standard` method, the `globe` row of `SHADE`);
  stronger settings were rejected as too obvious, and darker still reads as a satellite render.
- **"Filter trails"** on the Terrain view (Climbs, Hikes, Runs) filters map and panel together
  (`setTrailFilter` re-lays out the overview). With no trail open the page re-frames to what is
  shown; the last kind on is locked; the Globe always shows every trail.
- **Pointing links the halves** (`spot()` in showcase-app.ts): a tile or the photo lights its
  card and fades the others; a card lights its tile or brings its photo up. Mouse, pen and focus
  only, not touch. Area and merged cards list their members in `data-mapglobe-members`.
- **The chronology is the author's own and hidden by design:** it slides up only when an idle
  mouse reaches the frame's bottom 24px; never for keyboard or touch, never on a phone, and
  nothing on the page mentions it. Its play button is the only way to start the tour.
- **Tour:** the trips oldest first, flying to each with a caption; End leaves the reader at that
  trip. Reduced motion waits for Next.
- **Flyover:** from a trail's panel, with pause, 1×/2×/4×, scrub and Re-centre; any gesture on
  the map pauses it. No flyover under reduced motion.
- **Zoom hint** ("Hold Ctrl and scroll to zoom the map", ⌘ on a Mac): permanent, bottom right,
  6px above the credit and moving with it; hidden in full screen, during a flyover, without
  hover and on a phone. Map chrome goes in a corner, never over the earth; a pop-up over the
  globe, the top right and the bottom left were all rejected.
- **Rejected panel designs, not to retry:** slogans ("Places I've been."), the titles
  "Trips"/"Trails", a wordless sheet, a collage, a grid of photos at any size, footprint
  drawings instead of photos, highlight chips, and the line set in the site's sans.

## Showcase implementation notes

- Elements built in script need `:global(…)` under `.xp` (Astro's scope attribute is only on the
  file's own markup). `.xp [hidden] { display: none !important }` settles the `hidden` trap for
  the section.
- MapShowcase.astro has no `@apply`; every rule is a plain declaration on the tokens.
- **Caveat Medium is the site's only web font**, on this page only:
  `src/assets/fonts/caveat-500.woff2`, served from this site (no Google request), cut to English
  text with a `unicode-range` (44.5 KB; Caveat's alternate letterforms make that the floor), not
  preloaded. SIL OFL 1.1, noted over the `@font-face`; no licence file in `src/`, which Tailwind
  scans. To re-cut it, ask the Google Fonts CSS2 API for `family=Caveat:wght@500` with `text=`
  set to printable ASCII plus `·–—‘’“”…` and a no-break space, sending a browser User-Agent so
  it answers in woff2.

## Known and left alone

- **The essay under the timeline reads as if the list is above it** ("Why the list looks like
  this"); in the Map view it is not. The author's prose.
- **On a phone one finger moves the globe, not the page.** The fix (two fingers to move the map)
  changes phone handling and waits on the author.
- **The home globe is measured at the map's entrance `scale: 0.985`**, so it lands about 1.5%
  smaller and 5px left of what `homeCamera()` intends. Fixing it moves the default globe; it
  waits on the author.
- **Switching trails inside Terrain frames the second about 285px high**, because the fit starts
  from a drilled camera. The fix belongs in the engine.
- **Flying down to a trail from the globe, the route sits off frame for up to a second** while
  the DEM fills in under a camera framed at sea level. Three measured fixes are worse than the
  bug; do not retry them: attaching terrain at the start of the fly (closes the gap, then
  mis-frames for good), waiting for the map to go quiet before attaching (the DEM requests
  nothing until `setTerrain`), and priming the mesh before flying (cannot be both short and
  sufficient). The real fix is a terrain-aware fit of the engine's own.
- The tour stays on the globe; with relief on, it fetches hillshade tiles at each stop.
- Over flat coast (the three runs) the hillshade shows a hard diagonal seam at a Mapterhorn tile
  boundary: that is the data. A similar edge in the first seconds after entering the overview is
  tiles still arriving.

## Measuring the map

- Read the canvas with an **element screenshot**, never `drawImage` (no `preserveDrawingBuffer`,
  so it reads black). Hide the overlays when counting map pixels.
- **A transient needs `map.project` polled on an interval**; a screenshot costs 100–300 ms.
- **Frame rates:** SwiftShader makes relief look expensive; use the GPU
  (`--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist --headless=new`). On battery
  everything caps at 30 fps; uncap with `--disable-frame-rate-limit --disable-gpu-vsync`. Repeat
  every case in one session.
- Scroll the map's frame into view, not its section (taller than the viewport); below the fold
  `elementFromPoint` returns null and a wheel scrolls the page.
- Playwright's `ctx.route` delays even cached requests, breaking tile sharing between sources.
- `map` is not reachable from the page: add a temporary `window` handle to read the zoom, and
  remove it before committing.
- Chrome reports the handwriting font as "Caveat Medium".
