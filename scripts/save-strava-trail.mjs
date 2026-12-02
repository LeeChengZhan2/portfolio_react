/**
 * Saves one Strava activity, fetched through the claude.ai Strava connector,
 * as the source file scripts/build-trails.mjs reads.
 *
 *   node scripts/save-strava-trail.mjs <activity.json> <streams-file> <folder>
 *                                      [--stem <Stem>] [--root <dir>]
 *
 *   <activity.json>  ONE activity exactly as list_activities or search_activities
 *                    returns it, fetched WITHOUT use_preferred_units, so the
 *                    summary is raw SI and unrounded. A whole response holding
 *                    exactly one activity is accepted too.
 *   <streams-file>   the get_activity_streams response for that activity, with
 *                    no resolution (every sample): time, location, altitude and
 *                    heart_rate, plus watts for a run. The harness saves it to
 *                    a file because it is large; pass that file as it is.
 *   <folder>         hike, run, or a folder under them such as hike/CcC.
 *   --stem           the file name without extension, and so the route's id
 *                    (build-trails.mjs takes slug(stem)). Defaults to the
 *                    activity's name with every run of other characters turned
 *                    into one underscore, which is how Strava names a GPX export.
 *                    Pass it to keep an existing route's id.
 *   --root           where the folders live. Default ~/Downloads/gpx.
 *
 * It writes <root>/<folder>/<stem>.json and refuses to write inside this repo:
 * the file is the full recording, heart rate included.
 *
 * THE FILE. Strava's summary figures are stored exactly as the summary gives
 * them, because build-trails.mjs prints them as they are (see its header for
 * why they are copied and not recomputed). The points keep every sample and
 * every second: the profile clock, the splits and the flyover all read `sec`,
 * and a photo is meant to find its place on a route by its own local time
 * against start_local + sec.
 *
 *   {
 *     "source": "strava",
 *     "activity": "16485555593",
 *     "name": "Cape Krathing, Phuket, Thailand Evening Hike",
 *     "sport": "Hike",
 *     "start_local": "2025-11-17T16:07:58",
 *     "strava": { "distance_m": 4119.77, "climb_m": 216.2, "moving_s": 6005, "elapsed_s": 8407 },
 *     "columns": ["sec", "lat", "lon", "ele", "hr"],
 *     "points": [[0, 7.777965, 98.302617, 10.6, 89], …]
 *   }
 *
 * start_local is the wall clock where the activity happened. The connector
 * gives no UTC time and no time zone, so the file has neither.
 *
 * A stream the activity does not have is missing from the response, and its
 * column is left out of `columns` rather than filled with nulls. "watts" is
 * added when the response has it, which on these recordings means the runs.
 */

import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function fail(message) {
  console.error(`save-strava-trail: ${message}`);
  process.exit(1);
}

/* -------------------------------------------------------------------------- */
/* arguments                                                                   */
/* -------------------------------------------------------------------------- */

const positional = [];
const flags = {};
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const arg = argv[i];
  const named = /^--(stem|root)(?:=(.*))?$/.exec(arg);
  if (named) {
    const value = named[2] ?? argv[++i];
    if (value === undefined) fail(`--${named[1]} needs a value`);
    flags[named[1]] = value;
  } else if (arg.startsWith('--')) {
    fail(`unknown option ${arg}`);
  } else {
    positional.push(arg);
  }
}
if (positional.length !== 3) {
  fail('usage: node scripts/save-strava-trail.mjs <activity.json> <streams-file> <folder> [--stem <Stem>] [--root <dir>]');
}
const [activityPath, streamsPath, folder] = positional;
const root = resolve(flags.root ?? join(homedir(), 'Downloads', 'gpx'));

/* -------------------------------------------------------------------------- */
/* the activity                                                                */
/* -------------------------------------------------------------------------- */

let activity = JSON.parse(await readFile(activityPath, 'utf8'));
if (Array.isArray(activity.activities)) {
  if (activity.activities.length !== 1) {
    fail(
      `${activityPath} holds ${activity.activities.length} activities ` +
        `(${activity.activities.map((a) => a.id).join(', ')}); pass the one to save`,
    );
  }
  activity = activity.activities[0];
}

