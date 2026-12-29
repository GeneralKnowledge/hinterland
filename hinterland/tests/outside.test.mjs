// The settlement outside the gates (js/outside.js) and what it is built of (base/shanty.js), without a picture.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { wrong } from './hooks.mjs';
globalThis.matchMedia ??= () => ({ matches: false });
const { TownPlan, beside } = await import('base/townplan.js');
const { settle, fromPlan, grown, DITCH, GOODS } = await import('hinterland/js/outside.js');
const { Mason } = await import('base/blocks.js');
const { fringe } = await import('hinterland/js/fringe.js');
const { shiresNear } = await import('weald/js/shire.js');
const { waysNear } = await import('hinterland/js/outskirts.js');
const S = await import('base/shanty.js');

const { hypot, cos, sin, abs } = Math,
  plans = [1, 2, 3].map(i => {
    const plan = new TownPlan('town' + i, 7);
    return fromPlan(plan, beside, (g, i) => [1, 0.5, 0.3][i] ?? 0.2);
  }),
  one = plans.map((p, i) => settle(17 + i, p, { many: 90 })),
  what = o => [o.kind, o.x, o.z, o.yaw];
const corners = (o, by = 0) => [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].map(([a, b]) => {
  const u = a * (o.wide / 2 - by), v = b * (o.deep / 2 - by), c = cos(o.yaw), s = sin(o.yaw);
  return [o.x + u * c + v * s, o.z - u * s + v * c];
}); // prettier-ignore
const over = (o, x, z, by) => {
  const u = x - o.x,
    v = z - o.z,
    c = cos(o.yaw),
    s = sin(o.yaw);
  return abs(u * c - v * s) < o.wide / 2 - by && abs(u * s + v * c) < o.deep / 2 - by;
};

test('it grows: a smaller one is the same one, earlier', () => {
  const few = settle(17, plans[0], { many: 30 });
  assert.equal(few.things.length, 30);
  assert.deepEqual(few.things.map(what), one[0].things.slice(0, 30).map(what));
});
test('every number is a number, and there is what somebody needs who arrives in the evening', () => {
  for (const { things, ways } of one) {
    assert.equal(wrong([things.map(what), ways.map(w => w.pts)]), null);
    for (const k of ['wagons', 'wash', 'stall', 'hut', 'fire'])
      assert.ok(things.some(o => o.kind === k), k); // prettier-ignore
  }
});
test('nothing stands in a road, in the ditch, or in something else', () => {
  one.forEach(({ things }, i) => {
    const p = plans[i];
    for (const o of things) {
      for (const [x, z] of corners(o)) {
        assert.ok(p.off(x, z) >= DITCH - 0.01, `${o.kind} ${p.off(x, z)}`);
        assert.ok(p.roads.every(r => hypot(r.x - x, r.z - z) > r.half));
      }
      for (const q of things)
        if (q !== o && hypot(q.x - o.x, q.z - o.z) < 20)
          for (const [x, z] of corners(o, 0.5)) assert.ok(!over(q, x, z, 0.5), `${o.kind} in ${q.kind}`);
    }
  });
});
test('whoever rules pushes it back, and some creep nearer again', () => {
  const near = l => Math.min(...l.things.map(o => o.off)),
    strict = near(settle(17, plans[1], { many: 60, back: 70, dare: 0 })),
    lax = near(settle(17, plans[1], { many: 60, back: 70, dare: 0.5 }));
  assert.ok(strict >= 70, `${strict}`);
  assert.ok(lax < strict && lax >= DITCH, `${lax}`);
});
test('it has no fixed most, and its paths become streets', () => {
  const big = settle(17, plans[1], { many: 420 });
  assert.equal(big.things.length, 420);
  assert.ok(big.ways.filter(w => w.kind === 'street').length > 3);
  const l = big.things.filter(o => o.kind === 'hut'),
    now = l.map(o => grown(o, 420, 3)),
    then = l.map(o => grown(o, 420, 50));
  assert.ok(
    now.every(k => k <= 1),
    'nobody builds in stone in three years',
  );
  assert.ok(
    then.filter(k => k >= 3).length > l.length * 0.2 && then.some(k => k <= 1),
    'and never all of them',
  );
  l.forEach((o, i) => assert.ok(then[i] >= now[i]));
});
test('a village has a small one', () => {
  for (const i of [1, 2, 3]) {
    const plan = new TownPlan('hamlet' + i, 7, { people: 140 });
    if (!plan.gates.length) continue;
    const l = settle(i, { ...fromPlan(plan, beside, () => 0.12), near: 6 }, { many: 7 });
    assert.equal(l.things.length, 7);
  }
});
test('no two huts are the same, and all of it can be drawn', () => {
  const g = (x, z) => 0.05 * x - 0.03 * z,
    seen = new Set();
  let most = 0;
  const draw = (name, f) => {
    const b = new Mason(0.3);
    f(b);
    assert.ok(b.p.length > 100 && b.p.every(Number.isFinite), name);
    most = Math.max(most, b.p.length / 9);
    return b.p.slice(0, 600).join();
  };
  for (let i = 0; i < 40; i++) {
    const k = (i + 0.5) / 40;
    seen.add(draw('hut', b => S.hut(b, { W: 2.5 + k, D: 2.4, seed: k, years: (i % 5) / 4 }, g)));
    seen.add(
      draw('narrow', b => S.narrow(b, { W: 2.5 + k, D: 2.4, seed: k, floors: 1 + (i % 3), dry: i % 2 }, g)),
    );
  }
  assert.equal(seen.size, 80);
  for (const sells of new Set(GOODS)) draw(sells, b => S.booth(b, { seed: 0.4, sells }, g));
  for (const k of ['alebench', 'shelter', 'hearth', 'rest', 'well', 'wagons'])
    draw(k, b => S[k](b, { seed: 0.6 }, g));
  assert.ok(most < 9000, `${most} triangles in one of them`);
});

