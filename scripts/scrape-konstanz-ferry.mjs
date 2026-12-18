#!/usr/bin/env node
// Scrapes the timetable of the Konstanz (Staad) <-> Meersburg car ferry, run by Stadtwerke
// Konstanz around the clock all year. It is in no open timetable (neither the Swiss nor the German
// GTFS has it), so it is read from the operator's own timetable page.
//
// Usage:  node scripts/scrape-konstanz-ferry.mjs [--dry-run]
//
// The page (SOURCE_URL) shows the current season's departures as plain HTML tables, "Ab
// Konstanz (Staad)" and "Ab Meersburg", each "Montag bis Freitag" and "Wochenende und Feiertag":
// one row per hour or run of hours ("9 - 13") with its minutes. Some seasons add a pair for named
// days ("24. und 31.12.2026": Christmas Eve and New Year's Eve), kept as `specialDays`. The days the
// season covers and the crossing time are only in the one-page PDF the page links to, read with
// poppler's `pdftotext`: either ranges ("5. Oktober bis 23. Dezember 2026"; days between them are
// not covered) or only an end ("Gültig bis 24. März 2027": a period with `from: null`, in force
// until then), and "Überfahrtsdauer: ca. 15 Minuten". The link may point at the PDF or at a page
// that redirects to it (since 2026-12-16).
//
// Output (machine-owned, never hand-edit): src/data/scraped/konstanz-ferry.json. Turned into
// trips of the Lake Constance package by pipeline/konstanz-ferry.ts.
//
// Safety: if any table, the periods or the crossing time can't be read, the page has changed and
// the run exits non-zero, leaving the last good file untouched. The file is only rewritten when
// its content changed.

import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const SOURCE_URL = 'https://www.stadtwerke-konstanz.de/faehre/fahrplan/';
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src/data/scraped/konstanz-ferry.json');
const MONTHS = ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'];

