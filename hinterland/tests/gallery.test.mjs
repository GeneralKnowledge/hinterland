// What hangs in houses where nobody draws, and maps on paper, without a picture (js/gallery.js, js/artists.js, js/views.js, js/papermaps.js, base/scrawl.js).
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
await import('hinterland/js/map.js');
const { Artists } = await import('hinterland/js/artists.js'),
  { Gallery, handOf } = await import('hinterland/js/gallery.js'),
  { PaperMaps } = await import('hinterland/js/papermaps.js'),
  { VIEWS, BEASTS } = await import('hinterland/js/views.js'),
  { PLATES } = await import('hinterland/drawings/index.js'),
  { KINDS } = await import('base/bodies.js'),
  { scrawl } = await import('base/scrawl.js');

const world = async () => {
  const g = { st: { book: {}, seed: 5, bag: {}, kit: {} }, date: () => 400.5, stage: {}, journal: { hung: () => [], sheet: p => p } }; // prettier-ignore
  g.artists = new Artists(g);
  g.gallery = new Gallery(g);
  g.papermaps = Object.assign(Object.create(PaperMaps.prototype), { g, sheets: new Map() });
  g.gallery.look();
  await g.gallery.coming;
  return g;
};

test('every view has its plate and its lines, and every beast can be had stand there', () => {
  for (const k of Object.keys(VIEWS)) {
    assert.ok(PLATES[k], `${k} was never taken: tools/drawings.mjs`);
    assert.ok(fs.existsSync(new URL(`../drawings/${k}.webp`, import.meta.url)), k);
    assert.ok(PLATES[k].d.length > 400, k);
  }
  assert.deepEqual(
    Object.keys(PLATES).filter(k => !VIEWS[k]),
    [],
  );
  for (const [k, { of = k, do: does, side, size }] of Object.entries(BEASTS)) {
    assert.ok(KINDS[of.split('+')[0]], k);
    assert.ok(['stand', 'looks', 'grazes', 'walk', 'trot'].includes(does) && side && size, k);
  }
});
test('what is bought hangs in many houses, more where there is coin, and not the same in all of them', async () => {
  const g = await world(),
    of = means => Array.from({ length: 300 }, (_, i) => g.artists.bought([], { x: -900, z: 3300, home: 'house' + i, means })), // prettier-ignore
    [poor, rich] = [of(0.1), of(0.9)],
    many = l => l.filter(v => v.length).length;
  assert.ok(many(poor) > 30 && many(poor) < 120, String(many(poor)));
  assert.ok(many(rich) > 200, String(many(rich)));
  assert.ok(Math.max(...rich.map(l => l.length)) > 1);
  assert.ok(new Set(rich.flat().map(e => e.o.view)).size > 12);
  assert.ok(new Set(rich.flat().map(e => e.key)).size > 15);
  for (const l of rich) assert.equal(new Set(l.map(e => e.o.view)).size, l.length);
  for (const e of rich.flat()) assert.ok(e.o.line && e.by === null);
  // and the same tomorrow
  assert.deepEqual(of(0.9), rich);
});
test('the same view by two people is not the same drawing', async () => {
  const g = await world(),
    o = { kind: 'view', view: 'bridge', k: 5, f: {} },
    [a, b] = ['passing 1', 'passing 2'].map(key => g.gallery.lines(o, key));
  assert.ok(a.lines.length > 20 && b.lines.length > 20);
  assert.notDeepEqual(a.lines[0], b.lines[0]);
  assert.notDeepEqual(handOf('passing 1'), handOf('passing 2'));
});
test('a carter has a map of the land round about on the wall, now and then', async () => {
  const g = await world(),
    l = Array.from({ length: 60 }, (_, i) => g.artists.bought([], { x: -900, z: 3300, home: 'inn' + i, means: 0.6, trade: 'innkeeper' })).flat(), // prettier-ignore
    maps = l.filter(e => e.o.m);
  assert.ok(maps.length > 10, String(maps.length));
  assert.ok(maps[0].o.m.R > 2000);
});
test('a map drawn out of the head is wrong, but not by much, and always the same', () => {
  const draw = crude =>
      scrawl({ x: 0, z: 0, R: 2000, k: 3, crude, see: () => ({ h: 5, wood: 0, sand: 0, rock: 0, wet: false }), places: [{ x: 1000, z: -500, name: 'There', kind: 'town' }] }), // prettier-ignore
    [good, bad] = [draw(0), draw(1)],
    [x, y] = good.at(1000, -500),
    [u, v] = bad.at(1000, -500),
    off = Math.hypot(x - u, y - v);
  assert.ok(off > 0.001 && off < 0.18, String(off));
  assert.deepEqual(draw(1).names, bad.names);
});
