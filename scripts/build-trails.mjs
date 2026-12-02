/**
 * Turns a folder of recorded routes into the two things the MapLibre earth's
 * `terrain` mode reads:
 *
 *   src/data/trails.json                    the manifest — one entry per route
 *   public/globe/trails/<id>.json           one simplified LineString per route
 *   public/globe/trails/<id>.profile.json   the walk sampled every few dozen
 *                                           metres, plus its per-km splits
 *
 *   node scripts/build-trails.mjs [source-dir] [--remove <id>]…
 *
 * Default source is ~/Downloads/gpx, laid out as `hike/` and `run/`. Nested
 * folders are walked, so hike/CcC/… is found too. The folder kept its name when
 * the fetched files joined the exports in it.
 *
 * TWO KINDS OF SOURCE FILE (30 Nov 2026).
 *
 *   <stem>.json  an activity fetched from Strava through the claude.ai Strava
 *                connector and saved by scripts/save-strava-trail.mjs. The
 *                normal case: all ten routes on the site are fetched.
 *   <stem>.gpx   an exported file. The fallback, for a recording that is not on
 *                Strava, or if the connector is ever lost.
 *
 * A stem with both is read from the JSON, and the log says so. Either way the id
 * is slug(stem) and OVERRIDES is keyed by the stem, so a route keeps its id when
 * its source changes format. The points do not change either: on all ten routes
 * the connector's streams and Strava's GPX export were compared point for point
 * — position, elevation, seconds from the start, heart rate, and power on the
 * runs — and are identical (30 Nov 2026).
 *
 * WHAT A FETCHED FILE GIVES THAT A GPX FILE CANNOT.
 *
 * Strava's own figures. Distance, climb, moving time and elapsed time are copied
 * from the activity's summary and printed as they are, so the page agrees with
 * Strava. They are NOT recomputed from the points, because Strava's headline
 * figures are not sums of its own points: Cape Krathing's distance stream ends
 * at 3.72 km where the headline says 4.12, and Belumut's points add up to
 * 14.50 km — a straight jump of 1.5 km across a 39-minute gap in the recording
 * among them — where the headline says 13.11. Anything summed here would
 * disagree with the figure Strava shows for the same walk.
 *
 * The true local clock. A GPX file has a UTC time on every point and no time
 * zone. The connector gives start_local, the wall clock where the activity
 * started, and seconds from the start on every point, so a fetched route's date
 * and clocks are read off start_local with nothing estimated.
 *
 * Everything else is measured off the points, the same way for both kinds:
 * descent, the elevation range, the shape, the point count, the drawn line, the
 * profile and the splits.
 *
 * WHY THIS IS A BUILD STEP AND NOT A RUNTIME PARSE.
 *
 * A recording is a sample every one to three seconds, with a heart rate on
 * every point — 27,533 points for one afternoon on a hill. A fetched file is
 * about a sixth the size of the GPX export of the same walk: the first ten
 * routes were 5.3 MB of JSON against 32 MB of XML. None of that is drawable: at
 * the zoom a 10 km track fits in, several hundred consecutive samples land on
 * the same pixel. Parsing it in the browser would also mean shipping all of it
 * to do it.
 *
 * TWO DIFFERENT TRACKS, AND THAT IS DELIBERATE. Every figure measured here —
 * descent, elevation range, point count, and for a GPX file distance and ascent
 * too — is measured on the FULL recording, before any simplification. The
 * geometry written out is simplified. So the readout reports what the watch
 * actually recorded while the map draws something a browser can hold, and
 * simplifying harder can never quietly shorten the distance the page claims.
 * Douglas-Peucker on a GPS trace cuts measured distance by a few percent at even
 * a modest tolerance, which is exactly the kind of error nobody ever catches.
 *
 * The geometry is 2D. MapLibre drapes a line layer onto whatever terrain
 * surface is under it, so a per-point elevation would be carried across the
 * network and then ignored. The elevations are read — they are where the
 * descent and the range come from — they are just not shipped WITH THE LINE.
 *
 * THE PROFILE IS A THIRD FILE, NOT MORE COLUMNS ON THE LINE (16 Sep 2026).
 * A route's PROFILE is the recording as a SERIES rather than as a shape. The
 * showcase draws its elevation chart and runs its flyover's clock off it, as
 * the original section's five route-detail views did until that section was
 * removed (2 Dec 2026). A series wants to be sampled by distance rather than by
 * what Douglas-Peucker happened to keep: a 2D simplification drops the top of a
 * climb that lies on a straight path, and a chart drawn from it would miss the
 * summit. So the profile is resampled from the FULL track at a fixed step along
 * it — about 25 to 100 m, chosen so every route lands at a few hundred samples,
 * and stretched a little so it divides the walk exactly — with the elevation
 * and the clock interpolated at each step and the heart rate taken from the
 * nearest fix. It is fetched only when the page needs it, so the line the map
 * draws costs exactly what it did before.
 *
 * ON A FETCHED ROUTE THE PROFILE RUNS TO STRAVA'S DISTANCE (30 Nov 2026). The
 * cumulative distance along the points is scaled to end at Strava's distance
 * before the step is chosen, the samples are taken and the splits are cut. The
 * original section's chart placed each sample at index × step and its splits
 * counted up their own metres, so without this Belumut's chart and splits would
 * have run to 14.5 km under a figure reading 13.1. The scale is one factor for
 * the whole walk: a gap in the recording is shrunk with everything else rather
 * than found and dropped, so the split it falls in can come out long or short.
 *
 * The profile carries heart rate and, for the runs, power. The original
 * section's Effort view drew them; since it went, nothing on the site reads
 * either, but every profile file still ships them publicly. That is the
 * author's decision (2 Dec 2026): the same activities are public on Strava,
 * heart rate included, so the files keep them.
 *
 * The manifest goes in src/data/ rather than public/globe/ because nothing
 * fetches it: the preview page and MapShowcase.astro import it at build time.
 * Only the geometry and the profiles are fetched.
 *
 * A RUN NEVER DROPS A ROUTE ON ITS OWN (30 Nov 2026). A route in the current
 * manifest with no source file here stops the run, listing the missing ids,
 * before anything is written. The source files live on one machine, and a run
 * on a machine holding only some of them must not quietly take the rest off the
 * site. To take a route off on purpose, name it: --remove <id> leaves it out
 * even if its file is still here, and deletes its two generated files.
 */

import { readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, relative } from 'node:path';

function fail(message) {
  console.error(`build-trails: ${message}`);
  process.exit(1);
}

let sourceArg = null;
const REMOVE = new Set();
{
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    const named = /^--remove(?:=(.*))?$/.exec(argv[i]);
    if (named) {
      const id = named[1] ?? argv[++i];
      if (!id) fail('--remove needs a route id');
      REMOVE.add(id);
    } else if (argv[i].startsWith('--')) {
      fail(`unknown option ${argv[i]}`);
    } else if (sourceArg === null) {
      sourceArg = argv[i];
    } else {
      fail(`unexpected argument ${argv[i]}`);
    }
  }
}

const SOURCE = sourceArg ?? join(homedir(), 'Downloads', 'gpx');
const GEOMETRY_DIR = 'public/globe/trails';
const MANIFEST = 'src/data/trails.json';

/**
 * How far a simplified line may stray from the recording, in metres.
 *
 * 4 m is under one GPS fix's own error, so the simplified line stays inside the
 * noise of the thing it is simplifying — there is no real detail left to lose.
 */
const TOLERANCE_M = 4;

/**
 * Coordinate decimals kept. 5 is ~1.1 m at the equator, comfortably finer than
 * the tolerance above, and worth about a third of the file size against the
 * 7 decimals Strava writes.
 */
const PRECISION = 5;

/**
 * Roughly how far apart the profile samples are, in metres, chosen per route
 * so the number of samples stays in a band a 300px chart can use: 25 m for a
 * short hill, 50 m for a half marathon. The step written out is the chosen one
 * stretched to divide the walk exactly — see where it is chosen.
 */
const PROFILE_TARGET = 300;
const PROFILE_STEPS = [25, 50, 75, 100];

/**
 * Speed under which a stretch counts as standing still, in m/s, for a GPX
 * file only — a fetched route takes Strava's moving time. 0.5 m/s is 1.8 km/h,
 * and it was meant to be slower than any walk. It is not: steep, slow climbing
 * falls under it, so this rule counts much of a mountain as standing still.
 * Belumut's GPX file gives 2 h 53 min moving where Strava says 6 h 23 min; the
 * runs agree to within a minute. Left as it is because a GPX file is only the
 * fallback now. A gap over 30 s between fixes is the watch paused and is never
 * moving time, whatever the speed across it works out to.
 */
const MOVING_MPS = 0.5;
const PAUSE_S = 30;

/**
 * A route is an out-and-back when this share of its second half lies within
 * RETRACE_M of its first half; a genuine loop scores far under it. Ends within
 * LOOP_M of each other and no retrace is a loop; everything else is point to
 * point.
 */
const RETRACE_SHARE = 0.6;
const RETRACE_M = 40;
const LOOP_M = 250;

