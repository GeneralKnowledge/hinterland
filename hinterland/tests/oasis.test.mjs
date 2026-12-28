// Oases: water in a hollow of the dunes, clear of whatever people have made, and a herd that comes to it.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const M = await import('hinterland/js/map.js'),
  { net } = await import('hinterland/js/roads.js'),
  { road, own } = await import('ashlar/js/land.js'),
  { mine, realm } = await import('ashlar/js/realm.js'),
  { sites } = await import('hinterland/js/steading.js'),
  { oasisOf, oasesNear, pool, reach, G } = await import('hinterland/js/oasis.js'),
  { still } = await import('hinterland/js/habitats.js'),
  { thirsty } = await import('base/drinkers.js');
const lairs = net().lairs ?? [],
  all = [];
let realms = 0;
for (let i = -8; i <= 9; i++)
  for (let j = -8; j <= 9; j++)
    if (mine(i, j)) {
      realms++;
      const o = oasisOf(i, j);
      if (o) all.push([realm(i, j), o]);
    }
const ring = (o, d, n = 24) => Array.from({ length: n }, (_, k) => [o.x + Math.cos((k / n) * 6.283) * d, o.z + Math.sin((k / n) * 6.283) * d]); // prettier-ignore

test('some realms have one, and one lies near where a game begins', () => {
  assert.ok(all.length > realms * 0.3 && all.length < realms * 0.8, `${all.length} of ${realms}`);
  assert.ok(oasesNear(92, 2150, 4500).length > 0);
});
test('there is water in the middle, dry ground round it, and nothing is steep', () => {
  for (const [, o] of all) {
    assert.ok(M.water(o.x, o.z) - M.sample(o.x, o.z) > 1.2, `${o.id}: too shallow`);
    assert.ok(still(o.x, o.z));
    for (const [x, z] of ring(o, o.r * 2 + 10)) assert.ok(M.sample(x, z) > o.y, `${o.id}: runs out`);
    for (const d of [o.r + 4, o.r + 20, o.r + 45, o.r + 80, o.r + 110])
      for (const [x, z] of ring(o, d)) {
        const g = Math.hypot(M.sample(x + 1, z) - M.sample(x - 1, z), M.sample(x, z + 1) - M.sample(x, z - 1)) / 2;
        assert.ok(g < 0.85, `${o.id}: ${g.toFixed(2)} steep at ${d | 0}`);
      } // prettier-ignore
  }
});
test('no road, town, ruin, farm or gang is in it', () => {
  for (const [r, o] of all) {
    for (const d of [0, 15, 30, 45, 60]) for (const [x, z] of ring(o, d, 12)) assert.ok(road(x, z) > 5 && M.linkRoad(x, z) > 5, `${o.id}: a road`); // prettier-ignore
    for (const p of r.places) assert.ok(Math.hypot(p.x - o.x, p.z - o.z) > p.R + 60, `${o.id}: a town`);
    for (const q of r.ruins) assert.ok(Math.hypot(q.x - o.x, q.z - o.z) > q.r + 40, `${o.id}: a ruin`);
    for (const s of sites) assert.ok(Math.hypot(s.x - o.x, s.z - o.z) > 150, `${o.id}: a farm`);
    for (const l of lairs) assert.ok(Math.hypot(l[0] - o.x, l[1] - o.z) > 70, `${o.id}: a gang`);
  }
});
test('it is green round the water and sand again further out, and the palms stand on dry ground', () => {
  for (const [, o] of all) {
    const green = ring(o, o.r + 9).filter(([x, z]) => (M.sample(x, z), M.out.hue > -0.4)).length;
    assert.ok(green > 16, `${o.id}: ${green}`);
    for (const [x, z] of ring(o, o.r * 1.5 + 75)) {
      M.sample(x, z);
      assert.ok(M.out.hue < -0.9 || M.out.rock > 0.2, `${o.id}: green too far out`);
    }
    assert.ok(o.palms.length > 12, `${o.id}: ${o.palms.length} palms`);
    for (const p of o.palms) assert.ok(M.sample(p.x, p.z) > o.y - 0.05 && reach(o, p.x, p.z) > o.r, o.id);
  }
});
test('asking twice gives the same ground, and asking does not disturb whoever is in the middle of asking', () => {
  const [, o] = all[0],
    a = M.sample(o.x + 20, o.z),
    b = { ...M.out };
  own(o.x + 900, o.z);
  pool(o.x + 3200, o.z);
  assert.equal(M.sample(o.x + 20, o.z), a);
  assert.deepEqual({ ...M.out }, b);
  assert.ok(G.green >= 0);
});
test('they come early and late, not at noon or at night', () => {
  assert.ok(thirsty(0.05) && thirsty(0.42) && !thirsty(0.25) && !thirsty(0.7));
});
