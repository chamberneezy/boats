// Lacus disruption check (owner, 2026-12-21): Cloud Run job "lacus-disruptions", hourly 06:00-22:00 Swiss time (owner: every 15 minutes was too much).
//
// Reads the official Swiss disruption messages (SIRI-SX, opentransportdata.swiss; the public copy its
// own demo app uses, no key) and keeps those about Lacus's boat operators. A new, changed or ended
// message is logged as one WARNING with `lacusAlert: "disruption"`, which a Cloud Monitoring alert
// emails to the owner. Two kinds of message reach riders by themselves (autoChanges.mjs: a pier not
// served, named trips interrupted): they are written to ops/auto-changes.json, the timetable publish
// is started at once, and the email says what was applied. Everything else is still added by hand
// (src/data/notices.json, src/data/serviceChanges.json) after review.
//
// It also raises the alarm (severity ERROR, emailed by the second alert) when the source has not
// changed for SOURCE_STALE_HOURS, or when the timetable publish (deploy/jobs/publish.sh writes
// ops/last-publish.json) is older than PUBLISH_STALE_HOURS.
//
// State and the current list live in the data bucket under ops/ (public data only):
//   ops/disruptions-state.json  what was seen (id -> version) and the source's Last-Modified
//   ops/disruptions.json        every current message about our operators, for review
//
// node deploy/jobs/disruptions.mjs [--dry-run]   (locally: uses gcloud's sign-in; --dry-run writes nothing)
import { readFileSync } from 'node:fs';
import { autoChanges } from './autoChanges.mjs';
import { BUCKET, DRY, hoursSince, log, readObject, runJob, writeObject } from './lib.mjs';

const SOURCE = 'https://tools.opentransportdata.swiss/data/siri-sx/siri_sx-latest-prod.xml';
const STATE = 'ops/disruptions-state.json';
const CURRENT = 'ops/disruptions.json';
const LAST_PUBLISH = 'ops/last-publish.json';
const AUTO = 'ops/auto-changes.json';
const SOURCE_STALE_HOURS = 12;
const PUBLISH_STALE_HOURS = 14;

// Every boat operator in the timetable feed (agency.txt of gtfs_fp2027, checked 2026-12-21) and its
// lakes. A new operator in pipeline/lakes.ts belongs here too.
const AGENCY_LAKES = {
  182: ['lake-biel'], // BSG
  183: ['lake-brienz'], // BLS (brs)
  184: ['lake-geneva'], // CGN
  185: ['lake-lucerne'], // SGV
  186: ['lake-zug'], // SGZ
  188: ['lake-lugano'], // SNL Lugano
  189: ['lake-neuchatel', 'lake-murten'], // LNM
  190: ['lake-maggiore'], // SNL Locarno
  192: ['lake-thun'], // BLS (ths)
  193: ['lake-constance'], // URh
  194: ['lake-zurich'], // ZSG
  195: ['lake-constance'], // SBS
  196: ['lake-zurich'], // Horgen-Meilen ferry
  199: ['lake-geneva'], // Mouettes genevoises
  360: ['lake-constance'], // BSB
  3182: ['lake-constance'], // Reichenau solar ferry
  3190: ['lake-lucerne'], // Beckenried-Gersau ferry
};

const directory = JSON.parse(readFileSync(new URL('../../src/data/directory.json', import.meta.url), 'utf8'));
const piers = new Map(); // pier id -> { name, lakes }
for (const lake of directory.lakes) {
  for (const pier of directory.pierLists[lake.piers] ?? []) {
    const known = piers.get(pier.id) ?? { name: pier.name, lakes: [] };
    known.lakes.push(lake.id);
    piers.set(pier.id, known);
  }
}

// ---- SIRI-SX ----------------------------------------------------------------------------------

const unescape = (text) =>
  text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&amp;/g, '&')
    .trim();
const all = (xml, tag) => [...xml.matchAll(new RegExp(`<${tag}(?: [^>]*)?>([^<]*)</${tag}>`, 'g'))].map((match) => unescape(match[1]));
const first = (xml, tag) => all(xml, tag)[0] ?? null;
const byLanguage = (xml, tag) => {
  const texts = {};
  for (const match of xml.matchAll(new RegExp(`<${tag} xml:lang="([A-Za-z]+)">([^<]*)</${tag}>`, 'g'))) {
    const lang = match[1].toLowerCase();
    texts[lang] ??= unescape(match[2]);
  }
  return texts;
};
// "ch:1:sloid:6155" (or a quay under it) is Swiss stop 8506155; foreign stops come as plain ids.
const stopId = (ref) => {
  const sloid = ref.match(/^ch:1:sloid:(\d+)/);
  if (sloid) return `85${sloid[1].padStart(5, '0')}`;
  return /^\d{7}$/.test(ref) ? ref : null;
};

