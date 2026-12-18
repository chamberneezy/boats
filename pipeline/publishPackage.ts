// Writes a hand-edited data file as <out>/<name>/<name>.<hash>.json plus <name>-manifest.json, the
// way the notices, directory and water taxis are published (see pipeline/build-notices.ts): nothing
// is rewritten when the data is unchanged, and older hash-named files are removed.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** Publishes `pkg`; `field` is the manifest's key for the file ("lakeFacts" -> manifest.lakeFacts). */
export function publishPackage(out: string, name: string, field: string, schemaVersion: number, pkg: unknown): { fileName: string; bytes: number; changed: boolean } {
  const outDir = join(resolve(out), name);
  mkdirSync(outDir, { recursive: true });
  const manifestPath = join(outDir, `${name}-manifest.json`);
  const previous = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : null;
  const json = JSON.stringify(pkg);
  const sha256 = createHash('sha256').update(json).digest('hex');
  if (previous?.[field]?.sha256 === sha256 && existsSync(join(outDir, previous[field].path))) {
    return { fileName: previous[field].path, bytes: previous[field].bytes, changed: false };
  }
  const fileName = `${name}.${sha256.slice(0, 12)}.json`;
  writeFileSync(join(outDir, `${fileName}.tmp`), json);
  renameSync(join(outDir, `${fileName}.tmp`), join(outDir, fileName));
  const bytes = Buffer.byteLength(json);
  const manifest = { schemaVersion, generatedAt: new Date().toISOString(), [field]: { path: fileName, sha256, bytes } };
  writeFileSync(`${manifestPath}.tmp`, JSON.stringify(manifest, null, 2) + '\n');
  renameSync(`${manifestPath}.tmp`, manifestPath);
  const pattern = new RegExp(`^${name}\\.[0-9a-f]+\\.json$`);
  for (const file of readdirSync(outDir)) {
    if (pattern.test(file) && file !== fileName && file !== previous?.[field]?.path) rmSync(join(outDir, file));
  }
  return { fileName, bytes, changed: true };
}
