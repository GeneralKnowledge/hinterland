// Where things live: that marshes lie clear of everything people made and hold their water, and that every place offered is what it says it is.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const M = await import('hinterland/js/map.js'),
  { mine, shire, fenOf, fen } = await import('weald/js/shire.js'),
  { Habitats, still } = await import('hinterland/js/habitats.js'),
  { loneNear } = await import('hinterland/js/lone.js'),
  { linkRoad } = M,
  { road } = await import('weald/js/land.js');
const fens = [];
for (let i = -3; i <= 2; i++)
  for (let j = -7; j <= 12; j++) if (mine(i, j) && fenOf(i, j)) fens.push([i, j, fenOf(i, j)]);
const stage = { put() {}, eye: { x: 0, y: 0, z: 0 }, dirty() {} },
  make = () => new Habitats(stage, null, { road, busy: () => false }),
  KINDS = ['pad', 'reeds', 'bank', 'bask', 'burrow', 'hollow', 'glade', 'fallow', 'stream'];

test('there are marshes, and none on a road, in a village, in a ruin or at a hut', () => {
  assert.ok(fens.length > 5, `${fens.length}`);
  for (const [i, j, f] of fens) {
    const o = shire(i, j);
    for (const p of o.places) assert.ok(Math.hypot(p.x - f.x, p.z - f.z) > f.r + 150);
    for (const q of o.ruins) assert.ok(Math.hypot(q.x - f.x, q.z - f.z) > f.r + q.r);
    for (let a = 0; a < 40; a++) {
      const d = f.r * Math.sqrt(a / 40),
        x = f.x + Math.cos(a * 2.4) * d,
        z = f.z + Math.sin(a * 2.4) * d;
      assert.ok(road(x, z) > 8 && linkRoad(x, z) > 8, `a road in ${f.id}`);
    }
    assert.equal(loneNear(f.x, f.z, f.r).length, 0);
  }
});
test('a marsh holds its water: a pool to dive in, shallows, dry hummocks, and nothing running out', () => {
  for (const [, , f] of fens) {
    let wet = 0,
      n = 0;
    for (let a = -1.6; a < 1.6; a += 0.08)
      for (let b = -1.6; b < 1.6; b += 0.08) {
        const x = f.x + a * f.r,
          z = f.z + b * f.r,
          { e } = fen(x, z),
          h = M.sample(x, z);
        if (e < f.r - 8) {
          n++;
          wet += h < f.y;
          assert.equal(M.water(x, z), f.y);
        } else if (e > f.r + 1.5 && e < f.r + 4) assert.ok(h > f.y, `${f.id} spills at ${x},${z}`);
      }
    assert.ok(wet / n > 0.35 && wet / n < 0.9, `${f.id}: ${wet / n} under water`);
    const [p] = f.pools;
    assert.ok(f.y - M.sample(p.x, p.z) > 1);
  }
});
test('the same world offers the same places, in whatever order it is asked', () => {
  const [, , f] = fens[0],
    a = make(),
    b = make();
  b.near('pad', f.x + 90, f.z - 40, 60);
  for (const k of KINDS) assert.deepEqual(a.near(k, f.x, f.z, 120), b.near(k, f.x, f.z, 120), k);
});
test('every place is what it says it is', () => {
  const h = make(),
    seen = {};
  for (const [, , f] of fens.slice(0, 12))
    for (const k of KINDS)
      for (const s of h.near(k, f.x, f.z, k === 'burrow' ? 300 : 150)) {
        seen[k] = (seen[k] ?? 0) + 1;
        const y = M.sample(s.x, s.z),
          w = M.water(s.x, s.z);
        assert.ok([s.x, s.y, s.z, s.yaw, s.r].every(Number.isFinite), k);
        if (k === 'pad') assert.ok(w > y && still(s.x, s.z) && Math.abs(s.y - w) < 0.1, 'a lily on dry land');
        if (k === 'reeds') assert.ok(w > y && w - y < 0.5);
        if (k === 'burrow') assert.ok(w < y - 0.5 && s.warren);
        if (k === 'bank') {
          const [u, v] = [s.x - Math.sin(s.yaw) * 5, s.z - Math.cos(s.yaw) * 5];
          assert.ok(w < y && M.water(u, v) > M.sample(u, v), 'it does not look at the water');
        }
        if (k === 'bask') assert.ok(s.sun > 0.5 && s.y > y);
        if (k === 'hollow') assert.ok(s.y - y > 2);
      }
  for (const k of KINDS) assert.ok(seen[k] > 0, `no ${k} anywhere`);
});
