// Cabins with several rooms (divide() in base/plan.js, rooms() in base/shaped.js), and what stands behind them (base/outhouse.js).
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { area, inside, parts, past, wallAt } = await import('base/plan.js'),
  { inner, rooms, room, hearthFor, windows } = await import('base/shaped.js'),
  { Mason } = await import('base/blocks.js'),
  { WORKS } = await import('base/works.js'),
  { outhouse, spots, inUse, sortOf } = await import('base/outhouse.js');
const SHAPES = {
  long: [[-6, -3], [6, -3], [6, 3], [-6, 3]],
  bent: [[-5, -4], [5, -4], [5, 1], [0.5, 1], [0.5, 6], [-5, 6]],
  skew: [[-6, -3], [5, -4], [6.4, 2.5], [-4, 4.4]],
  small: [[-2.7, -2.2], [2.7, -2.2], [2.7, 2.2], [-2.7, 2.2]],
}; // prettier-ignore
const make = (pts, k) => {
  const plan = { pts, trees: pts.map(() => 0), door: { i: 0, t: 2 + (k % 3) }, floor: 'boards', roof: 'straw', ends: 'gable', fine: 1 }; // prettier-ignore
  plan.hearth = hearthFor(plan);
  plan.inner = inner(plan, k);
  return plan;
};
test('a large cabin has several rooms, every one with a way in, and none across a door, a window or the fire', () => {
  let several = 0;
  for (const name of ['long', 'bent', 'skew'])
    for (let k = 0; k < 12; k++) {
      const plan = make(SHAPES[name], k),
        l = rooms(plan, () => 0),
        all = parts(plan.pts, plan.inner);
      if (l.length > 2) several++;
      assert.ok(l.length > 1, `${name} ${k}`);
      assert.equal(l.length, all.length, 'each of them can be reached');
      assert.ok(Math.abs(all.reduce((s, r) => s + area(r), 0) - area(plan.pts)) < 0.05);
      assert.ok(all.every(r => area(r) > 7));
      assert.equal(l.filter(r => r.hearth).length, 1);
      assert.equal(l.reduce((s, r) => s + r.doors.length, 0), 1 + 2 * (l.length - 1)); // prettier-ignore
      assert.equal(l.reduce((s, r) => s + r.windows.length, 0), plan.pts.reduce((s, _, i) => s + windows(plan, i).length, 0)); // prettier-ignore
      for (const r of l) for (const d of r.doors) assert.ok(inside(r.pts, d.x + 0.5 * Math.sin(d.yaw), d.z + 0.5 * Math.cos(d.yaw)), `${name} ${k}: a door leads into its room`); // prettier-ignore
      assert.deepEqual(room(plan, () => 0).pts, l[0].pts);
      const b = new Mason(0.5);
      WORKS.shaped.draw(b, 1, { x: 3 * k, z: 5, done: 1, plan }, () => 0);
      assert.ok(b.p.every(Number.isFinite));
    }
  assert.ok(several > 15, `${several} of 36 have three rooms or more`);
});
test('a small one stays one room', () => {
  for (let k = 0; k < 10; k++) assert.ok(make(SHAPES.small, k).inner.length <= 1);
  assert.equal(rooms({ ...make(SHAPES.small, 1), inner: undefined }, () => 0).length, 1);
});
test('the way round a house does not lead through it', () => {
  for (const pts of Object.values(SHAPES))
    for (let k = 0; k < 24; k++) {
      const at = a => [11 * Math.cos(a), 11 * Math.sin(a)],
        l = past(pts, at(k), at(k * 1.7 + 2));
      for (let i = 1; i < l.length; i++)
        for (let u = 0; u <= 1; u += 0.05) {
          const x = l[i - 1][0] + (l[i][0] - l[i - 1][0]) * u,
            z = l[i - 1][1] + (l[i][1] - l[i - 1][1]) * u;
          assert.ok(!inside(pts, x, z) || wallAt(pts, x, z).d < 0.05);
        }
    }
});
test('every outhouse is its own, stands behind the house, and is moved when its pit is full', () => {
  const seen = new Set(),
    sorts = new Set();
  for (let k = 0; k < 60; k++) {
    const l = spots({ half: 2.7, deep: 2 }, k, 4, () => true),
      [now, before] = inUse(l, k, 0),
      later = inUse(l, k, 7);
    assert.ok(l.length > 1 && l.every(p => Math.hypot(p.x, p.z) > 6 && (Math.abs(p.x) > 5 || p.z > 5)));
    assert.ok(later[1].length >= before.length && (later[0] !== now || l.length < 4));
    const b = new Mason(0.5),
      r = outhouse(b, { k, pits: [{ x: 2.6, z: 1 }] });
    assert.ok(b.p.every(Number.isFinite) && b.p.length);
    seen.add(b.p.reduce((s, v, i) => s + v * (1 + (i % 7)), 0).toFixed(3));
    sorts.add(r.sort);
    assert.equal(r.sort, sortOf(k));
  }
  assert.ok(seen.size > 57 && sorts.size === 4, `${seen.size} ${[...sorts]}`);
});
