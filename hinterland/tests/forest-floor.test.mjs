// What lies on the forest floor follows from the trees, the dead wood and the time of year.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Understorey, FUNGI } = await import('base/understorey.js');

let year = 0.6;
const names = ['oak', 'beech', 'fir', 'birch'],
  trees = [];
for (let i = 0; i < 4000; i++)
  trees.push({
    x: (i % 64) * 8 + 0.3 * (i % 7),
    z: Math.floor(i / 64) * 8,
    y: 0,
    s: 0.6 + 0.1 * (i % 6),
    kind: i % 4,
  });
const logs = ['fallen', 'fallen2', 'rotten', 'stump'].flatMap((kind, k) =>
  Array.from({ length: 30 }, (_, i) => ({
    id: `${k}:${i}`,
    kind,
    x: 20 * i,
    y: 0,
    z: 100 * k,
    yaw: i,
    slope: [0, 0],
  })),
);
const stage = { mat: () => undefined, scene: { add() {} }, before: [] };
const make = ground =>
  new Understorey(stage, {
    grove: { kinds: names.map(() => ({ trunk: 0.5 })), about: () => trees },
    kind: t => names[t.kind],
    sample: () => 0,
    out: { rock: 0, hue: 0.8, ...ground },
    dead: () => logs,
    year: () => year,
  });
const all = u => u.near(250, 250, 9999);

test('the same wood always has the same floor', () => {
  assert.deepEqual(all(make()), all(make()));
});
test('mushrooms stand by the trees they belong to', () => {
  const u = make();
  let n = 0;
  for (const t of trees)
    for (const o of u.about(t)) if (o.name) assert.ok(FUNGI[o.name].by.includes(names[t.kind]), `${o.name} by ${names[t.kind]}`), n++; // prettier-ignore
  assert.ok(n > 200);
});
test('in spring there is only what lives on dead wood', () => {
  year = 0.1;
  const spring = new Set(all(make()).map(o => o.name).filter(Boolean)); // prettier-ignore
  year = 0.6;
  const autumn = new Set(all(make()).map(o => o.name).filter(Boolean)); // prettier-ignore
  assert.deepEqual([...spring], ['bracket']);
  assert.equal(autumn.size, Object.keys(FUNGI).length);
});
test('nothing lies in water or on trodden ground', () => {
  for (const rock of [-0.4, 0.24]) {
    const u = make({ rock });
    assert.ok(trees.every(t => u.about(t).length === 0));
  }
});
test('it is a restrained wood: most trees have no mushrooms, and ant hills are rare', () => {
  const u = make(),
    some = trees.filter(t => u.about(t).some(o => o.name)).length / trees.length,
    hills = trees.filter(t => u.about(t).some(o => o.shape === 'hill')).length / trees.length;
  assert.ok(some < 0.35, `${some}`);
  assert.ok(hills > 0 && hills < 0.04, `${hills}`);
});
