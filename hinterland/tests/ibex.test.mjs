// Wild goats (base/ibex.js, js/ibex.js): that they live on open ledges, go up when somebody comes, are nearer from above, and are hunted.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.matchMedia ??= () => ({ matches: false });
const { Ibex, at, wary } = await import('base/ibex.js'),
  { herdsNear, herdOf } = await import('hinterland/js/ibex.js'),
  { sample, water } = await import('hinterland/js/map.js'),
  { YEAR } = await import('base/season.js');
const stage = { eye: { x: 0, y: 2, z: 0, yaw: 0 }, mat: () => null, scene: { add() {} } },
  mean = l => l.reduce((a, b) => a + b, 0) / l.length;

function herd(o, date) {
  const calls = [],
    g = new Ibex(stage, {}, { h: sample, date: () => date.now, year: YEAR, herds: () => [o] }, { say: w => calls.push(w), bodies: { draw() {} } }); // prettier-ignore
  g.hunt = true;
  return { g, calls, run: (t, who, v = 0, each) => { for (let i = 0; i < t; i += 0.05) { g.update(0.05, who, v); each?.(g.shown); } } }; // prettier-ignore
}
const far = { x: 0, y: -500, z: 1e4 },
  all = herdsNear(0, -1500, 4500),
  mothers = all.find(o => !o.males && o.ledges.length > 5),
  rams = all.find(o => o.males && o.n > 3);

test('herds live high up, on ledges over a drop, dry, with a meadow in reach, and there are not too many', () => {
  assert.ok(all.length > 15 && all.length < 90, `${all.length}`);
  assert.ok(herdsNear(0, 0, 1000).length > 0); // some that can be seen from the valley
  assert.equal(herdsNear(0, 6000, 1500).length, 0); // none in the sand
  for (const o of all) {
    assert.ok(o.ledges.length >= 4 && o.meadows.length);
    for (const l of o.ledges) {
      assert.ok(water(l.x, l.z) < l.y);
      assert.ok(l.y - sample(l.x - Math.sin(l.yaw) * 8, l.z - Math.cos(l.yaw) * 8) > 5);
    }
  }
  const [i, j] = all[0].id.slice(5).split(',').map(Number);
  assert.equal(herdOf(i, j), all[0]);
});
test('they graze early and late, lie on the rock at noon, and walk between the two', () => {
  assert.deepEqual([0.01, 0.1, 0.3, 0.5, 0.8].map(at), ['lie', 'graze', 'lie', 'graze', 'sleep']);
  const date = { now: 90.3 },
    { g, run } = herd(mothers, date);
  run(1, far);
  assert.ok(g.shown.some(b => b.lie > 0.9));
  // the hour in which they set out, minute by minute
  date.now = 90.399;
  run(1, far);
  const from = g.shown.map(b => [b.x, b.z]);
  date.now = 90.401;
  let jump = 0;
  const was = new Map();
  run(240, far, 0, l => {
    for (const b of l) {
      const p = was.get(b);
      if (p) jump = Math.max(jump, Math.hypot(b.x - p[0], b.z - p[1]));
      was.set(b, [b.x, b.z]);
      assert.ok([b.x, b.y, b.z, b.yaw, b.low, b.tip, b.hop].every(Number.isFinite));
    }
  });
  assert.ok(jump < 0.4, `${jump}`);
  assert.ok(g.shown.some((b, i) => Math.hypot(b.x - from[i][0], b.z - from[i][1]) > 10));
  const near = g.shown.filter(b => mothers.meadows.some(m => Math.hypot(m.x - b.x, m.z - b.z) < 14));
  assert.ok(near.length > g.shown.length * 0.6, `${near.length} of ${g.shown.length}`);
});
test('somebody from below is whistled at and they go up; from above one gets nearer', () => {
  assert.ok(wary(3, 10) < wary(3, -10) * 0.6 && wary(0, 0) < wary(3, 0));
  const { g, calls, run } = herd(mothers, { now: 90.45 });
  run(1, far);
  const b = g.shown[0],
    who = { x: b.x + 25, y: b.y - 12, z: b.z };
  const d0 = Math.min(...g.shown.map(b => Math.hypot(b.x - who.x, b.z - who.z)));
  run(25, who, 3);
  assert.deepEqual(calls, ['whistle']);
  const d1 = Math.min(...g.shown.map(b => Math.hypot(b.x - who.x, b.z - who.z)));
  assert.ok(d1 > d0 + 12, `${d0} ${d1}`);
  assert.ok(mean(g.shown.map(b => b.y)) > who.y + 8);
});
test('old males rear up and bring their horns together; kids are there in summer only', () => {
  const { g, calls, run } = herd(rams, { now: 10.45 });
  let up = 0;
  run(600, far, 0, l => (up = Math.max(up, ...l.map(b => b.tip))));
  assert.ok(up > 0.6 && calls.includes('clash'), `${up} ${calls}`);
  const kids = day => { const h = herd(mothers, { now: day }); h.run(0.2, far); return h.g.shown.filter(b => b.kid).length; }; // prettier-ignore
  assert.ok(kids(30.1) > 0);
  assert.equal(kids(90.1), 0);
});
test('one that is killed comes down to where the ground holds it, and is missing from the herd', () => {
  const { g, run } = herd(mothers, { now: 90.3 }),
    lost = [];
  g.gone = () => lost.length;
  g.onDead = b => lost.push(b);
  run(0.2, far);
  const n = g.shown.length,
    b = g.shown[1],
    y = b.y;
  assert.equal(g.struck({ x: b.x + 1, y, z: b.z }, 0, 3, 9, g.marks(b, 5).find(m => m.id === b)), b); // prettier-ignore
  assert.ok(b.meat >= 4 && lost.length === 1);
  run(60, { x: b.x + 400, y: -500, z: b.z });
  assert.ok(b.still && b.y <= y + 0.3 && Math.abs(b.y - sample(b.x, b.z)) < 0.3);
  g.hide();
  g.wait = 0;
  run(0.2, far);
  assert.equal(g.shown.length, n - 1);
});