/**
 * Short labels for the picker chips.
 *
 * `nameOf` below derives one from the activity's name, and for the hikes it gets
 * it right — "Belumut, Johor, Malaysia Hike" splits cleanly into a place and a
 * region. The runs do not follow that shape at all ("First Half Marathon
 * Morning Run - Dato Onn"), so those three are named here.
 *
 * Keyed by filename without extension. A file not in this table still builds;
 * it just gets the derived name.
 */
const OVERRIDES = {
  First_Half_Marathon_Morning_Run_Dato_Onn: {
    label: 'Dato Onn',
    place: 'Johor Bahru, Malaysia',
  },
  Iskandar_City_Half_Marathon: { label: 'Iskandar City', place: 'Johor, Malaysia' },
  Kulai_Johor_Half_Marathon_Morning_Run: { label: 'Kulai', place: 'Johor, Malaysia' },
};

/* -------------------------------------------------------------------------- */
/* reading                                                                     */
/* -------------------------------------------------------------------------- */

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(path);
    else if (/\.(?:gpx|json)$/i.test(entry.name)) yield path;
  }
}

/**
 * A regex rather than an XML parser, which is a real trade rather than
 * laziness: this reads 32 MB of a format whose shape is known exactly, in a
 * script run on demand. `trkpt` and `rtept` are both accepted, because a
 * planned route arrives as the latter.
 */
function readPoints(xml) {
  const points = [];
  const re =
    /<(?:trkpt|rtept)[^>]*\blat="([-\d.]+)"[^>]*\blon="([-\d.]+)"[^>]*>([\s\S]*?)<\/(?:trkpt|rtept)>/g;

  for (const m of xml.matchAll(re)) {
    const lat = Number(m[1]);
    const lon = Number(m[2]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const ele = /<ele>([-\d.]+)<\/ele>/.exec(m[3]);
    const time = /<time>([^<]+)<\/time>/.exec(m[3]);
    /* Strava writes a heart rate on every fix and, on the runs, a power
       estimate. Both are read for the profile file and neither reaches the
       line the map draws. */
    const hr = /<gpxtpx:hr>(\d+)<\/gpxtpx:hr>/.exec(m[3]);
    const power = /<power>(\d+)<\/power>/.exec(m[3]);
    points.push({
      lon,
      lat,
      ele: ele ? Number(ele[1]) : null,
      time: time ? time[1] : null,
      hr: hr ? Number(hr[1]) : null,
      power: power ? Number(power[1]) : null,
    });
  }
  return points;
}

const tag = (xml, name) => {
  const m = new RegExp(`<${name}>([^<]*)</${name}>`).exec(xml);
  return m ? m[1].trim() : null;
};

/**
 * Both kinds of file are read into one shape, so everything after this point
 * measures a route without knowing where it came from:
 *
 *   points      [{ lon, lat, ele, sec, hr, power }], where `sec` is seconds
 *               from the start. A GPX point also keeps its UTC `time`.
 *   strava      Strava's summary figures, or null for a GPX file.
 *   startLocal  the local wall clock at the start, or null for a GPX file.
 */
function readGpx(xml) {
  const points = readPoints(xml);
  const origin = Date.parse(points.find((p) => p.time)?.time ?? '');
  for (const p of points) {
    p.sec = p.time && Number.isFinite(origin) ? (Date.parse(p.time) - origin) / 1000 : null;
  }
  return { name: tag(xml, 'name'), type: tag(xml, 'type') ?? '', points, strava: null, startLocal: null };
}

const WALL_CLOCK = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})$/;

/** A file written by scripts/save-strava-trail.mjs — see its header for the format. */
function readStrava(json, path) {
  if (json.source !== 'strava') fail(`${path} is not a file saved by save-strava-trail.mjs`);
  const at = Object.fromEntries((json.columns ?? []).map((name, i) => [name, i]));
  for (const name of ['sec', 'lat', 'lon']) {
    if (at[name] === undefined) fail(`${path} has no ${name} column`);
  }
  const strava = json.strava ?? {};
  for (const key of ['distance_m', 'climb_m', 'moving_s', 'elapsed_s']) {
    if (!Number.isFinite(strava[key])) fail(`${path} has no strava.${key}`);
  }
  if (!WALL_CLOCK.test(json.start_local ?? '')) {
    fail(`${path}: start_local "${json.start_local}" is not a local date and time`);
  }
  if (!Array.isArray(json.points)) fail(`${path} has no points`);
  const column = (row, name) => (at[name] === undefined ? null : (row[at[name]] ?? null));
  const points = json.points.map((row) => ({
    lon: row[at.lon],
    lat: row[at.lat],
    ele: column(row, 'ele'),
    sec: row[at.sec],
    hr: column(row, 'hr'),
    power: column(row, 'watts'),
  }));
  return { name: json.name, type: json.sport ?? '', points, strava, startLocal: json.start_local };
}

