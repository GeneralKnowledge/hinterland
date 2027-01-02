// Wells (base/wells.js) are laid by hand, each in its own way, and people can get at them; hamlets and seats are not measured out with a pair of compasses.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { dug, drawWell, strike, wellOf } = await import('base/wells.js'),
  { Mason } = await import('base/blocks.js'),
  { about, hash } = await import('base/random.js'),
  { net } = await import('hinterland/js/roads.js'),
  { sites } = await import('hinterland/js/steading.js');
net();
const who = k => ({ age: 5 + (k * 37) % 150, means: hash(k, 1, 1), wood: hash(k, 2, 1), dry: k % 3 === 0, folk: 4 + (k % 20), room: k % 2 ? 3 : 5, beasts: k % 4 === 0 }); // prettier-ignore

test('no well is a perfect circle, but every one is close enough to have been dug as one', () => {
  for (let k = 0; k < 300; k++) {
    const r = dug(k, who(k)).rim.map(p => Math.hypot(...p)),
      off = Math.max(...r) / Math.min(...r);
    assert.ok(off > 1.05 && off < 1.6, `${k}: ${off}`);
    assert.ok(Math.min(...r) > 0.35, `${k}: no bucket goes in`);
  }
});
test('the same well is the same well, and there are all kinds of them', () => {
  const kinds = new Set();
  for (let k = 0; k < 300; k++) {
    const o = dug(k, who(k));
    assert.deepEqual(o, dug(k, who(k)));
    kinds.add(o.wall).add(o.lift);
  }
  assert.deepEqual([...kinds].sort(), ['beam', 'boards', 'brick', 'rope', 'stones', 'sweep', 'windlass']);
});
test('whoever draws stands beside it and not in it, and what is drawn stays small', () => {
  for (let k = 0; k < 60; k++) {
    const o = dug(k, who(k)),
      b = new Mason(0.4);
    for (const [x, z] of [o.at, ...o.others]) assert.ok(Math.hypot(x, z) > o.wide + 0.2, `${k}`);
    drawWell(b, o);
    assert.ok(b.p.length / 9 < 4500, `${k}: ${b.p.length / 9} triangles`);
    assert.ok(b.p.every(Number.isFinite), `${k}`);
  }
});
test('a village digs where the ground is low, clear of its houses and its dead', () => {
  let low = 0;
  for (let k = 0; k < 40; k++) {
    const h = {
        x: 900 * k,
        z: 70 * k,
        fields: [],
        spots: [{ x: 0, z: 0, r: 6 }],
        graves: { x: 0, z: -20 },
        plots: Array.from({ length: 6 }, (_, i) => ({ x: 17 * Math.cos(i), z: 17 * Math.sin(i), r: 5 })),
      },
      ground = x => 0.03 * (x - h.x);
    assert.ok(strike(h, { ground }), `${k}: none`);
    const { x, z } = h.well;
    for (const p of h.plots) assert.ok(Math.hypot(p.x - x, p.z - z) > p.r + 2);
    low += x < 0;
    const [q] = wellOf(h).stands;
    assert.ok(Math.hypot(q[0], q[1]) < Math.hypot(x, z), 'they come from the middle');
  }
  assert.ok(low > 28, `${low} of 40`);
});
test('people and things round a fire are not evenly spaced, and nobody sits in anybody', () => {
  for (let k = 0; k < 200; k++)
    for (const n of [2, 3, 5, 8, 11]) {
      const l = about(n, k).map(q => q[0]),
        gaps = l.slice(1).map((a, i) => a - l[i]);
      if (n > 4) assert.ok(Math.max(...gaps) - Math.min(...gaps) > 0.02);
      for (const g of gaps) assert.ok(g > (0.6 / (n * 1.4)) * 6.28 * 0.9, `${k} ${n}: ${g}`);
    }
});
test('no hamlet stands in a ring: the houses are at all distances, and do not all look at one point', () => {
  let ring = 0;
  for (const o of sites) {
    if (o.plots.length < 4) continue;
    const r = o.plots.map(p => Math.hypot(p.mx - o.x, p.mz - o.z)),
      off = o.plots.map(p => Math.abs(Math.cos((p.yaw - Math.atan2(p.mx - o.x, p.mz - o.z)) / 1)));
    ring += Math.max(...r) / Math.min(...r) < 1.35 && off.every(c => c > 0.9);
    assert.ok(Math.hypot(...o.well) > 5, `${o.id}: the well is in the fire`);
  }
  assert.equal(ring, 0);
});
