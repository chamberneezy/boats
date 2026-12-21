// Missing-pier check (owner, 2026-12-21), run by deploy/jobs/publish.sh after each timetable publish.
//
// The published timetable packages hold every stop the lake's operators serve; riders can only pick
// the piers in src/data/directory.json. A stop in a package but not in its lake's pier list (a new
// landing, a renamed one, an operator's new route) is logged as a WARNING with
// `lacusAlert: "missing-pier"`, which the Cloud Monitoring alert "Lacus: something to review" emails.
// It is reported once, when it first appears (ops/piers-state.json), not at every publish. Fix: add
// the pier to directory.json (and its shop-link token, see CLAUDE.md), then push.
//
// node deploy/jobs/check-piers.mjs [--dry-run]
import { readFileSync } from 'node:fs';
import { DRY, log, readObject, writeObject } from './lib.mjs';

const BASE = 'https://storage.googleapis.com/lacus-data/';
const STATE = 'ops/piers-state.json';

const directory = JSON.parse(readFileSync(new URL('../../src/data/directory.json', import.meta.url), 'utf8'));
const fetchJson = async (path) => {
  const response = await fetch(BASE + path, { cache: 'no-store' });
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return response.json();
};

async function main() {
  const missing = {}; // "lake-id:stop-id" -> "Lake: stop name (id)"
  for (const lake of directory.lakes) {
    const listed = new Set((directory.pierLists[lake.piers] ?? []).map((pier) => pier.id));
    const manifest = await fetchJson(`${lake.id}/manifest.json`);
    const pkg = await fetchJson(`${lake.id}/${manifest.timetable.path}`);
    for (const stop of pkg.stops) {
      if (!listed.has(stop.id)) missing[`${lake.id}:${stop.id}`] = `${lake.name}: ${stop.name} (${stop.id})`;
    }
  }
  const state = await readObject(STATE);
  const known = new Set(state?.missing ?? []);
  const fresh = Object.keys(missing).filter((key) => !known.has(key));
  if (fresh.length) {
    log('WARNING', `Lacus: the timetable has piers that riders can't pick (not in src/data/directory.json): ${fresh.map((key) => missing[key]).join('; ')}`, {
      lacusAlert: 'missing-pier',
      piers: fresh.map((key) => missing[key]),
    });
  } else {
    log('INFO', `Pier check: ${Object.keys(missing).length ? `still not in the pier list: ${Object.values(missing).join('; ')}` : 'every stop in the timetables is in the pier list'}`);
  }
  await writeObject(STATE, { checkedAt: new Date().toISOString(), missing: Object.keys(missing), names: missing });
  if (DRY) console.log(JSON.stringify({ dryRun: true, missing, fresh }, null, 1));
}

main().catch((error) => {
  log('ERROR', `Lacus pier check failed: ${error.message}`, { lacusAlert: 'job-failed' });
  process.exit(1);
});
