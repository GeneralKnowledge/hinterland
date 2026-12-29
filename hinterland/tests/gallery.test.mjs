// What hangs in houses where nobody draws, and maps on paper, without a picture (js/gallery.js, js/artists.js, js/views.js, js/papermaps.js, base/scrawl.js).
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
await import('hinterland/js/map.js');
const { Artists } = await import('hinterland/js/artists.js'),
  { Gallery, handOf, gifted } = await import('hinterland/js/gallery.js'),
  { PaperMaps } = await import('hinterland/js/papermaps.js'),
  { VIEWS, BEASTS } = await import('hinterland/js/views.js'),
  { PLATES } = await import('hinterland/drawings/index.js'),
  { KINDS } = await import('base/bodies.js'),
  { scribble, SCENES } = await import('base/scribble.js'),
  { WAYS } = await import('base/drawn.js'),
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
test('hardly anybody has a picture on the wall, most of the rich have, and not the same in all of them', async () => {
  const g = await world(),
    of = means => Array.from({ length: 300 }, (_, i) => g.artists.bought([], { x: -900, z: 3300, home: 'house' + i, means })), // prettier-ignore
    [poor, rich] = [of(0.1), of(0.9)],
    many = l => l.filter(v => v.length).length;
  assert.ok(many(poor) > 1 && many(poor) < 20, String(many(poor)));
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
    l = Array.from({ length: 300 }, (_, i) => g.artists.bought([], { x: -900, z: 3300, home: 'inn' + i, means: 0.6, trade: 'innkeeper' })).flat(), // prettier-ignore
    maps = l.filter(e => e.o.m);
  assert.ok(maps.length > 10, String(maps.length));
  assert.ok(maps[0].o.m.R > 2000);
});
test('children draw who lives with them, the small ones only round and round, and another sheet after a while', async () => {
  const g = await world(),
    kin = [
      { key: 'a', name: 'Orro', age: 35, look: { beard: 3 }, body: { tall: 1 } },
      { key: 'x:12', name: 'Lioa', age: 8, she: 1, look: {}, body: { tall: 0.7 } },
      { key: 'x:31', name: 'Tam', age: 3, look: {}, body: { tall: 0.55 } },
      { key: 'x:77', name: 'Ness', age: 10, look: {}, body: { tall: 0.8 } },
    ],
    of = (home, l = kin, more = {}) => g.artists.scraps(home, l, { x: 0, z: 0 }, more),
    l = of('h');
  assert.ok(l.length && l.length <= 5);
  assert.deepEqual(of('h'), l);
  for (const { o, by } of l) {
    assert.ok(kin.some(p => p.name === by && p.age === o.age && p.age < 13) && o.line);
    const d = g.artists.of(o, 'x');
    assert.ok(d.lines.length > 2 && d.lines.every(({ p }) => p.every(Number.isFinite)));
  }
  assert.deepEqual(of('h', kin.slice(0, 1), { kids: 2 }), []); // nobody small among those who live there
  assert.ok(Array.from({ length: 20 }, (_, i) => of('t' + i, [], { kids: 2, heads: 4 })).flat().length > 10); // prettier-ignore
  g.date = () => 460.5;
  assert.notDeepEqual(of('h'), l);
});
test('every scene can be drawn at every age, and stays on the sheet, nearly', () => {
  for (const of in SCENES)
    for (let age = 3; age < 13; age++) {
      const d = scribble({ k: age * 7, age, of, f: { kin: [{ tall: 1 }, { tall: 0.6, me: true, she: 1 }], beast: ['cow', 'hen', 'horse'][age % 3] } }), // prettier-ignore
        far = Math.max(...d.lines.flatMap(({ p }) => p.map(v => Math.abs(v - 0.5))));
      assert.ok(d.lines.length && far < 0.75, `${of} ${age} ${far}`);
    }
});
test('who has a little coin over has a fine drawing in a frame, who has none has not', async () => {
  const g = await world(),
    share = means => Array.from({ length: 300 }, (_, i) => g.artists.bought([], { x: -900, z: 3300, home: 'house' + i, means })).flat().filter(e => /^master/.test(e.key)).length; // prettier-ignore
  assert.equal(share(0.25), 0);
  assert.ok(share(0.6) > 25, String(share(0.6)));
  assert.equal(handOf('master 3').way, WAYS.fine);
  const many = Array.from({ length: 600 }, (_, i) => gifted('farm:' + i)).filter(Boolean).length;
  assert.ok(many > 60 && many < 150, String(many));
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