/* -------------------------------------------------------------------------- */
/* measuring                                                                   */
/* -------------------------------------------------------------------------- */

const R_EARTH_KM = 6371;

function haversine(a, b) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R_EARTH_KM * Math.asin(Math.sqrt(s));
}

/**
 * Ascent summed off a 3 m threshold. A barometric altimeter wanders a metre or
 * two per sample, so summing every positive tick turns a flat 21 km road run
 * into several hundred metres of climbing. Used for a GPX file's ascent and
 * for the splits; a fetched route's ascent is Strava's climb.
 */
function ascentOf(eles) {
  if (eles.length < 2) return null;
  let total = 0;
  let mark = eles[0];
  for (const e of eles) {
    if (e > mark + 3) {
      total += e - mark;
      mark = e;
    } else if (e < mark) {
      mark = e;
    }
  }
  return Math.round(total);
}

/**
 * Descent, as the mirror of `ascentOf` with its own mark — NOT a change to the
 * ascent rule. The mark here follows every rise immediately and counts a fall
 * once it exceeds 3 m, so a loop that climbs 1,127 m by that rule descends
 * about as much. Strava's summary carries no descent, so a fetched route takes
 * this one too, which is why its climb and descent come from different rules.
 */
function descentOf(eles) {
  if (eles.length < 2) return null;
  let total = 0;
  let mark = eles[0];
  for (const e of eles) {
    if (e < mark - 3) {
      total += mark - e;
      mark = e;
    } else if (e > mark) {
      mark = e;
    }
  }
  return Math.round(total);
}

/**
 * Seconds actually moving, for a GPX file. Summed per pair of fixes from the
 * FULL track, the same source every other figure uses. See MOVING_MPS for why
 * it undercounts a steep climb.
 */
function movingOf(track) {
  let total = 0;
  for (let i = 1; i < track.length; i++) {
    const a = track[i - 1];
    const b = track[i];
    if (a.sec === null || b.sec === null) continue;
    const dt = b.sec - a.sec;
    if (dt <= 0 || dt > PAUSE_S) continue;
    if ((haversine(a, b) * 1000) / dt >= MOVING_MPS) total += dt;
  }
  return Math.round(total);
}

/**
 * Loop, out-and-back, or point to point — from the geometry, so the map's
 * start dot and end ring have a word to go with them.
 *
 * The retrace test hashes the first half of the track into a grid of
 * RETRACE_M cells and asks how many second-half fixes fall in a cell with a
 * first-half fix in it or beside it. It is a coarse test and that is enough:
 * the three answers are a long way apart on every route here.
 */
function shapeOf(track) {
  const mid = Math.floor(track.length / 2);
  const mPerDegLat = 111_320;
  const mPerDegLon = mPerDegLat * Math.cos((track[0].lat * Math.PI) / 180);
  const cell = (p) => [
    Math.floor((p.lon * mPerDegLon) / RETRACE_M),
    Math.floor((p.lat * mPerDegLat) / RETRACE_M),
  ];

  const grid = new Set();
  for (let i = 0; i < mid; i++) grid.add(cell(track[i]).join(','));

  let near = 0;
  for (let i = mid; i < track.length; i++) {
    const [cx, cy] = cell(track[i]);
    let hit = false;
    for (let dx = -1; dx <= 1 && !hit; dx++) {
      for (let dy = -1; dy <= 1 && !hit; dy++) hit = grid.has(`${cx + dx},${cy + dy}`);
    }
    if (hit) near++;
  }
  if (near / (track.length - mid) >= RETRACE_SHARE) return 'out-and-back';
  return haversine(track[0], track.at(-1)) * 1000 < LOOP_M ? 'loop' : 'point-to-point';
}

/** Cumulative distance along the track, in metres, one entry per fix. */
function cumulative(track) {
  const cum = new Array(track.length);
  cum[0] = 0;
  for (let i = 1; i < track.length; i++) {
    cum[i] = cum[i - 1] + haversine(track[i - 1], track[i]) * 1000;
  }
  return cum;
}

