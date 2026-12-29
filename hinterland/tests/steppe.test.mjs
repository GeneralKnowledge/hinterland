// The gazelles' land round an oasis (js/steppe.js) and what they do in it (base/drinkers.js): trees to eat from, and an old trap that works.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const M = await import('hinterland/js/map.js'),
  { net } = await import('hinterland/js/roads.js'),
  { mine, realm, SIZE } = await import('ashlar/js/realm.js'),
  { oasisOf, reach } = await import('hinterland/js/oasis.js'),
  { road } = await import('ashlar/js/land.js'),
  { steppe, FAR } = await import('hinterland/js/steppe.js'),
  { Drinkers } = await import('base/drinkers.js');
const all = [];
net(); // the farms have to have their places first
for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) if (mine(i, j)) { const o = oasisOf(i, j); if (o) all.push([o, steppe(o)]); } // prettier-ignore

test('every herd has old trees to eat from, on dry ground and off the roads, and many have a trap near', () => {
  for (const [o, s] of all) {
    assert.ok(s.old >= 3, `${o.id}: ${s.old} trees`);
    for (const t of s.trees) {
      assert.ok(M.sample(t.x, t.z) > M.water(t.x, t.z) && road(t.x, t.z) > 4, o.id);
      assert.ok(Math.hypot(t.x - o.x, t.z - o.z) < FAR && reach(o, t.x, t.z) > o.r + 20, o.id);
    }
  }
  const n = all.filter(([, s]) => s.kite).length;
  assert.ok(n > all.length * 0.25 && n < all.length * 0.85, `${n} of ${all.length}`);
  for (const [o, { kite: t }] of all)
    for (const [x, z] of t ? [...t.walls.flat(), ...t.ring] : [])
      assert.ok(
        road(x, z) > 4 && M.sample(x, z) > M.water(x, z) && Math.hypot(x - o.x, z - o.z) < FAR + 190,
        o.id,
      );
});

function herd(o, s, trees = s.trees) {
  const d = new Drinkers(null, null, { h: M.sample }, { draw() {} });
  d.hunt = true;
  d.pools = [
    {
      id: o.id,
      x: o.x,
      z: o.z,
      r: o.r,
      out: () => o.r + 2,
      rest: s.rest,
      trees: trees.slice(0, 3),
      kite: s.kite,
    },
  ];
  return d;
}
const run = (d, who, v, hour, t) => { for (let i = 0; i < t; i += 0.05) d.update(0.05, who, v, hour + i / 21000); }; // prettier-ignore
const far = s => ({ x: s.rest[0] + 110, z: s.rest[1] + 90 });

test('they eat from the trees, some of them up on their hind legs, and lie under one at noon', () => {
  const [o, s] = all[0],
    d = herd(o, s);
  let up = 0;
  for (let h = 0.13; h < 0.19; h += 0.004) { run(d, far(s), 0, h, 3); up += d.shown.filter(b => b.tip > 0.5).length; } // prettier-ignore
  assert.ok(up > 3, `${up}`);
  run(d, far(s), 0, 0.27, 5);
  const t = s.trees[1];
  assert.ok(d.shown.every(b => Math.hypot(b.x - t.x, b.z - t.z) < 5) && d.shown.some(b => b.lie > 0.8));
});

test('walked up to from the right side they run into the old trap, stay while somebody stands before it, and leave after that', () => {
  let caught = 0;
  const l = all.filter(([, s]) => s.kite);
  for (const [o, s] of l) {
    const t = s.kite,
      d = herd(o, s, []),
      at = u => ({ x: t.x + Math.sin(t.a) * u, z: t.z + Math.cos(t.a) * u }),
      who = at(t.r + t.long + 60);
    run(d, who, 0, 0.6, 0.1);
    let u = t.r + t.long + 60;
    for (let k = 0; k < 1200; k++) {
      u = Math.max(t.r + 4, u - 5 * 0.05);
      d.update(0.05, at(u), 5, 0.6);
    }
    const inside = () => d.shown.filter(b => Math.hypot(b.x - t.x, b.z - t.z) < t.r).length;
    const n = inside();
    caught += n / d.shown.length;
    if (n < 2) continue;
    run(d, at(t.r + 4), 0, 0.6, 30);
    assert.ok(inside() >= n, `${o.id}: ${inside()} of ${n} stayed`);
    const b = d.shown.find(b => Math.hypot(b.x - t.x, b.z - t.z) < t.r),
      many = d.shown.length;
    assert.equal(d.struck(b, 0, 2, 1, { id: b }), b);
    run(d, at(t.r + 4), 0, 0.6, 1);
    assert.ok(d.dead[0].meat === 3 || b.size < 0.8);
    assert.equal(d.shown.length, many - 1);
    run(d, { x: t.x - Math.sin(t.a) * 150, z: t.z - Math.cos(t.a) * 150 }, 0, 0.6, 200);
    assert.equal(inside(), 0, `${o.id}: still in it`);
  }
  assert.ok(caught / l.length > 0.6, `${(caught / l.length).toFixed(2)} caught of ${l.length} herds`);
});