async function get(url) {
  const response = await fetch(url, { headers: { 'User-Agent': 'Lacus timetable reader (+https://chamberneezy.github.io/boats/)' }, signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response;
}

const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

// "HH:MM" departures of one table: each row is an hour ("8") or a run of hours ("9 - 13") and
// the minutes it leaves at.
function departures(table) {
  const times = [];
  for (const row of table.match(/<tr>[\s\S]*?(?=<tr>|<\/table>)/g) ?? []) {
    const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((cell) => text(cell[1]));
    if (cells.length === 0) continue;
    const hours = cells[0].match(/^(\d{1,2})(?:\s*[-–]\s*(\d{1,2}))?$/);
    if (!hours) throw new Error(`Unreadable hour cell "${cells[0]}"`);
    for (let hour = Number(hours[1]); hour <= Number(hours[2] ?? hours[1]); hour++) {
      for (const minute of cells.slice(1).filter(Boolean)) {
        if (!/^\d{2}$/.test(minute)) throw new Error(`Unreadable minute cell "${minute}"`);
        times.push(`${String(hour).padStart(2, '0')}:${minute}`);
      }
    }
  }
  return times.sort();
}

// "24. und 31.12.2026" or "24.12.2026" -> ['2026-12-24', '2026-12-31'], else null.
function namedDays(label) {
  const m = label.match(/^((?:\d{1,2}\.?\s*(?:,|und)\s*)*\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})$/);
  if (!m) return null;
  const month = m[2].padStart(2, '0');
  return m[1].split(/\s*(?:,|und)\s*/).map((day) => `${m[3]}-${month}-${day.replace('.', '').padStart(2, '0')}`);
}

function readTables(html) {
  const found = {};
  const special = new Map(); // "2026-12-24,2026-12-31" -> { dates, staad, meersburg }
  const heading = /<strong>\s*Ab (Konstanz \(Staad\)|Meersburg)\s*<\/strong>\s*<br>\s*([^<]+?)\s*</g;
  for (const match of html.matchAll(heading)) {
    const table = html.slice(match.index).match(/<table class="fahrplan_neu">[\s\S]*?<\/table>/);
    if (!table) throw new Error(`No table after "${match[0]}"`);
    const from = match[1] === 'Meersburg' ? 'meersburg' : 'staad';
    const label = match[2].replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
    if (label === 'Montag bis Freitag' || label === 'Wochenende und Feiertag') {
      (found[label === 'Montag bis Freitag' ? 'weekday' : 'weekend'] ??= {})[from] = departures(table[0]);
      continue;
    }
    const dates = namedDays(label);
    if (!dates) throw new Error(`Table for unknown days "${label}"`);
    const key = dates.join(',');
    if (!special.has(key)) special.set(key, { dates });
    special.get(key)[from] = departures(table[0]);
  }
  for (const days of ['weekday', 'weekend']) {
    for (const from of ['staad', 'meersburg']) {
      if (!(found[days]?.[from]?.length >= 10)) throw new Error(`Timetable "${from}, ${days}" missing or nearly empty`);
    }
  }
  for (const days of special.values()) {
    for (const from of ['staad', 'meersburg']) {
      if (!(days[from]?.length >= 10)) throw new Error(`Timetable "${from}, ${days.dates.join(' + ')}" missing or nearly empty`);
    }
  }
  return { timetables: found, specialDays: [...special.values()].map(({ dates, staad, meersburg }) => ({ dates, staad, meersburg })) };
}

// "5. Oktober bis 23. Dezember 2026" (the first date's year is the second's unless given).
function readPeriods(pdfText) {
  const date = (day, month) => `${String(MONTHS.indexOf(month.toLowerCase()) + 1).padStart(2, '0')}-${day.padStart(2, '0')}`;
  const periods = [];
  for (const m of pdfText.matchAll(/(\d{1,2})\.\s*([A-Za-zäÄ]+)(?:\s+(\d{4}))?\s+bis\s+(\d{1,2})\.\s*([A-Za-zäÄ]+)\s+(\d{4})/g)) {
    if (!MONTHS.includes(m[2].toLowerCase()) || !MONTHS.includes(m[5].toLowerCase())) continue;
    let fromYear = Number(m[3] ?? m[6]);
    if (!m[3] && MONTHS.indexOf(m[2].toLowerCase()) > MONTHS.indexOf(m[5].toLowerCase())) fromYear--;
    periods.push({ from: `${fromYear}-${date(m[1], m[2])}`, until: `${m[6]}-${date(m[4], m[5])}` });
  }
  if (periods.length === 0) {
    // Only an end: "Gültig bis 24. März 2027" or "Gültig bis 24.03.2027".
    const named = pdfText.match(/Gültig\s+bis\s+(\d{1,2})\.\s*([A-Za-zäÄ]+)\s+(\d{4})/);
    const numeric = pdfText.match(/Gültig\s+bis\s+(\d{1,2})\.(\d{1,2})\.(\d{4})/);
    if (named && MONTHS.includes(named[2].toLowerCase())) periods.push({ from: null, until: `${named[3]}-${date(named[1], named[2])}` });
    else if (numeric) periods.push({ from: null, until: `${numeric[3]}-${numeric[2].padStart(2, '0')}-${numeric[1].padStart(2, '0')}` });
  }
  if (periods.length === 0) throw new Error('No validity period found in the PDF');
  return periods;
}

const html = await (await get(SOURCE_URL)).text();
const { timetables, specialDays } = readTables(html);
// "…/faehre-fahrplan-….pdf", or a page that redirects to it ("…/2026_2027-faehre-fahrplan-…/");
// never the timetable page itself ("…/faehre/fahrplan/").
const pdfUrl = html.match(/href="([^"]*faehre[-_]+fahrplan[^"]*)"/i)?.[1];
if (!pdfUrl) throw new Error('No timetable PDF linked from the page');

const dir = mkdtempSync(path.join(tmpdir(), 'konstanz-ferry-'));
let pdfText;
let pdfUrlFinal;
try {
  const response = await get(new URL(pdfUrl, SOURCE_URL));
  const pdf = Buffer.from(await response.arrayBuffer());
  if (pdf.subarray(0, 5).toString('latin1') !== '%PDF-') throw new Error(`${pdfUrl} is not a PDF`);
  pdfUrlFinal = response.url;
  writeFileSync(path.join(dir, 'f.pdf'), pdf);
  pdfText = execFileSync('pdftotext', ['-layout', path.join(dir, 'f.pdf'), '-'], { encoding: 'utf8' });
} finally {
  rmSync(dir, { recursive: true, force: true });
}
const periods = readPeriods(pdfText);
const crossing = pdfText.match(/Überfahrtsdauer:\s*ca\.\s*(\d+)\s*Minuten/);
if (!crossing) throw new Error('No crossing time ("Überfahrtsdauer") in the PDF');

const data = {
  _about: 'Machine-owned (scripts/scrape-konstanz-ferry.mjs); never hand-edit.',
  source: SOURCE_URL,
  pdf: pdfUrlFinal,
  periods,
  crossingMinutes: Number(crossing[1]),
  timetables,
  specialDays,
};
const json = JSON.stringify(data, null, 2) + '\n';
let previous = '';
try {
  previous = readFileSync(OUT, 'utf8');
} catch {}
const summary = `${periods.map((p) => `${p.from ?? 'now'}..${p.until}`).join(', ')}; ${data.crossingMinutes} min; ` +
  ['weekday', 'weekend'].map((days) => `${days} ${timetables[days].staad.length}+${timetables[days].meersburg.length}`).join(', ') +
  specialDays.map((days) => `; ${days.dates.join(' + ')} ${days.staad.length}+${days.meersburg.length}`).join('');
if (process.argv.includes('--dry-run')) console.log(`Dry run: ${summary}`);
else if (json === previous) console.log(`Unchanged: ${summary}`);
else {
  writeFileSync(OUT, json);
  console.log(`Wrote ${path.relative(process.cwd(), OUT)}: ${summary}`);
}