/**
 * The track resampled every `step` metres — see the header for why this is a
 * separate file. Each sample is [lon, lat, ele, seconds-from-start, hr], with
 * the position, elevation and clock interpolated inside the fix pair the
 * sample lands in and the heart rate taken from the nearer fix. The last fix
 * is always the last sample, so the profile ends where the walk did.
 *
 * `step` divides the walk into `intervals` equal parts (see where it is
 * chosen), so sample i is at exactly i × step and the last one at the end.
 */
function sampleProfile(track, cum, step, intervals) {
  const secs = (p) => (p.sec === null ? null : Math.round(p.sec));
  const total = cum[cum.length - 1];
  const samples = [];
  let i = 1;

  const lerp = (x, y, t) => (x === null || y === null ? null : Math.round(x + (y - x) * t));

  const at = (d) => {
    while (i < cum.length - 1 && cum[i] < d) i++;
    const a = track[i - 1];
    const b = track[i];
    const span = cum[i] - cum[i - 1];
    const t = span > 0 ? Math.min(1, Math.max(0, (d - cum[i - 1]) / span)) : 0;
    const nearer = t < 0.5 ? a : b;
    return [
      Number((a.lon + (b.lon - a.lon) * t).toFixed(PRECISION)),
      Number((a.lat + (b.lat - a.lat) * t).toFixed(PRECISION)),
      lerp(a.ele, b.ele, t),
      lerp(secs(a), secs(b), t),
      nearer.hr,
    ];
  };

  for (let k = 0; k < intervals; k++) samples.push(at(k * step));
  samples.push(at(total));

  /* Interpolating every `step` metres can miss the top of a climb by a metre
     or two, and the card then says "1,016 m" beside a summary that says
     "1,017 m" — measured from the same recording. So the highest and lowest
     fixes are written over the sample nearest each, elevation only; the
     position and clock stay the sample's own, which is within half a step. */
  const pin = (pick) => {
    let best = -1;
    track.forEach((p, i) => {
      if (p.ele !== null && (best === -1 || pick(p.ele, track[best].ele))) best = i;
    });
    if (best === -1) return;
    const slot = Math.min(samples.length - 1, Math.round(cum[best] / step));
    samples[slot][2] = Math.round(track[best].ele);
  };
  pin((a, b) => a > b);
  pin((a, b) => a < b);
  return samples;
}

/**
 * Per-kilometre splits off the full track: [seconds, ascent, descent, metres].
 * The last one is usually short, and its length is carried so the page can
 * scale its pace rather than print a 500 m "kilometre" as a sprint.
 */
function splitsOf(track, cum) {
  const splits = [];
  let from = 0;
  let next = 1000;
  const time = (p) => p.sec ?? 0;

  const close = (to) => {
    const eles = track.slice(from, to + 1).map((p) => p.ele).filter((e) => e !== null);
    splits.push([
      Math.round(time(track[to]) - time(track[from])),
      eles.length > 1 ? ascentOf(eles) : 0,
      eles.length > 1 ? descentOf(eles) : 0,
      Math.round(cum[to] - cum[from]),
    ]);
    from = to;
  };

  for (let i = 1; i < track.length; i++) {
    if (cum[i] >= next) {
      close(i);
      next += 1000;
    }
  }
  if (from < track.length - 1 && cum[cum.length - 1] - cum[from] > 50) close(track.length - 1);
  return splits;
}

/** [mean, max] of a series, or null when the recording has none of it. */
const stats = (values) =>
  values.length
    ? [Math.round(values.reduce((a, b) => a + b, 0) / values.length), Math.max(...values)]
    : null;

/* -------------------------------------------------------------------------- */
/* simplifying                                                                 */
/* -------------------------------------------------------------------------- */

/**
 * Douglas-Peucker, iterative.
 *
 * Iterative rather than recursive because the input is 27,000 points and the
 * worst case for this algorithm is one stack frame per point.
 *
 * Distances are computed in a local flat projection — degrees of longitude
 * scaled by cos(latitude), both then scaled to metres — which is exact enough
 * over the few kilometres any one of these tracks spans, and avoids a haversine
 * per candidate point per pass.
 */
