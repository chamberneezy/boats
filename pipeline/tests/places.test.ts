// The pier and route pages' addresses (src/places.ts): every pier has one address, a route address
// reads back as the same two piers in every language, and every popular trip of the English guides
// names real piers, so its route page exists.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { UI_LANGS } from '../../src/i18n/i18n.ts';
import { allPierPlaces, parseRouteSlug, pierNamed, pierPagePath, pierPlaceBySlug, popularRoutes, popularTripNames, routePagePath } from '../../src/places.ts';

const DIR = new URL('../../src/content/lakes/', import.meta.url);
const englishGuides = readdirSync(DIR)
  .filter((file) => file.endsWith('.en.md'))
  .map((file) => ({ lakeId: file.replace(/\.en\.md$/, ''), markdown: readFileSync(new URL(file, DIR), 'utf8') }));

test('every pier has its own address', () => {
  const places = allPierPlaces();
  assert.ok(places.length > 200);
  const slugs = new Set(places.map((place) => place.slug));
  assert.equal(slugs.size, places.length, 'two piers share an address');
  for (const place of places) {
    assert.match(place.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/, place.name);
    assert.equal(pierPlaceBySlug(place.slug)?.id, place.id);
    for (const lang of UI_LANGS) assert.ok(pierPagePath(place.id, lang).endsWith(`/${place.slug}`));
  }
});

test('every popular trip of the guides names two piers of its lake', () => {
  for (const { lakeId, markdown } of englishGuides) {
    const rows = popularTripNames(markdown);
    assert.ok(rows.length > 0, `${lakeId}: no popular trips table`);
    for (const [from, to] of rows) {
      assert.ok(pierNamed(lakeId, from), `${lakeId}: no pier named "${from}"`);
      assert.ok(pierNamed(lakeId, to), `${lakeId}: no pier named "${to}"`);
    }
  }
});

test('a route address reads back as the same trip in every language', () => {
  const routes = popularRoutes(englishGuides);
  assert.ok(routes.length > 150);
  for (const route of routes) {
    for (const lang of UI_LANGS) {
      const slug = routePagePath(route.from, route.to, lang).split('/').pop();
      const parsed = parseRouteSlug(slug, lang);
      assert.equal(parsed?.from.id, route.from, `${lang} ${slug}`);
      assert.equal(parsed?.to.id, route.to, `${lang} ${slug}`);
    }
  }
  assert.equal(parseRouteSlug('luzern-to-luzern', 'en'), null);
  assert.equal(parseRouteSlug('luzern-to-nowhere', 'en'), null);
});