test('at the edge of a village only a few stop, clear of houses and roads, and what goes with a hut stands by a hut', () => {
  const all = shiresNear(-1000, 4000, 3500).flatMap(o => o.places.filter(p => p.folk)).map(h => ({ ...h, plots: h.homes })), // prettier-ignore
    of = (h, huts) => {
      const houses = h.plots.filter(p => !p.out).length,
        { state, ...place } = fringe(h, { houses, huts }, waysNear(h.x, h.z, 170));
      return { state, place, l: settle(31, { ...place, ground: () => 0 }, state) };
    },
    total = [0, 0];
  for (const h of all)
    for (const huts of [0, 2]) {
      const { place, state, l } = of(h, huts);
      total[huts / 2] += l.things.length;
      assert.equal(wrong([l.things.map(what), l.ways.map(w => w.pts)]), null);
      assert.ok(l.things.length < Math.max(15, h.plots.filter(p => !p.out).length), `${h.name} ${l.things.length}`);
      assert.ok(!l.things.some(o => o.kind === 'hut'), "the huts are the village's own");
      if (!state.had.length) assert.ok(!l.things.some(o => ['pen', 'patch', 'line', 'fire'].includes(o.kind)), h.name); // prettier-ignore
      for (const o of l.things)
        if (['pen', 'patch', 'line', 'fire'].includes(o.kind)) assert.ok(state.had.some(q => hypot(q.x - o.x, q.z - o.z) < 11), `${h.name}: ${o.kind}`); // prettier-ignore
      for (const o of l.things)
        for (const [x, z] of corners(o)) {
          assert.ok(h.plots.every(p => hypot(p.x - x, p.z - z) > hypot(p.w, p.d) / 2 - 0.8), `${h.name}: ${o.kind} in a house`); // prettier-ignore
          assert.ok(place.roads.every(r => hypot(r.x - x, r.z - z) > r.half));
        }
    }
  console.log(all.length, 'villages', total);
  assert.ok(total[1] > total[0]);
  // where nobody comes by, nobody stops
  const { state, ...place } = fringe(all[0], { houses: 4 }, []);
  assert.equal(settle(31, { ...place, ground: () => 0 }, { ...state, many: 5 }).things.length, 0);
});
