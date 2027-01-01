// Falls (base/tumble.js): whoever is knocked down goes the way the blow went, as a loose body, and then is somebody again.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Bout, HALF } = await import('base/boxing.js'),
  { Tumble } = await import('base/tumble.js'),
  begun = (seed, o = {}) => {
    const b = new Bout(seed, o, o);
    while (b.stage !== 'boxes') b.step(1 / 50);
    b.step(0.8);
    return b;
  },
  falls = (seed, blow) =>
    new Tumble(begun(seed).men[0].made(), { x: 0, z: 0, yaw: 0 }, { who: seed / 7, tone: 0.5, ...blow }),
  loose = T => {
    let t = 0;
    while (T.loose) (T.step(1 / 50), (t += 1 / 50));
    return t;
  };

test('somebody falls the way they were struck, and soon it is over', () => {
  const ways = { back: [0, 0.2, 3], right: [3, 0.2, 0], left: [-3, 0.2, 0], on: [0, 0.2, -3] };
  for (const [k, to] of Object.entries(ways)) {
    let along = 0;
    for (let s = 1; s < 9; s++) {
      const T = falls(s, { part: 'head', to }),
        t = loose(T);
      assert.ok(t > 0.6 && t < 2.3, `${k}: ${t} s`);
      assert.ok(T.a.every(Number.isFinite));
      assert.ok(T.a[1] < -0.7, 'on the ground');
      // where the head has come to, from the hips
      const x = -Math.sin(T.yaw),
        z = -Math.cos(T.yaw);
      along += (T.x + 0.6 * x) * to[0] + (T.z + 0.6 * z) * to[2];
    }
    assert.ok(along > 8, `${k}: ${along}`);
  }
});
test('no two falls are the same, and they do not all end the same way up', () => {
  const l = [];
  for (let s = 0; s < 24; s++) {
    const a = s * 0.9,
      T = falls(s, { part: s % 5 ? 'head' : 'body', to: [2.5 * Math.sin(a), 0.2, 2.5 * Math.cos(a)], awake: s % 2 > 0, tone: (s % 7) / 7 }); // prettier-ignore
    loose(T);
    l.push(T);
  }
  assert.ok(new Set(l.map(T => T.lies)).size > 1);
  for (const A of l) for (const B of l) if (A !== B) assert.ok(A.a.some((v, i) => Math.abs(v - B.a[i]) > 0.05)); // prettier-ignore
});
test('however they lie, they get up by themselves and stand, or turn over and stay', () => {
  for (let s = 0; s < 16; s++) {
    const T = falls(s, { to: [3 * Math.cos(s), 0, 3 * Math.sin(s)] });
    loose(T);
    if (s % 3 === 0) {
      T.turns();
      for (let i = 0; i < 300; i++) T.step(1 / 50);
      assert.ok(!T.up && T.a[1] < -0.6);
    }
    T.rises(3);
    let n = 0,
      was = Float64Array.from(T.a);
    while (!T.up && n++ < 400) {
      T.step(1 / 50);
      // nothing snaps
      const far = Math.max(...T.a.map((v, i) => (i < 3 ? Math.abs(v - was[i]) : 0)));
      assert.ok(far < 0.08 || T.up, `${far} m in one step`);
      was = Float64Array.from(T.a);
    }
    assert.ok(T.up && Math.abs(T.a[1]) < 0.06, `${s}: ${T.a[1]}`);
  }
});
test('a bout with falls in it goes the same whether anybody looks or not, and nobody lies outside the ropes', () => {
  let downs = 0;
  for (let s = 1; s < 4; s++) {
    const a = new Bout(s, { heart: 0.9 }, { heart: 0.9 }),
      b = new Bout(s, { heart: 0.9 }, { heart: 0.9 });
    while (!a.over && a.t < 400) {
      a.step(1 / 50);
      for (const m of a.men) {
        void m.look;
        if (m.tumble) ((downs += 1 / 50), assert.ok(Math.max(Math.abs(m.x), Math.abs(m.z)) < HALF));
      }
      b.step(1 / 50);
      assert.deepEqual([a.men[0].x, a.men[1].z], [b.men[0].x, b.men[1].z]);
    }
  }
  assert.ok(downs > 10);
});
