/**
 * View toggle for the travel timeline.
 *
 * Two views over identical markup: `gallery` (one wide photo per trip, caption
 * underneath) and `compact` (thumbnail left, text right, a hairline between
 * entries). A page that passes TravelContent a map gets a third, `map`, which
 * shows the map in the timeline's place — and makes it the default (2 Dec 2026,
 * author's request: three views, one at a time, the map first). Only
 * /about/travel-preview has one; elsewhere gallery is the default.
 *
 * Nothing is re-rendered; the only thing that changes is a class on <html> —
 * `trips-map` or `trips-compact`, or neither for gallery — and CSS does the
 * rest. The class goes on <html>, not on the list, so the inline head script on
 * the travel page can set it before first paint. A stored `compact` preference
 * applied after paint would show the gallery and then collapse it.
 *
 * A delegated listener rather than a React island — same reasoning as theme.ts
 * and copy.ts. This one is on a single leaf page, so an island would be
 * *allowed* by the rule in CLAUDE.md; it would still be 55.9 KB of React to
 * toggle one class. See CLAUDE.md § Islands.
 */

import { ScrollTrigger } from "gsap/ScrollTrigger";

type View = "map" | "gallery" | "compact";

const STORAGE_KEY = "trips-view";

const root = document.documentElement;

/**
 * The view showing, read off <html>. A page without a map never has
 * `trips-map` set — its head script only knows `compact` — so a `map` stored
 * on the preview page reads as gallery there, as it should: that page has no
 * map to show.
 */
function currentView(): View {
  if (root.classList.contains("trips-map")) return "map";
  if (root.classList.contains("trips-compact")) return "compact";
  return "gallery";
}

/** Marks the button for the view currently showing. */
function syncButtons(view: View): void {
  for (const button of document.querySelectorAll<HTMLElement>("[data-trips-view]")) {
    button.setAttribute("aria-pressed", String(button.dataset.tripsView === view));
  }
}

// The markup ships the default as the pressed one, because a static build
// cannot know what the visitor stored. Correct it before any interaction.
syncButtons(currentView());

document.addEventListener("click", (event) => {
  const button = (event.target as HTMLElement | null)?.closest<HTMLElement>("[data-trips-view]");
  if (!button) return;

  const view = button.dataset.tripsView as View;
  root.classList.toggle("trips-map", view === "map");
  root.classList.toggle("trips-compact", view === "compact");
  syncButtons(view);

  // Not optional. Switching views changes the page height by thousands of
  // pixels (6657px → 3878px between the two layouts, measured), and every
  // ScrollTrigger from reveal.ts is still holding the start position it
  // computed against the old layout. Without this, entries below the fold are
  // stranded at opacity 0 — and the last one never appears at all, because its
  // trigger now sits past the bottom of the shortened page. The map view moves
  // the essay below it just as far.
  //
  // rAF first so the browser has applied the new layout before ScrollTrigger
  // measures it. Triggers that already fired are `once: true` and have killed
  // themselves, so refreshing cannot re-hide anything.
  requestAnimationFrame(() => ScrollTrigger.refresh());

  try {
    localStorage.setItem(STORAGE_KEY, view);
  } catch {
    // Private browsing can refuse writes. The toggle still works for this page
    // view; it just will not be remembered on the next one.
  }
});