const summary = activity.summary ?? {};
/* A `_display` key is what use_preferred_units adds, and with it the numbers
   are rounded and may be in miles and feet. */
if (Object.keys(summary).some((key) => key.endsWith('_display'))) {
  fail('the summary was fetched with use_preferred_units; fetch it again without it');
}
for (const [key, value] of Object.entries({
  id: activity.id,
  name: activity.name,
  sport_type: activity.sport_type,
  start_local: activity.start_local,
  'summary.distance': summary.distance,
  'summary.moving_time': summary.moving_time,
  'summary.elapsed_time': summary.elapsed_time,
  'summary.elevation_gain': summary.elevation_gain,
})) {
  if (value === undefined || value === null || value === '') fail(`the activity has no ${key}`);
}
if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(activity.start_local)) {
  fail(`start_local "${activity.start_local}" is not a plain local date and time`);
}

/* -------------------------------------------------------------------------- */
/* the streams                                                                 */
/* -------------------------------------------------------------------------- */

const streams = JSON.parse(await readFile(streamsPath, 'utf8'));
const { time, location } = streams;
if (!Array.isArray(time) || !Array.isArray(location)) {
  fail(`${streamsPath} has no time or no location stream`);
}
const n = time.length;
const optional = [
  ['ele', streams.altitude],
  ['hr', streams.heart_rate],
  ['watts', streams.watts],
].filter(([, values]) => Array.isArray(values));

for (const [name, values] of [['location', location], ...optional]) {
  if (values.length !== n) fail(`the ${name} stream has ${values.length} samples, time has ${n}`);
}
location.forEach((p, i) => {
  if (!Array.isArray(p) || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) {
    fail(`sample ${i} has no position`);
  }
});

/* The streams and the summary are two calls, so check they are one activity:
   the last sample's second is the activity's elapsed time. */
if (time[n - 1] !== summary.elapsed_time) {
  fail(
    `the streams end at ${time[n - 1]} s but the summary says ${summary.elapsed_time} s elapsed — ` +
      'are they the same activity?',
  );
}

/* -------------------------------------------------------------------------- */
/* writing                                                                     */
/* -------------------------------------------------------------------------- */

const stem =
  flags.stem ??
  activity.name
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
if (!/^[A-Za-z0-9_-]+$/.test(stem)) fail(`"${stem}" is not a usable file name`);

const out = resolve(root, folder, `${stem}.json`);
const inRepo = relative(REPO, out);
if (!inRepo.startsWith('..') && !inRepo.includes(`:${sep}`)) {
  fail(`${out} is inside the repo; the recording must stay out of it`);
}

const columns = ['sec', 'lat', 'lon', ...optional.map(([name]) => name)];
const points = time.map((sec, i) => [
  sec,
  location[i][0],
  location[i][1],
  ...optional.map(([, values]) => values[i] ?? null),
]);

const head = {
  source: 'strava',
  activity: String(activity.id),
  name: activity.name,
  sport: activity.sport_type,
  start_local: activity.start_local,
  strava: {
    distance_m: summary.distance,
    climb_m: summary.elevation_gain,
    moving_s: summary.moving_time,
    elapsed_s: summary.elapsed_time,
  },
  columns,
};

/* One point per line: readable, and a re-fetch diffs line by line. */
const text =
  '{\n' +
  Object.entries(head)
    .map(([key, value]) => `  ${JSON.stringify(key)}: ${JSON.stringify(value)},`)
    .join('\n') +
  '\n  "points": [\n' +
  points.map((p) => `    ${JSON.stringify(p)}`).join(',\n') +
  '\n  ]\n}\n';

const existed = await stat(out).then(
  () => true,
  () => false,
);
await mkdir(dirname(out), { recursive: true });
await writeFile(out, text);

console.log(
  `${existed ? 'replaced' : 'wrote'} ${out}\n` +
    `  ${activity.id} · ${activity.sport_type} · ${activity.start_local} · ` +
    `${n.toLocaleString('en')} samples · ${columns.join(', ')} · ` +
    `${(summary.distance / 1000).toFixed(2)} km · ${summary.elevation_gain} m climb`,
);
