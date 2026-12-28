#!/usr/bin/env node
// Makes the AVIF copies of every photo the site shows, in the widths the pages ask for, and writes
// src/data/avifPhotos.json, which <Photo> reads so it offers only files that exist (a new JPEG
// without a run of this script simply stays a JPEG). Run after adding or replacing a photo:
//   npm run make:photos            (needs libvips with AVIF: `vips --vips-config` lists heif)
// Lake photos come from the 3840-px masters in public/lakes/full/, the cruise and guide photos
// from public/home/*.jpg (never enlarged). Metadata is stripped. Existing files are skipped unless
// --force is given, so a run only does the new photos.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = join(ROOT, 'public');
const FORCE = process.argv.includes('--force');
const QUALITY = 50; // checked by eye on Lucerne and Geneva at 1920 px: no visible loss
const LAKE_WIDTHS = [640, 1280, 1920];
const HOME_WIDTHS = [480, 960, 1280];

const vips = (args) => execFileSync('vips', args, { stdio: ['ignore', 'ignore', 'pipe'] });
const widthOf = (file) => Number(execFileSync('vipsheader', ['-f', 'width', file], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim());

function encode(src, out, width) {
  if (!FORCE && existsSync(out)) return;
  mkdirSync(dirname(out), { recursive: true });
  vips(['thumbnail', src, `${out}[Q=${QUALITY},effort=6,strip]`, String(width), '--size', 'down']);
}

const manifest = {};

// Lakes: lake-<id>.jpg and lake-<id>-dark.jpg, from full/lake-<id>[-dark]-3840.jpg.
for (const file of readdirSync(join(PUBLIC, 'lakes', 'full')).sort()) {
  const m = /^(lake-[a-z]+(?:-dark)?)-3840\.jpg$/.exec(file);
  if (!m) continue;
  const name = m[1];
  const src = join(PUBLIC, 'lakes', 'full', file);
  for (const w of LAKE_WIDTHS) encode(src, join(PUBLIC, 'lakes', 'img', `${name}-${w}.avif`), w);
  manifest[`lakes/${name}`] = { base: `lakes/img/${name}`, widths: LAKE_WIDTHS };
}

// Cruise, theme and guide photos in public/home/.
for (const file of readdirSync(join(PUBLIC, 'home')).sort()) {
  const m = /^([a-z0-9-]+)\.jpg$/.exec(file);
  if (!m) continue;
  const name = m[1];
  const src = join(PUBLIC, 'home', file);
  const native = widthOf(src);
  const widths = [...new Set(HOME_WIDTHS.map((w) => Math.min(w, native)))];
  for (const w of widths) encode(src, join(PUBLIC, 'home', 'img', `${name}-${w}.avif`), w);
  manifest[`home/${name}`] = { base: `home/img/${name}`, widths };
}

writeFileSync(join(ROOT, 'src', 'data', 'avifPhotos.json'), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`${Object.keys(manifest).length} photos, AVIF in public/lakes/img and public/home/img`);