function simplify(points, toleranceM) {
  if (points.length < 3) return points.slice();

  const mPerDegLat = 111_320;
  const mPerDegLon = mPerDegLat * Math.cos((points[0].lat * Math.PI) / 180);
  const x = points.map((p) => p.lon * mPerDegLon);
  const y = points.map((p) => p.lat * mPerDegLat);

  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;

  const stack = [[0, points.length - 1]];
  const tol2 = toleranceM * toleranceM;

  while (stack.length) {
    const [first, last] = stack.pop();
    if (last - first < 2) continue;

    const ax = x[first];
    const ay = y[first];
    const dx = x[last] - ax;
    const dy = y[last] - ay;
    const len2 = dx * dx + dy * dy;

    let worst = 0;
    let at = -1;

    for (let i = first + 1; i < last; i++) {
      const px = x[i] - ax;
      const py = y[i] - ay;
      /* Distance to the SEGMENT, not to the infinite line through the two
         endpoints. A walk that returns to its own trailhead makes those two
         points nearly coincide, and the infinite line through them is then
         meaningless — the classic way this algorithm mangles a loop. */
      let d2;
      if (len2 === 0) {
        d2 = px * px + py * py;
      } else {
        const t = Math.max(0, Math.min(1, (px * dx + py * dy) / len2));
        const ex = px - t * dx;
        const ey = py - t * dy;
        d2 = ex * ex + ey * ey;
      }
      if (d2 > worst) {
        worst = d2;
        at = i;
      }
    }

    if (worst > tol2 && at > 0) {
      keep[at] = 1;
      stack.push([first, at], [at, last]);
    }
  }

  return points.filter((_, i) => keep[i]);
}

/* -------------------------------------------------------------------------- */
/* naming                                                                      */
/* -------------------------------------------------------------------------- */

/** The words Strava appends to the place. Stripped so a chip reads as a place
    rather than as a sentence about an afternoon. */
const ACTIVITY_WORDS =
  /\s+(?:Morning|Afternoon|Evening|Night|Lunch)?\s*(?:Hike|Hiking|Run|Running|Walk|Trail Run)$/i;

/**
 * "Lamasi - Muluozi, Changping Valley, Chuanxi, China Hike"
 *   → label "Lamasi – Muluozi", place "Changping Valley, Chuanxi, China"
 *
 * The first comma is the split, because every Strava name in this set is
 * `<where>, <region…> <activity>`. An en dash replaces the hyphen between the
 * two ends of a point-to-point walk, which is what that hyphen means.
 */
function nameOf(activityName, file) {
  const override = OVERRIDES[file];
  if (override) return override;

  const cleaned = (activityName ?? file.replace(/_/g, ' ')).replace(ACTIVITY_WORDS, '').trim();
  const comma = cleaned.indexOf(',');
  const label = (comma === -1 ? cleaned : cleaned.slice(0, comma)).trim();
  const place = comma === -1 ? '' : cleaned.slice(comma + 1).trim();
  return { label: label.replace(/\s+-\s+/g, ' – '), place };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * A fetched route's local date and clock, read off start_local, plus a number
 * of seconds for the finish.
 *
 * start_local has no zone, and no zone is invented for it. Date.UTC is used as
 * a plain calendar: the fields go in and come back out through the UTC getters,
 * so no time zone ever applies to them, and adding seconds carries into the
 * next day or month correctly. Date.parse is never used on it — given a string
 * with no zone, it reads it in the time zone of whatever machine runs this.
 */
function wallClock(local, plusSeconds = 0) {
  const m = WALL_CLOCK.exec(local);
  const at = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) + plusSeconds * 1000);
  return {
    iso: at.toISOString().slice(0, 10),
    when: `${at.getUTCDate()} ${MONTHS[at.getUTCMonth()]} ${at.getUTCFullYear()}`,
    clock: at.toISOString().slice(11, 16),
  };
}

/**
 * A GPX file's calendar date and clock, where it happened.
 *
 * GPX times are UTC, and two of the runs started at 04:02 local — printed as
 * UTC they would be dated the previous day. There is no timezone in a GPX
 * file, so the offset is estimated from longitude at 15° per hour, and that
 * estimate is WRONG by an hour for most of these routes: Malaysia and Sichuan
 * both keep UTC+8 at longitudes that round to +7, so every clock it printed for
 * them was an hour early (07:24 for a walk that started at 08:24). Only Phuket,
 * on UTC+7, came out right. The date survives because no route starts within
 * an hour of midnight; a recording that does is the case to distrust. A fetched
 * route never comes here — its clock is start_local, read by `wallClock`.
 */
function localDate(iso, lon) {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return null;
  const at = new Date(t + Math.round(lon / 15) * 3_600_000);
  return {
    iso: at.toISOString().slice(0, 10),
    when: `${at.getUTCDate()} ${MONTHS[at.getUTCMonth()]} ${at.getUTCFullYear()}`,
    clock: at.toISOString().slice(11, 16),
  };
}

/** The local wall-clock time of a GPX fix, "07:24", by the same longitude rule. */
const localClock = (iso, lon) => localDate(iso, lon)?.clock ?? '';

const slug = (file) =>
  file
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/* -------------------------------------------------------------------------- */
/* the run                                                                     */
/* -------------------------------------------------------------------------- */

