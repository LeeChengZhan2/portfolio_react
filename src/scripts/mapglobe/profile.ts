/**
 * A recorded route's profile — the recording resampled by distance at build
 * time (scripts/build-trails.mjs) and fetched once per route, the first time
 * the showcase draws that route's elevation chart or flies it.
 *
 * This was the head of detail.ts, the original MapLibre section's five-view
 * route card. That section was removed on 2 Dec 2026 and the card went with
 * it; the type and the loader are all the showcase ever read from it.
 */

/**
 * `public/globe/trails/<id>.profile.json`, exactly as the build script writes
 * it. Samples are `[lon, lat, ele, seconds-from-start, hr]` every `step`
 * metres along the FULL recording, ending on its last fix. Splits are
 * `[seconds, ascent, descent, metres]` per kilometre, the last usually short.
 */
export interface TrailProfile {
  step: number;
  samples: [number, number, number | null, number | null, number | null][];
  splits: [number, number, number, number][];
  /** [mean, max] beats per minute, or null when the recording carried none. */
  hr: [number, number] | null;
  /** [mean, max] watts. The runs have it; the hikes do not. */
  power: [number, number] | null;
}

const DATA_BASE = '/globe';

const profiles = new Map<string, Promise<TrailProfile>>();

export function loadProfile(id: string): Promise<TrailProfile> {
  const cached = profiles.get(id);
  if (cached) return cached;
  const pending = fetch(`${DATA_BASE}/trails/${id}.profile.json`).then((r) => {
    if (!r.ok) throw new Error(`${r.status} fetching the ${id} profile`);
    return r.json() as Promise<TrailProfile>;
  });
  // A failed fetch is not cached, so the next ask tries again.
  pending.catch(() => profiles.delete(id));
  profiles.set(id, pending);
  return pending;
}
