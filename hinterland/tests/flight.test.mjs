// How arrows fly (base/flight.js, base/arrows.js): as they leave the string and as the wind has it, and nothing knows beforehand whether they will hit.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Air, flies, lays, rough, strays } = await import('base/flight.js'),
  { Arrows } = await import('base/arrows.js');

const FROM = { x: 0, y: 1.5, z: 0 },
  sky = (z = 0.55, w = 500) => ({ U: { uBreeze: { value: { x: 0.8, y: 0.6, z, w } } }, put() {} });
// Where it comes past the line at that distance: [aside, up].
const past = (how, D, air, kind = 'shaft') => {
  const o = { ...FROM, ...how, kind };
  let was = o;
  while (o.z > -D && o.y > -200) {
    was = { ...o };
    flies(o, 1 / 60, air);
  }
  const k = (-D - was.z) / (o.z - was.z || -1);
  return [was.x + (o.x - was.x) * k, was.y + (o.y - was.y) * k];
};
test('somebody who can judge it lays it on the spot, low or high, with the wind or without', () => {
  for (const [D, v, high] of [
    [8, 44],
    [40, 44],
    [90, 44],
    [60, 31, true],
    [15, 21],
  ])
    // prettier-ignore
    for (const wind of [[0, 0], [5, -3]]) {
      const l = lays(FROM, { x: 0, y: 1.1, z: -D }, v, { high, wind }),
        [x, y] = past(l, D, { at: () => wind });
      assert.ok(Math.hypot(x, y - 1.1) < 0.12, `${D} m: ${x.toFixed(2)} ${y.toFixed(2)}`);
      if (high) assert.ok(l.pitch > 0.78);
    }
});
test('near, the wind is nothing; further off it carries it away, more and more', () => {
  const wind = { at: () => [5, 0] },
    off = D => Math.abs(past(lays(FROM, { x: 0, y: 1.1, z: -D }, 44), D, wind)[0]);
  assert.ok(off(10) < 0.04, `${off(10)}`);
  assert.ok(off(25) < 0.2, `${off(25)}`);
  assert.ok(off(50) > 0.25 && off(90) > 3 * off(50) * 0.9, `${off(50)} ${off(90)}`);
  assert.ok(off(150) > 3);
});
test('it comes in gusts: the same aim does not give the same shot', () => {
  const far = [],
    near = [];
  for (let w = 0; w < 4000; w += 97) {
    const air = new Air(sky(0.55, w));
    far.push(past(lays(FROM, { x: 0, y: 1.1, z: -110 }, 44), 110, air)[0]);
    near.push(past(lays(FROM, { x: 0, y: 1.1, z: -12 }, 44), 12, air)[0]);
  }
  const wide = l => Math.max(...l) - Math.min(...l);
  assert.ok(wide(far) > 0.6, `${wide(far)}`); // broader than anybody is
  assert.ok(wide(near) < 0.06, `${wide(near)}`);
  assert.deepEqual(new Air(sky(0)).at(3, 4), [0, 0]);
});
test('knowing the exact spot makes nothing far away certain, and near it is enough', () => {
  // somebody who stands there, and a point that never wanders: what no hand can do
  const hits = (D, shots, n = 700) => {
    const aim = lays(FROM, { x: 0, y: 1.1, z: -D }, 44);
    let l = 0;
    for (let i = 0; i < n; i++) {
      const own = () => strays(rough(shots)),
        yaw = aim.yaw + own(),
        p = aim.pitch + own(),
        v = 44 * (1 + 1.5 * own()),
        air = new Air(sky(0.7, i * 131)),
        c = Math.cos(p) * v,
        [x, y] = past({ vx: -Math.sin(yaw) * c, vy: Math.sin(p) * v, vz: -Math.cos(yaw) * c }, D, air);
      if (Math.abs(x) < 0.24 && y > 0 && y < 1.75) l++;
    }
    return l / n;
  };
  assert.ok(hits(10, 0) > 0.95 && hits(20, 0) > 0.65);
  const novice = hits(100, 0, 1500);
  assert.ok(novice > 0.003 && novice < 0.2, `${novice}`);
  assert.ok(hits(40, 400) > hits(40, 0) + 0.1);
  assert.ok(hits(150, 400) < 0.06);
});
test('the earth turns under it, by a hand over a very long way and to the right', () => {
  const [x] = past(lays(FROM, { x: 0, y: 1.1, z: -170 }, 60), 170, null),
    straight = lays(FROM, { x: 0, y: 1.1, z: -170 }, 60).yaw;
  assert.ok(Math.abs(x) < 0.05); // whoever is as good as that allows for it
  assert.ok(straight > 0 && straight < 0.002);
});
// Somebody without bones who stands there, or an animal, and what is let go of at them.
const range = () => {
  const met = [],
    mark = { id: 1, x: 0, y: 0, z: -14, high: 1.1, of: {} },
    people = { marks: (o, r) => (Math.hypot(o.x - mark.x, o.z - mark.z) < r ? [mark] : []) },
    a = new Arrows({ put() {} }, null, { stops: (x, y) => y < 0, people, onHit: m => (met.push(m), true) });
  return { a, mark, met, run: s => { for (let t = 0; t < s; t += 1 / 30) a.update(1 / 30); } }; // prettier-ignore
};
test('it hits who is there when it comes, and nobody who has stepped aside', () => {
  const aim = lays(FROM, { x: 0, y: 1.1, z: -14 }, 44);
  let { a, met, mark, run } = range();
  a.shoot(FROM, aim, { speed: 44, hurt: 1 });
  run(1);
  assert.equal(met.length, 1);
  ({ a, met, mark, run } = range());
  a.shoot(FROM, aim, { speed: 44, hurt: 1 });
  a.update(1 / 30);
  mark.x = 2;
  run(1);
  assert.equal(met.length, 0);
});