function parseSituation(xml) {
  const lines = [...new Set(all(xml, 'LineRef'))];
  const agencies = [...new Set(lines.map((line) => line.split(':')[1]).filter(Boolean))];
  const stops = [...new Set([...all(xml, 'StopPlaceRef'), ...all(xml, 'StopPointRef')].map(stopId).filter(Boolean))];
  // Single trips a message names: date, first pier and departure, and the line when given.
  const journeys = [...xml.matchAll(/<AffectedVehicleJourney>([\s\S]*?)<\/AffectedVehicleJourney>/g)].map((match) => ({
    line: first(match[1], 'LineRef'),
    origin: stopId(first(match[1].match(/<Origins>([\s\S]*?)<\/Origins>/)?.[1] ?? '', 'StopPlaceRef') ?? ''),
    departure: first(match[1], 'OriginAimedDepartureTime'),
  }));
  const periods = [...xml.matchAll(/<ValidityPeriod>([\s\S]*?)<\/ValidityPeriod>/g)].map((match) => ({
    from: first(match[1], 'StartTime'),
    until: first(match[1], 'EndTime'),
  }));
  return {
    id: first(xml, 'SituationNumber'),
    version: first(xml, 'Version') ?? first(xml, 'VersionedAtTime'),
    progress: first(xml, 'Progress'),
    agencies,
    lines,
    stops,
    periods,
    journeys,
    // Messages put their title in Summary, or only in the passenger texts' SummaryText.
    summary: { ...byLanguage(xml, 'SummaryText'), ...byLanguage(xml, 'Summary') },
    consequence: { ...byLanguage(xml, 'DescriptionText'), ...byLanguage(xml, 'ConsequenceText') },
    reason: byLanguage(xml, 'ReasonText'),
    link: first(xml, 'Uri'),
  };
}

const isOurs = (situation) =>
  situation.agencies.some((agency) => agency in AGENCY_LAKES) ||
  (situation.agencies.length === 0 && situation.stops.some((stop) => piers.has(stop)));
// Open-ended messages say so with an end in the year 2500.
const until = (iso) => (!iso || iso.startsWith('2500') ? null : iso);
const isCurrent = (situation) =>
  situation.progress !== 'closed' && situation.periods.some((period) => !until(period.until) || Date.parse(period.until) > Date.now());

function describe(situation) {
  const lakes = new Set([
    ...situation.agencies.flatMap((agency) => AGENCY_LAKES[agency] ?? []),
    ...situation.stops.flatMap((stop) => piers.get(stop)?.lakes ?? []),
  ]);
  const ourPiers = situation.stops.filter((stop) => piers.has(stop)).map((stop) => ({ id: stop, name: piers.get(stop).name }));
  const from = situation.periods.map((period) => period.from).filter(Boolean).sort()[0] ?? null;
  const ends = situation.periods.map((period) => until(period.until));
  return {
    id: situation.id,
    version: situation.version,
    lakes: [...lakes],
    lines: situation.lines,
    piers: ourPiers,
    from,
    until: ends.includes(null) ? null : ends.sort().at(-1),
    summary: situation.summary,
    consequence: situation.consequence,
    reason: situation.reason,
    link: situation.link,
    journeys: situation.journeys,
  };
}

// What a message says, without its dates: an email goes out only when this changes.
const textOf = (item) => JSON.stringify([item.summary, item.consequence, item.reason, item.piers.map((pier) => pier.id), item.lines]);
const oneLine = (item) =>
  `${item.lakes.join(', ') || 'unknown lake'}: ${item.summary.en ?? item.summary.de ?? item.id}` +
  ` (${item.from?.slice(0, 10) ?? '?'} to ${item.until?.slice(0, 10) ?? 'further notice'})` +
  (item.consequence.en ? `. ${item.consequence.en}` : '');

// ---- Run --------------------------------------------------------------------------------------