const round = (n) => Number(n.toFixed(PRECISION));

/* Every source file, by stem. A stem with both kinds is read from the JSON. */
const stems = new Map();
try {
  for await (const path of walk(SOURCE)) {
    const file = path.split(/[\\/]/).pop();
    const stem = file.replace(/\.(?:gpx|json)$/i, '');
    const ext = /\.json$/i.test(file) ? 'json' : 'gpx';
    const entry = stems.get(stem) ?? {};
    if (entry[ext]) fail(`two .${ext} files share the stem ${stem}:\n  ${entry[ext]}\n  ${path}`);
    entry[ext] = path;
    stems.set(stem, entry);
  }
} catch (error) {
  if (error.code === 'ENOENT') fail(`no source folder at ${SOURCE}`);
  throw error;
}

if (!stems.size) fail(`no .json or .gpx files under ${SOURCE}`);

const previous = await readFile(MANIFEST, 'utf8').then(
  (text) => JSON.parse(text).map((trail) => trail.id),
  () => [],
);
for (const id of REMOVE) {
  if (!previous.includes(id) && ![...stems.keys()].some((stem) => slug(stem) === id)) {
    fail(`--remove ${id}: no route has that id`);
  }
}

const trails = [];
const outputs = [];
let rawPoints = 0;
let keptPoints = 0;

const sources = [...stems.entries()]
  .map(([stem, entry]) => ({ stem, entry, path: entry.json ?? entry.gpx }))
  .sort((a, b) => a.path.localeCompare(b.path));

