// Where those who run away run to (base/refuge.js): behind a door they hold shut, out by the window, up on something low.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Refuge, ledge } = await import('base/refuge.js'),
  { Mason } = await import('base/blocks.js'),
  { climb, drop, ACTS } = await import('base/acts.js'),
  { pose } = await import('base/acting.js'),
  { rng } = await import('base/random.js');
const world = { age: p => p.age },
  flat = () => 0,
  folk = (seed, n, { window = null, solids = null } = {}) => {
    Math.random = rng(seed);
    const people = {
        land: { up: flat },
        rooms: 0,
        refuge: () => ({ id: 'house', way: [[2, -8], [6, -8]], door: { x: 6, z: -8 }, window, rooms: () => (people.rooms++, [{ x: 6, z: -12, y: 0.2, yaw: 0 }, { x: 7, z: -12, y: 0.2, yaw: 0 }]) }), // prettier-ignore
        solids: solids && (() => solids),
        wounds: { add: (p, k) => (people.hurt ??= []).push(k) },
      },
      R = new Refuge(people),
      st = { x: 0, y: 0, z: 4 },
      l = Array.from({ length: n }, (_, i) => ({
        id: i,
        f: { x: 0.4 * i, z: 0, yaw: 0, t: 0, end: 8, mode: 'flee', vx: 0, vz: 0 },
        o: { p: { id: i, age: 30 }, world, x: 0, y: 0, z: 0 },
      }));
    let jump = 0;
    const step = (dt = 1 / 30) => {
      R.update(dt, st);
      for (const { id, f, o } of l) {
        const was = [f.x, f.z, f.mode];
        f.t += dt;
        o.unseen = false;
        o.plays = null;
        if (!R.moves(id, f, o, st, dt) && f.mode === 'flee') {
          const v = R.flees(id, f, o, st, dt);
          if (v) ((f.x += v[0] * dt), (f.z += v[1] * dt));
        }
        if (!o.unseen && was[2] === f.mode) jump = Math.max(jump, Math.hypot(f.x - was[0], f.z - was[1]));
      }
    };
    return { R, st, l, people, step, jump: () => jump };
  };
test('they run to the door by the way they were told, go in, and hold it', () => {
  const c = folk(3, 4);
  for (let i = 0; i < 200; i++) c.step();
  assert.ok(c.l.every(({ f, o }) => f.mode === 'in' && o.unseen));
  assert.equal(c.R.holds('house').n, 4);
  assert.equal(c.R.holds('another'), null);
  assert.ok(c.jump() < 0.25);
});
test('the more there are behind it the longer it holds; then they are found inside', () => {
  const many = n => {
    let all = 0;
    for (let s = 0; s < 12; s++) {
      const c = folk(20 + s, n);
      for (let i = 0; i < 200; i++) c.step();
      c.st.x = 6;
      c.st.z = -7;
      let k = 1;
      while (!c.R.holds('house').push()) k++;
      all += k;
      c.step();
      assert.ok(
        c.l.every(({ f, o }) => f.mode === 'cornered' && !o.unseen && o.y === 0.2 && ACTS[o.plays.name]),
      );
      assert.equal(c.R.holds('house'), null);
    }
    return all / 12;
  };
  const [one, four] = [many(1), many(4)];
  assert.ok(one >= 1 && four > one + 1.5, `${one} and ${four}`);
});
test('some leave by the window, one after another, and are on their feet or lame down there', () => {
  let out = 0;
  for (let s = 0; s < 8; s++) {
    const c = folk(40 + s, 4, { window: { x: 6, y: 3, z: -8.4, yaw: 0 } });
    for (let i = 0; i < 200; i++) c.step();
    while (!c.R.holds('house').push());
    c.st.z = 40;
    const seen = new Set();
    let high = 0;
    for (let i = 0; i < 700; i++) {
      c.step();
      for (const { id, f, o } of c.l)
        if (f.up?.leg === 'drops') (seen.add(id), (high = Math.max(high, f.up.h)));
    }
    out += seen.size;
    if (seen.size) assert.ok(Math.abs(high - 3) < 0.01);
    for (const { id, f } of c.l) if (seen.has(id)) assert.equal(f.mode, 'flee');
  }
  assert.ok(out > 8 && out < 28, `${out} of 32`);
});
test('whoever is left alone comes out again', () => {
  const c = folk(5, 2);
  for (let i = 0; i < 200; i++) c.step();
  c.st.z = 60;
  for (let i = 0; i < 2200; i++) c.step();
  assert.ok(c.l.every(({ f }) => f.mode === 'back' && f.x === 6 && f.z === -8));
});
test('something low and broad can be climbed; a post, a roof ridge and a tower cannot', () => {
  const box = (w, h, d) => {
    const b = new Mason(0.4);
    b.block(0, 0, 0, w, h, d, {});
    return [{ d: { x: 0, y: 0, z: -4, yaw: 0.3 }, solids: b.solids }];
  };
  const at = l => ledge(l, 0, 0, 0, 0, 4, flat);
  const L = at(box(3, 1.8, 3));
  assert.ok(L && Math.abs(L.h - 1.8) < 0.05, JSON.stringify(L));
  assert.equal(at(box(0.2, 1.8, 0.2)), null);
  assert.equal(at(box(3, 5, 3)), null);
  assert.equal(at([]), null);
});
test('climbing, jumping and hanging: the feet and hands are where they should be at every height', () => {
  const a = new Float64Array(80);
  for (let h = 0.9; h < 4.3; h += 0.3) {
    const D = drop(h),
      H = drop(h, true);
    if (h < 2.7) {
      const C = climb(h);
      pose(C.name, C.long, a);
      assert.ok(a[1] > h - 0.75, `at the top of ${h.toFixed(1)} the hips are at ${(0.95 + a[1]).toFixed(2)}`);
    }
    for (const d of [D, H]) {
      assert.ok(d.falls < d.lands && d.lands < d.long);
      // no faster than somebody falls
      let was = null;
      for (let t = 0; t < d.long; t += 1 / 60) {
        pose(d.name, t, a);
        assert.ok(a.every(Number.isFinite));
        if (was !== null) assert.ok(was - a[1] < 0.24, `${d.name} at ${t.toFixed(2)}: ${(was - a[1]).toFixed(2)} m in a sixtieth of a second`); // prettier-ignore
        was = a[1];
      }
    }
  }
});
