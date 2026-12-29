// Barrels and baskets by what they hold (base/stores.js), and what is built on to the houses of work of a city (base/annex.js, `add` in base/townplan.js).
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { wrong } from './hooks.mjs';
const { cask, woven, jar, stock, wagon, stillage, LIQUIDS, WOVEN, FRUIT } = await import('base/stores.js'),
  { addition } = await import('base/annex.js'),
  { PLACES } = await import('base/hall.js'),
  { Mason } = await import('base/blocks.js'),
  { TownPlan, house } = await import('base/townplan.js');
const drawn = f => {
    const b = new Mason(0.4);
    f(b);
    assert.equal(wrong(b.p), null);
    return b;
  },
  // as far as it reaches: [from, to] along x, y and z
  size = b =>
    [0, 1, 2].map(k =>
      b.p.reduce(([l, h], v, i) => (i % 3 === k ? [Math.min(l, v), Math.max(h, v)] : [l, h]), [9, -9]),
    ),
  towns = Array.from({ length: 14 }, (_, i) => new TownPlan('town' + i, 7));

test('a barrel is as large as what it holds asks for, and no two are alike', () => {
  const high = Object.fromEntries(
    LIQUIDS.map(holds => [holds, size(drawn(b => cask(b, 0.5, { holds })))[1][1]]),
  );
  assert.ok(high.wine > high.beer && high.beer > high.oil && high.oil > high.spirit, JSON.stringify(high));
  for (const holds of LIQUIDS) {
    const l = [0.11, 0.23, 0.37, 0.52, 0.68, 0.81, 0.93].map(k => drawn(b => cask(b, k, { holds })).p.join());
    assert.equal(new Set(l).size, l.length, holds);
  }
  for (const holds of LIQUIDS) assert.ok(size(drawn(b => stillage(b, 3, 0.3, { holds })))[1][0] > -0.02, `${holds} lies on its stand`); // prettier-ignore
});
test('every basket stands on the ground and is the size it says', () => {
  for (const form of Object.keys(WOVEN))
    for (const holds of [null, ...new Set(Object.values(FRUIT).flat())]) {
      const [x, y] = size(drawn(b => woven(b, 0.3, { form, holds })));
      assert.ok(y[0] > -0.01 && x[1] < WOVEN[form].r * 1.35, `${form} of ${holds}: ${x} ${y}`);
    }
});
test('what is stored stays in the space there is for it', () => {
  const of = [
    'meal',
    'sack',
    'hamper',
    'beer',
    'crate',
    'oil',
    'back',
    'wine',
    'jar',
    'bushel',
    'water',
    'flat',
  ];
  for (let k = 0.05; k < 1; k += 0.13) {
    let n;
    const [x, , z] = size(drawn(b => (n = stock(b, k, { W: 3, D: 1.6, of }))));
    assert.ok(n >= 6, `${n} things`);
    assert.ok(x[0] > -1.75 && x[1] < 1.75 && z[0] > -1.05 && z[1] < 1.05, `${x} ${z}`);
  }
  drawn(b => (jar(b, 0.3), wagon(b, 0.7, { full: 1, tilt: true })));
});
test('stables, smithies and taverns grow where nobody else has the ground', () => {
  const sides = {},
    shapes = new Set();
  for (const plan of towns)
    for (const kind of ['stable', 'smithy', 'tavern']) {
      const p = plan.place(kind);
      if (!p?.add) continue;
      (sides[kind] ??= new Set()).add(p.add.side);
      for (const q of plan.places)
        if (q !== p) assert.ok(Math.hypot(q.x - p.x, q.z - p.z) > (Math.min(p.wide, p.deep) + Math.min(q.wide, q.deep)) / 2, `${plan.key}: ${kind} and ${q.kind}`); // prettier-ignore
      // all of it stands on its own ground, seen from the middle of the house, whose front looks to -z
      const k = (plan.key % 997) / 997,
        P = addition(kind, p.add, k),
        b = drawn(b => (P.shell(b, { gable: true, k }), P.fit(b, { k, food: 2, hay: 1 }))),
        [hx, hz] = house(p),
        [c, s] = [Math.cos(p.yaw), Math.sin(p.yaw)],
        u = (hx - p.x) * c - (hz - p.z) * s,
        v = (hx - p.x) * s + (hz - p.z) * c,
        [x, , z] = size(b);
      assert.ok(-z[1] + v > -p.deep / 2 - 0.9, `${kind} ${p.add.side}: ${-z[1] + v} behind ${-p.deep / 2}`);
      assert.ok(-x[1] + u > -p.wide / 2 - 1.4 && -x[0] + u < p.wide / 2 + 1.4, `${kind} ${p.add.side}: ${-x[1] + u} to ${-x[0] + u} in ${p.wide}`); // prettier-ignore
      shapes.add(b.p.length);
    }
  const n = towns.flatMap(t => t.places.filter(p => p.add)).length;
  assert.ok(n > 20, `${n} of ${3 * towns.length} grew`);
  assert.ok(sides.stable.size > 1, 'not all stables at the same side');
  assert.ok(shapes.size > 0.9 * n, `${shapes.size} shapes for ${n}`);
  assert.equal(addition('stable', undefined, 0.3), PLACES.stable);
});