for (const { stem, entry, path } of sources) {
  const id = slug(stem);
  if (REMOVE.has(id)) {
    console.log(`  ${id.slice(0, 44).padEnd(46)}removed (--remove)`);
    continue;
  }
  if (trails.some((trail) => trail.id === id)) fail(`two stems make the id ${id}`);
  if (entry.json && entry.gpx) console.log(`  ${stem}: reading the .json; the .gpx beside it is not used`);

  const text = await readFile(path, 'utf8');
  const rec = entry.json ? readStrava(JSON.parse(text), path) : readGpx(text);
  const fetched = rec.strava !== null;
  const { points } = rec;

  if (points.length < 2) {
    console.warn(`  skipped ${stem} — fewer than two points`);
    continue;
  }

  /* Consecutive duplicates first. A watch left running at a trailhead logs the
     same fix for minutes on end; they contribute nothing to Douglas-Peucker and
     they make its inner loop longer. */
  const track = points.filter(
    (p, i) => i === 0 || p.lon !== points[i - 1].lon || p.lat !== points[i - 1].lat,
  );
  if (track.length < 2) {
    console.warn(`  skipped ${stem} — the watch never moved`);
    continue;
  }

  /* Measured off the FULL track — see the header. */
  const eles = track.map((p) => p.ele).filter((e) => e !== null);
  const hasEle = eles.length === track.length;

  const line = simplify(track, TOLERANCE_M);
  rawPoints += points.length;
  keptPoints += line.length;

  /* The profile — see the header. Sampled off the full track, never the line,
     and on a fetched route stretched or shrunk to end at Strava's distance. */
  let cum = cumulative(track);
  const measured = cum[cum.length - 1];
  if (fetched && measured > 0) {
    const scale = rec.strava.distance_m / measured;
    cum = cum.map((d) => d * scale);
  }
  /* The nominal step, stretched a little so it divides the walk exactly. The
     original section's chart placed sample i at i × step, so with a round step
     the last sample sat up to one step past the end, and its readout said
     "13.2 km" on a walk printed as 13.1. */
  const total = cum[cum.length - 1];
  const nominal =
    PROFILE_STEPS.find((s) => total / s <= PROFILE_TARGET * 1.5) ?? PROFILE_STEPS.at(-1);
  const intervals = Math.max(1, Math.round(total / nominal));
  const step = Number((total / intervals).toFixed(4));
  const profile = {
    step,
    samples: sampleProfile(track, cum, step, intervals),
    splits: splitsOf(track, cum),
    hr: stats(track.map((p) => p.hr).filter((v) => v !== null)),
    power: stats(track.map((p) => p.power).filter((v) => v !== null)),
  };

  /* Strava's own word for the activity is preferred over the folder the file
     happens to sit in — `sport` in a fetched file, `<type>` in a GPX one. The
     folder is the fallback, which is what makes a file in run/ enough. */
  const folder = relative(SOURCE, path).split(/[\\/]/)[0].toLowerCase();
  const kind = /run/i.test(rec.type) || folder === 'run' ? 'run' : 'hike';

  const { label, place } = nameOf(rec.name, stem);

  /* The figures that differ by source. A fetched route copies Strava's and
     reads its clock off start_local; a GPX file measures its own and estimates
     its clock from longitude. See the header for why. */
  let date;
  let start;
  let end;
  let km;
  let ascent;
  let elapsed;
  let moving;
  if (fetched) {
    const s = rec.strava;
    date = wallClock(rec.startLocal);
    start = date.clock;
    end = wallClock(rec.startLocal, s.elapsed_s).clock;
    km = Number((s.distance_m / 1000).toFixed(1));
    ascent = Math.round(s.climb_m);
    elapsed = s.elapsed_s;
    moving = s.moving_s;
  } else {
    let sum = 0;
    for (let i = 1; i < track.length; i++) sum += haversine(track[i - 1], track[i]);
    const last = track.at(-1);
    date = localDate(track[0].time, track[0].lon);
    start = localClock(track[0].time, track[0].lon);
    end = localClock(last.time, track[0].lon);
    km = Number(sum.toFixed(1));
    ascent = hasEle ? ascentOf(eles) : null;
    elapsed =
      track[0].time && last.time
        ? Math.round((Date.parse(last.time) - Date.parse(track[0].time)) / 1000)
        : null;
    moving = elapsed === null ? null : movingOf(track);
  }

  outputs.push(
    [join(GEOMETRY_DIR, `${id}.json`), JSON.stringify(line.map((p) => [round(p.lon), round(p.lat)]))],
    [join(GEOMETRY_DIR, `${id}.profile.json`), JSON.stringify(profile)],
  );

  const trail = {
    id,
    label,
    place,
    kind,
    when: date?.when ?? '',
    date: date?.iso ?? '',
    km,
    ascent,
    descent: hasEle ? descentOf(eles) : null,
    low: hasEle ? Math.round(Math.min(...eles)) : null,
    high: hasEle ? Math.round(Math.max(...eles)) : null,
    /* The clock where the walk was, and the two durations. */
    start,
    end,
    elapsed,
    moving,
    shape: shapeOf(track),
    /* Distinct recorded fixes — consecutive duplicates removed, nothing else.
       Not the point count of the line the map draws, which is two orders of
       magnitude smaller and is a rendering detail rather than a fact about the
       walk.

       There is deliberately no bounding box. The camera is framed from the
       geometry, so an extent here would be a second source of truth for where
       the route is — one that could disagree with the drawn line. */
    points: track.length,
  };
  trails.push(trail);

  console.log(
    `  ${id.slice(0, 44).padEnd(46)}${fetched ? 'strava' : 'gpx   '} ` +
      `${String(points.length).padStart(6)} → ${String(line.length).padStart(5)} pts  ` +
      `${String(trail.km).padStart(5)} km  ${String(trail.ascent ?? '—').padStart(5)} m  ` +
      `${trail.start} ${trail.shape.padEnd(14)} ${profile.samples.length} @ ${step} m`,
  );
}

/* Nothing has been written yet. A route the site has now and this run did not
   build stops it here — see the header. */
const built = new Set(trails.map((trail) => trail.id));
const missing = previous.filter((id) => !built.has(id) && !REMOVE.has(id));
if (missing.length) {
  fail(
    `nothing written. ${missing.length} route${missing.length === 1 ? '' : 's'} in ${MANIFEST} ` +
      `ha${missing.length === 1 ? 's' : 've'} no source file under ${SOURCE}:\n` +
      missing.map((id) => `  ${id}`).join('\n') +
      '\nFetch it again, or pass --remove <id> for a route that should come off the site.',
  );
}

/* Hikes before runs, and newest first inside each — the same "most recent
   first" the travel timeline uses. Terrain mode opens on trails[0], so this
   ordering is also what picks the default route. */
const RANK = { hike: 0, run: 1 };
trails.sort((a, b) => RANK[a.kind] - RANK[b.kind] || b.date.localeCompare(a.date));

for (const [file, text] of outputs) await writeFile(file, text);
for (const id of REMOVE) {
  for (const file of [`${id}.json`, `${id}.profile.json`]) {
    await rm(join(GEOMETRY_DIR, file), { force: true });
  }
}
await writeFile(MANIFEST, `${JSON.stringify(trails, null, 2)}\n`);

console.log(
  `\n${trails.length} trails · ${rawPoints.toLocaleString()} → ${keptPoints.toLocaleString()} points` +
    ` (${((1 - keptPoints / rawPoints) * 100).toFixed(1)}% dropped)`,
);
