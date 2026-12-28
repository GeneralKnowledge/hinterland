// Worked woods, pollards, and brooks that go down by steps: clear of what people use, and of a shape that can be walked.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const M = await import('hinterland/js/map.js'),
  { mine, shire, copsesOf, copse, fenOf, brook } = await import('weald/js/shire.js'),
  { road, field } = await import('weald/js/land.js'),
  { plant, KINDS } = await import('weald/js/grows.js'),
  { Habitats } = await import('hinterland/js/habitats.js'),
  { hash } = await import('base/random.js'),
  { SPAN } = await import('base/goods.js');
const woods = [];
for (let i = -7; i <= 2; i++) for (let j = -5; j <= 6; j++) if (mine(i, j)) woods.push(...copsesOf(i, j).map(c => [i, j, c])); // prettier-ignore
const homes = new Habitats({ put() {}, eye: { x: 0, y: 0, z: 0 }, dirty() {} }, null, {
  road,
  busy: () => false,
});

test('a worked wood lies near its village, and on no road, field, marsh or brook', () => {
  assert.ok(woods.length > 40, `${woods.length}`);
  for (const [i, j, c] of woods) {
    const o = shire(i, j),
      p = o.places.find(p => p.id === c.of),
      f = fenOf(i, j);
    assert.ok(p.folk && Math.hypot(p.x - c.x, p.z - c.z) < 300);
    if (f) assert.ok(Math.hypot(f.x - c.x, f.z - c.z) > f.r + c.r);
    for (let a = 0; a < 30; a++) {
      const d = (c.r + 3) * Math.sqrt(a / 30),
        x = c.x + Math.cos(a * 2.4) * d,
        z = c.z + Math.sin(a * 2.4) * d;
      assert.ok(road(x, z) > 4 && M.linkRoad(x, z) > 4, `a road in ${c.id}`);
      assert.ok(field(x, z) > 0, `a field in ${c.id}`);
      assert.ok(M.water(x, z) < -1e6, `water in ${c.id}`);
    }
  }
});
test('its bank stands above its ditch, but for the gap', () => {
  for (const [, , c] of woods.slice(0, 20)) {
    let up = 0,
      n = 0;
    for (let a = 0; a < 6.28; a += 0.2) {
      let bank = null,
        ditch = null;
      for (let d = c.r - 8; d < c.r + 14; d += 0.25) {
        const x = c.x + Math.cos(a) * d,
          z = c.z + Math.sin(a) * d,
          { e, open } = copse(x, z);
        if (open > 0) continue;
        if (bank === null && e >= c.r) bank = M.sample(x, z);
        if (ditch === null && e >= c.r + 2.7) ditch = M.sample(x, z);
      }
      if (bank === null || ditch === null) continue;
      n++;
      up += bank > ditch + 0.4;
    }
    assert.ok(up / n > 0.7, `${c.id}: ${up} of ${n}`);
  }
});
test('pollards stand beside lanes but never in them, and the part cut last has no poles standing', () => {
  let lane = 0;
  for (const [, , c] of woods.slice(0, 8))
    for (let u = -50; u < 50; u++)
      for (let v = -50; v < 50; v++) {
        const x = c.x + u * 7.4,
          z = c.z + v * 7.4,
          t = plant(x, z, hash(u, v, 1), hash(u, v, 2));
        if (!t) continue;
        const { name } = KINDS[t.kind];
        if (name === 'pollard') {
          assert.ok(road(x, z) >= 3);
          lane += road(x, z) < 7.4;
        }
        if (name === 'coppice') {
          const { c: o, e, part } = copse(x, z);
          assert.ok(o && e < o.r && part > 0);
        }
      }
  assert.ok(lane > 30, `${lane}`);
});
test('a brook falls by steps, never far from the slope it follows', () => {
  let pools = 0,
    falls = 0;
  for (let k = 0; k < 6000; k++) {
    const b = brook(-900 + 2400 * (hash(k, 1, 9) - 0.5), 3900 + 2400 * (hash(k, 2, 9) - 0.5));
    if (b.w < 0.5) continue;
    assert.ok(Math.abs(b.level - b.even) < 0.63);
    pools += b.pool > 0.7;
    falls += b.fall > 0.5;
  }
  assert.ok(pools > 30 && falls > 3 && falls < pools, `${pools} pools, ${falls} falls`);
});
test('a log over a brook has both ends on the ground, and the water runs under it', () => {
  const l = homes.near('log', -900, 3900, 1500);
  assert.ok(l.length > 5, `${l.length}`);
  for (const o of l) {
    assert.ok(o.y > M.water(o.x, o.z) + 0.6);
    for (const s of [-1, 1]) {
      const h = M.sample(o.x + Math.cos(o.yaw) * s * (SPAN - 0.8), o.z - Math.sin(o.yaw) * s * (SPAN - 0.8));
      assert.ok(o.y - h < 0.65 && h - o.y < 0.3, `${o.id}: ${o.y - h}`);
    }
  }
});
