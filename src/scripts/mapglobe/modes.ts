/**
 * The map's vocabulary — its modes, views, content and layers — in a module of
 * its own, so that importing a value from it does not drag the engine along.
 *
 * This is not tidiness. The engine is reached only through a dynamic
 * `import()`, so MapLibre stays out of the page's eager bundle until the map is
 * a screen away. A single *value* imported statically from `engine.ts` defeats
 * that entirely: Rollup cannot split a module that is also statically
 * reachable, so it hoists the whole engine — MapLibre included — into the page
 * entry and the IntersectionObserver ends up deferring nothing.
 *
 * The build says so out loud when it happens:
 *   [INEFFECTIVE_DYNAMIC_IMPORT] … is dynamically imported … but also
 *   statically imported …, dynamic import will not move module into another chunk.
 *
 * Types are free — they are erased before Rollup ever sees them — so
 * `import type` from `engine.ts` is fine. Values are not. Keep it that way.
 *
 * WHAT IS LEFT (2 Dec 2026). The original MapLibre section — the tab row, the
 * filter chips, the index rail and the route card — was removed at the
 * author's call, and with it everything here that only it read: the order its
 * tabs rendered in, its six layout tabs, the defaults it checked a stored
 * choice against, and its five route views. The engine features only it
 * reached went the same day: `explore` mode and the `survey` view, with
 * TERRAIN_VIEW. What remains is what the engine and the showcase share; see
 * "The engine was stripped" in CLAUDE.md.
 */

/**
 * The engine's modes.
 *
 *   combined   the globe, with the trips and the trails on it behind their
 *              own switches, over the layer filters below. The showcase's Globe.
 *   terrain    the recorded routes on a real elevation surface: every route at
 *              once, then one. The showcase's Terrain. It reaches straight for
 *              DEM tiles, which is the reason it is a separate mode.
 *
 * THE IDS ARE NOT LABELS. The original section's chips read "All", "Trips"
 * and "Trails", and neither of the last two could be an id: a `MapTrip` is one
 * visited city, a `MapTrail` is one recorded route, and `trips` and `trails`
 * are live variables in engine.ts holding exactly those. A mode id that
 * collided with them would read worse than one that does not echo its label.
 */
export type MapMode = 'combined' | 'terrain';

/**
 * What the `combined` mode draws, as two switches.
 *
 * These ARE called `trips` and `trails`, which the note above says a mode id
 * could not be — and the collision does not bite here because these name the
 * content rather than a view of it. `MapContent` is exactly "a trip or a
 * trail".
 */
export type MapContent = 'trips' | 'trails';

/**
 * The showcase's two views, Globe and Terrain. The engine does not see them:
 * the showcase's Globe is `combined` mode and its Terrain is `terrain` mode.
 *
 * `survey` is the Terrain view's id because the engine once had a view axis of
 * its own, `globe` or `survey`, for the original section's Terrain view; the
 * showcase borrowed the ids, and its markup and CSS read `data-view="survey"`.
 * That axis went with the original section on 2 Dec 2026. Leave the id alone
 * even so: `terrain` is a MODE id, and `view === 'terrain'` beside
 * `current === 'terrain'` meaning two different things is how the wrong one
 * gets tested.
 */
export type MapView = 'globe' | 'survey';

/**
 * The optional layers of the globe modes.
 *
 * Order is deliberate: the three that carry the map itself come first, then
 * the two extras. It is also the order label priority runs in — see
 * `loadWater` and friends in engine.ts — so a layer added at the end of this
 * list cannot bury the ones before it.
 *
 * `relief` rather than `terrain`, even though the switch says the shading is
 * terrain. There is already a MODE called `terrain` and it is a completely
 * different thing — routes on a real elevation surface, not a global
 * hillshade — and one identifier meaning both is how the wrong one gets
 * switched.
 */
export const MAP_LAYERS = ['countries', 'cities', 'relief', 'peaks', 'water'] as const;
export type MapLayer = (typeof MAP_LAYERS)[number];