async function main() {
  // Test the email alert end to end: gcloud run jobs execute lacus-disruptions --update-env-vars=LACUS_TEST_ALERT=1 ...
  // (applies to that one run only).
  if (process.env.LACUS_TEST_ALERT) {
    log('WARNING', 'Lacus: test of the "something to review" email. Nothing has changed; you can ignore this.', { lacusAlert: 'disruption' });
    return;
  }
  const state = await readObject(STATE);
  const response = await fetch(SOURCE, {
    headers: state?.sourceModified ? { 'If-Modified-Since': state.sourceModified } : {},
    signal: AbortSignal.timeout(120_000),
  });
  if (response.status !== 200 && response.status !== 304) throw new Error(`${SOURCE}: HTTP ${response.status}`);
  const sourceModified = response.headers.get('last-modified') ?? state?.sourceModified ?? null;

  if (sourceModified && hoursSince(sourceModified) > SOURCE_STALE_HOURS) {
    log('ERROR', `Lacus: the official disruption feed has not changed since ${sourceModified}`, { lacusAlert: 'stale-source', source: SOURCE });
  }
  const lastPublish = await readObject(LAST_PUBLISH);
  if (lastPublish?.finishedAt && hoursSince(lastPublish.finishedAt) > PUBLISH_STALE_HOURS) {
    log('ERROR', `Lacus: the timetable data was last published ${lastPublish.finishedAt} (lacus-publish job)`, { lacusAlert: 'stale-publish' });
  }

  if (response.status === 304) {
    log('INFO', `Disruption feed unchanged since ${sourceModified}`);
    if (!DRY) await writeObject(STATE, { ...state, checkedAt: new Date().toISOString() });
    return;
  }

  const xml = await response.text();
  const situations = (xml.match(/<PtSituationElement>[\s\S]*?<\/PtSituationElement>/g) ?? []).map(parseSituation);
  if (situations.length === 0) throw new Error(`${SOURCE}: no situations in ${xml.length} bytes; has the format changed?`);
  const current = situations.filter((situation) => situation.id && isOurs(situation) && isCurrent(situation)).map(describe);

  const seen = state?.seen ?? {};
  const added = current.filter((item) => !(item.id in seen));
  // Owner, 2026-12-22 (too many emails): only a changed text is worth an email; a new end date or
  // version number alone, and a message that simply ended, are recorded without one.
  const texts = state?.texts ?? {};
  const changed = current.filter((item) => item.id in seen && item.id in texts && texts[item.id] !== textOf(item));
  const ended = Object.keys(seen).filter((id) => !current.some((item) => item.id === id));
  const now = new Date().toISOString();

  // Automatic changes: written, and the publish started, only when they differ from the last run's.
  const settings = JSON.parse(readFileSync(new URL('../../src/data/autoChanges.json', import.meta.url), 'utf8'));
  const officialTexts = JSON.parse(readFileSync(new URL('../../src/data/officialTexts.json', import.meta.url), 'utf8'));
  const auto = autoChanges(current, { piers, agencyLakes: AGENCY_LAKES, settings, now: new Date(), officialTexts });
  const previousAuto = await readObject(AUTO);
  const sameAuto = JSON.stringify({ changes: auto.changes, notices: auto.notices.map(({ updated, ...rest }) => rest) }) ===
    JSON.stringify({ changes: previousAuto?.changes ?? [], notices: (previousAuto?.notices ?? []).map(({ updated, ...rest }) => rest) });
  const newlyApplied = auto.applied.filter((line) => !(previousAuto?.applied ?? []).includes(line));
  // An official sentence riders read in English in ar/ja/zh/hi: emailed once, until it is translated.
  const newlyUntranslated = auto.untranslated.filter((text) => !(previousAuto?.untranslated ?? []).includes(text));
  if (!sameAuto || newlyUntranslated.length) {
    await writeObject(AUTO, { updatedAt: now, changes: auto.changes, notices: auto.notices, applied: auto.applied, untranslated: auto.untranslated });
  }
  if (!sameAuto) {
    try {
      await runJob('lacus-publish');
      log('INFO', `Automatic changes updated (${auto.changes.length} changes, ${auto.notices.length} notices); timetable publish started`);
    } catch (error) {
      log('ERROR', `Lacus: automatic changes were updated but the publish could not be started: ${error.message}. They go out with the next scheduled publish.`, { lacusAlert: 'job-failed' });
    }
  }

  if (!state) {
    log('INFO', `Disruption check, first run: ${current.length} current messages about our boat operators recorded, no alert`, {
      messages: current.map(oneLine),
    });
  } else if (added.length || changed.length || newlyApplied.length || newlyUntranslated.length) {
    const parts = [
      ...added.map((item) => `NEW ${oneLine(item)}`),
      ...changed.map((item) => `CHANGED ${oneLine(item)}`),
      ...newlyApplied.map((line) => `APPLIED AUTOMATICALLY ${line}`),
      ...newlyUntranslated.map((text) => `NOT TRANSLATED (riders see it in English in Arabic, Japanese, Chinese and Hindi; add it to src/data/officialTexts.json): "${text}"`),
    ];
    if (newlyApplied.length) parts.push('Applied changes reach riders with the publish just started. To take one back, add its message id to "ignore" in src/data/autoChanges.json');
    log('WARNING', `Lacus: boat disruption messages: ${parts.join(' | ')}`, {
      lacusAlert: 'disruption',
      added: added.length,
      changed: changed.length,
      review: `gs://${BUCKET}/${CURRENT}`,
    });
  } else {
    if (ended.length) log('INFO', `Disruption messages ended (no email): ${ended.map((id) => state.messages?.[id] ?? id).join(' | ')}`);
    log('INFO', `Disruption check: ${current.length} current messages about our boat operators, nothing new (${situations.length} in the feed)`);
  }

  await writeObject(CURRENT, { checkedAt: now, source: SOURCE, sourceModified, credit: 'opentransportdata.swiss', messages: current });
  await writeObject(STATE, {
    checkedAt: now,
    sourceModified,
    seen: Object.fromEntries(current.map((item) => [item.id, item.version])),
    texts: Object.fromEntries(current.map((item) => [item.id, textOf(item)])),
    messages: Object.fromEntries(current.map((item) => [item.id, oneLine(item)])),
  });
  if (DRY) console.log(JSON.stringify({ dryRun: true, current: current.map(oneLine), added: added.length, changed: changed.length, ended }, null, 1));
}

main().catch((error) => {
  log('ERROR', `Lacus disruption check failed: ${error.message}`, { lacusAlert: 'job-failed' });
  process.exit(1);
});
