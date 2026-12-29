// Whoever walks goes round trees and rocks, and a band with somewhere to be goes by the road where that is quicker (base/aside.js, js/lead.js).
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { net } = await import('hinterland/js/roads.js'),
  { Aside } = await import('base/aside.js'),
  { Trade } = await import('base/trade.js'),
  N = net(),
  D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const post = (x, z, r) => ({ d: { x, z, yaw: 0 }, solids: [{ lo: [-r, -1, -r], hi: [r, 9, r] }] }),
  wood = [
    post(0, -6, 0.4),
    post(0.7, -14, 0.5),
    post(-0.8, -14, 0.5),
    post(0.2, -25, 1.4),
    post(-0.4, -33, 0.3),
  ],
  near = (x, z, r) => wood.filter(t => Math.hypot(t.d.x - x, t.d.z - z) < r + 2);
// Along -z at v metres a second, `line(t)` metres to one side.
function walk(v, line = () => 0) {
  const a = new Aside(near);
  let was = null;
  for (let t = 0; t * v < 42; t += 1 / 30) {
    const [x, z] = a.step(1, line(t), -t * v, 0, t);
    for (const { d, solids } of wood)
      assert.ok(Math.hypot(d.x - x, d.z - z) > solids[0].hi[0] + 0.2, `${v} m/s: in a trunk at ${z}`);
    if (was)
      assert.ok(
        D(was, [x, z]) < (v * 2.2 + 0.6) / 30 + 0.02,
        `${v} m/s: a jump of ${D(was, [x, z])} at ${z}`,
      );
    was = [x, z];
  }
  return was;
}
test('nobody walks through a trunk, at any pace, and they come back to their way', () => {
  for (const v of [0.8, 1.3, 2.7]) assert.ok(Math.abs(walk(v)[0]) < 0.3);
});
test('a file that turns about walks to its new places', () => {
  const a = new Aside(() => []);
  for (let i = 0; i < 30; i++) a.step(1, 0, -i / 30, 0, i / 30);
  let was = a.step(1, 0, -1, 0, 1);
  for (let i = 1; i < 300; i++) {
    const now = a.step(1, 0, 9, 3.14, 1 + i / 30);
    assert.ok(D(was, now) < 0.2);
    was = now;
  }
  assert.ok(D(was, [0, 9]) < 0.1);
});
test('somebody at work beside a tree is left there', () => {
  const a = new Aside(near);
  for (let i = 0; i < 20; i++) assert.deepEqual(a.step(1, 0.6, -6, 0, i / 30, false).slice(0, 2), [0.6, -6]);
});
test('a raid goes by a way through the wood and by the road, there and home, without a jump', () => {
  const t = new Trade(N, null, 5);
  t.near = () => true;
  let n = 0,
    onRoad = 0;
  const seen = new Map();
  for (let k = 0; k < 96 * 6 * 8; k++) {
    const day = k / 96 / 6;
    t.advance(day);
    for (const p of t.s.parties) {
      if (p.kind !== 'gang') continue;
      const w = t.where(p, day),
        o = seen.get(p.id);
      if (o) assert.ok(D(o, [w.x, w.z]) < 7, `a jump of ${D(o, [w.x, w.z])}`);
      seen.set(p.id, [w.x, w.z]);
      if (!p.way) continue;
      n++;
      onRoad += t.nearest(w.x, w.z).d < 1.5;
    }
  }
  assert.ok(n > 50 && onRoad > 0, `${n}, ${onRoad} on a road`);
  // the same again out of a save
  const p = t.s.parties[0];
  if (p)
    assert.deepEqual(new Trade(N, null, 5, structuredClone(t.save())).where(p, t.day), t.where(p, t.day));
});
test('between two places by a road, the road is taken', () => {
  const t = new Trade(N, null, 5),
    w = t.ways.reduce((a, b) => (b.long > a.long ? b : a)),
    i = t.ways.indexOf(w),
    [a, b] = [0.3, 0.6].map(u => t.on(i, w.long * u)),
    l = N.lead(t, [a.x + 20, a.z], [b.x + 20, b.z]);
  assert.deepEqual(l[0].slice(0, 2), [a.x + 20, a.z]);
  assert.deepEqual(l.at(-1).slice(0, 2), [b.x + 20, b.z]);
  assert.ok(l.some(q => q[2]) && !l.at(-1)[2]);
});
