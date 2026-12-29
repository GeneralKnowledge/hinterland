// Several with bare hands who take hold of whoever keeps beating somebody (base/piles.js).
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Piles } = await import('base/piles.js'),
  { rng } = await import('base/random.js');
const crowd = (seed, n) => {
  Math.random = rng(seed);
  const fray = new Map(),
    at = new Map(),
    me = { yaw: 0.7, up: true, gear: -1, wear: 0 },
    st = { x: 5, y: 0, z: -3 },
    seen = { p: null },
    P = new Piles({ fray, me: () => me, onPiled: p => (seen.p = p) });
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.28 + 0.2,
      f = {
        x: st.x + 1.3 * Math.sin(a),
        z: st.z + 1.3 * Math.cos(a),
        yaw: 0,
        mode: 'fight',
        foe: 'you',
        fists: true,
        t: 0,
        next: 0,
      };
    fray.set(i, f);
    at.set(i, { id: i, x: f.x, y: 0, z: f.z, yaw: 0 });
  }
  const step = (dt = 1 / 30) => {
    P.update(dt, st);
    for (const f of fray.values()) ((f.t += dt), (f.stun = Math.max(0, (f.stun ?? 0) - dt)));
    for (const o of at.values()) o.tug = null;
    P.after(dt, at, st);
  };
  return { P, fray, at, me, st, seen, step };
};
test('one or two box; three or more take hold, never more than there are arms for', () => {
  for (const n of [1, 2]) {
    const c = crowd(1, n);
    for (let i = 0; i < 300; i++) c.step();
    assert.equal(c.P.began, 0);
  }
  const c = crowd(1, 8);
  let most = 0;
  for (let i = 0; i < 300; i++) (c.step(), (most = Math.max(most, c.P.list.length)));
  assert.ok(most >= 2 && most <= 4, `${most}`);
});
test("they stand each at a place of their own, within arm's reach, and go where the other goes", () => {
  const c = crowd(3, 7);
  for (let i = 0; i < 400; i++) {
    c.st.x += 0.6 / 30;
    c.step();
    const l = c.P.list.filter(h => h.t > 0.7);
    for (const h of l) {
      const o = c.at.get(h.id),
        [T] = o.tug ?? [];
      if (!T) continue;
      const reach = Math.hypot(T.at[0] - o.x, T.at[2] - o.z);
      assert.ok(reach < 0.8, `a hand ${reach.toFixed(2)} m away`);
      assert.ok(Math.hypot(o.x - c.st.x, o.z - c.st.z) > 0.42, 'inside whom they hold');
      for (const q of l)
        if (q !== h) assert.ok(Math.hypot(q.f.x - h.f.x, q.f.z - h.f.z) > 0.3, 'two in one place');
    }
  }
  assert.ok(c.P.began > 2);
});
test('whoever is held throws them off, sooner one than four, and nobody hangs on for ever', () => {
  const tries = n => {
    let sum = 0;
    for (let seed = 1; seed < 20; seed++) {
      const c = crowd(seed, 6);
      for (let i = 0; i < 900 && c.P.list.length < n; i++) c.step();
      const was = c.P.thrown;
      let k = 0;
      while (c.P.thrown === was && k < 40) (c.seen.p?.wrench() ?? c.P.wrench(c.st), k++);
      sum += k;
    }
    return sum / 19;
  };
  const one = tries(1),
    four = tries(4);
  assert.ok(one >= 1 && one < 5 && four > one, `${one} and ${four}`);
  const c = crowd(5, 5);
  for (let i = 0; i < 200; i++) c.step();
  c.me.up = false;
  c.step();
  assert.equal(c.P.list.length, 0);
  assert.equal(c.seen.p, null);
  for (const f of c.fray.values()) assert.ok(!f.piled);
});
