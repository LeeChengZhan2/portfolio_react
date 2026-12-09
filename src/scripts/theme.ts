/**
 * The theme control: light or dark, stored under `theme` ("dark" | "light").
 *
 * Light is Soft gray, the site's one light palette since Classic was removed
 * on 9 Dec 2026, so there is nothing else to choose. The OS is deliberately
 * not consulted: light is the default, and it changes only when the toggle is
 * pressed.
 *
 * The initial paint is NOT decided here. BaseLayout's inline head script
 * applies the stored choice before first paint, because anything
 * module-loaded runs after paint and would flash the wrong theme. This file
 * handles the clicks, and corrects the ARIA state the static markup could not
 * know at build time.
 *
 * A delegated listener rather than a React island, for the same reason copy.ts
 * is one: the toggle lives in the header, the header is on every page, and a
 * single island there would pull the ~55 KB React runtime onto all of them.
 * See CLAUDE.md § Islands. Any element with `data-theme-toggle` is a toggle:
 * the site header's and the /preview menu's.
 */

const THEME_KEY = "theme";

const root = document.documentElement;

/** localStorage throws outright in some privacy modes. Nothing here is
 *  important enough to take the page down with it. */
function store(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // The control still works for this page view; it just is not remembered.
  }
}

/** `.dark` is the only dark class — see the comment in global.css. */
function isDark(): boolean {
  return root.classList.contains("dark");
}

/** Announces the current theme on every toggle button. */
function syncToggles(dark: boolean): void {
  for (const button of document.querySelectorAll<HTMLElement>("[data-theme-toggle]")) {
    button.setAttribute("aria-pressed", String(dark));
    button.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
  }
}

/**
 * The browser-chrome colour, read back off the resolved page rather than kept
 * here as a second copy of the page colours in global.css, which would be
 * wrong the first time a hex changed there.
 */
function syncThemeColor(): void {
  const bg = getComputedStyle(root).getPropertyValue("--color-bg").trim();
  if (bg) document.getElementById("theme-color")?.setAttribute("content", bg);
}

function applyDark(dark: boolean): void {
  root.classList.toggle("dark", dark);
  syncToggles(dark);
  syncThemeColor();
}

// Announce what the page is already showing. The markup ships the light
// wording, so without this a visitor who stored dark would be told the
// opposite of what they are looking at.
syncToggles(isDark());
syncThemeColor();

document.addEventListener("click", (event) => {
  const toggle = (event.target as HTMLElement | null)?.closest("[data-theme-toggle]");
  if (!toggle) return;
  const dark = !isDark();
  applyDark(dark);
  store(THEME_KEY, dark ? "dark" : "light");
});

// A module, not a script: with no import or export, TypeScript puts these
// names in the global scope, where `root` collides with other scripts'.
export {};
