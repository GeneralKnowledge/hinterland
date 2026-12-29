// The moves of the planned fights, loose enough for any fight (base/flows.js): each meets somebody wherever they stand, without a stretched arm, a jump or a
// blade through whoever holds it.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { Moves, PART } = await import('base/moves.js');
const { moved, Solid } = await import('base/solid.js');
const { swing, during, strike, ways, placed, parries, stops, TAKES } = await import('base/swing.js');
const { FLOWS, flow, open } = await import('base/flows.js');
const { rng } = await import('base/random.js');
const moves = new Moves(),
  d = new Float32Array(128),
  far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])),
  SWORD = { long: 0.93 },
  names = Object.keys(FLOWS);
Math.random = rng(77); // the same every time
// Somebody at a place who faces a way, as something that can be hit.
const body = o => {
  const out = new Float32Array(128);
  moves.write(moves.sample('idle-sword', 0.6), out, 0);
  return Solid.from(out, 0, o, { gear: -1 });
};
// Everything about one of them at a moment: the pose as it is drawn, and what the rules say.
const seen = (c, t) => {
  const s = c.q.swing,
    a = moves.sample('idle-sword', 0.4);
  if (s.after) parries(moves, a, c.stops, { long: s.long }, 1, d, 0);
  const q = strike(moves, a, s, t, d, 0);
  moves.write(a, d, 0);
  const hand = moved(d, 0, PART.grip, [0.23, 0.84, 0]);
  return { q, hand, tip: moved(d, 0, PART.grip, [0.23, 0.84, -s.long]), solid: Solid.from(d, 0, { x: 0, y: 0, z: 0, yaw: 0 }) }; // prettier-ignore
};
const cases = (name, n = 60) => {
  const r = rng(name.length * 31 + 7),
    F = FLOWS[name];
  return Array.from({ length: n }, (_, i) => {
    const D = F.near + (F.far - F.near) * (0.1 + 0.8 * r()),
      a = r() * 6.28,
      me = { x: 3, y: 0, z: -2, yaw: a, tall: 0.94 + 0.12 * r(), id: i * 13 + 1, skill: 0.5 + 0.5 * r() },
      foe = { x: 3 - Math.sin(a) * D, y: 0, z: -2 - Math.cos(a) * D, yaw: a + Math.PI + 0.5 * (r() - 0.5), tall: 0.94 + 0.12 * r() }, // prettier-ignore
      back = swing({ at: [0.05, 1.3, -D], way: [0, 1, 1.5, 0.75, 0.25][i % 5] * Math.PI, lands: 0.6 }),
      by = { swing: back, from: () => foe, yaw: () => foe.yaw };
    return { me, foe, by, D, q: flow(name, me, SWORD, foe, { by }), stops: stops(back, foe, foe.yaw, me, me.yaw) }; // prettier-ignore
  });
};
const show = process.env.SHOW;
for (const name of names) {
  const list = cases(name);
  test(`${name}: meets whoever it is for`, () => {
    const met = {};
    let ok = 0;
    for (const { me, foe, q } of list) {
      const from = q.goes ? { ...me, ...q.goes(q.swing.from) } : me,
        w = ways(q.swing),
        hit = body(foe).blow(placed(w.ways, from, from.yaw), 0.03, w.at);
      met[hit?.part] = (met[hit?.part] ?? 0) + 1;
      ok += !!hit;
    }
    if (show) console.log(name, met);
    assert.ok(ok >= list.length * 0.85, `${ok} of ${list.length}`);
  });
  test(`${name}: nothing stretched, nothing jumps, no blade through themselves`, () => {
    let off = 0,
      fast = 0,
      through = 0,
      n = 0,
      where = {};
    for (const c of list) {
      let was;
      const s = c.q.swing;
      for (let t = 0; t < s.lands + TAKES; t += 1 / 60) {
        const e = seen(c, t);
        n++;
        if (e.q && e.q.w > 0.98) {
          const o = far(e.hand, e.q.hand);
          if (o > off) ((off = o), (where.off = [t - s.lands, s.at, e.q.hand]));
        }
        if (was) {
          const v = Math.max(far(e.hand, was.hand)) * 60;
          if (v > fast) ((fast = v), (where.fast = [t - s.lands, c.me.id]));
        }
        const k = [0, 1, 2].map(i => e.hand[i] + (e.tip[i] - e.hand[i]) * 0.2),
          m = new Solid({ caps: e.solid.caps.filter(q => !(q.part === 'arm' && q.side === 1)) }).touch(k, e.tip, 0); // prettier-ignore
        if (m) through++, (where[m.part + m.side + (t < s.lands ? ' in' : ' out') + (e.q?.w > 0.98 ? '' : ' fade')] = (where[m.part + m.side + (t < s.lands ? ' in' : ' out') + (e.q?.w > 0.98 ? '' : ' fade')] ?? 0) + 1); // prettier-ignore
        was = e;
      }
    }
    if (show) console.log(name, { off, fast, through: through / n }, JSON.stringify(where).slice(0, 700));
    assert.ok(off < 0.23, `the hand is ${off.toFixed(2)} m from where it should be`);
    assert.ok(fast < 16, `the hand goes ${fast.toFixed(1)} m/s`);
    assert.ok(through / n < 0.03, `${((100 * through) / n).toFixed(1)}% of the time`);
  });
  test(`${name}: everybody in their own way, and never twice the same`, () => {
    const { me, foe, by } = list[0],
      of = id => {
        const { swing: s } = flow(name, { ...me, id }, SWORD, foe, { by });
        return [s.lands * 10, s.hard * 3, s.way ?? 0, ...s.at.map(v => v * 4)];
      };
    for (let i = 0; i < 20; i++) assert.ok(far(of(i), of(i + 1)) > 0.02 && far(of(i), of(i)) > 0.001);
  });
}
test('past them, not through them, and no faster than one can step', () => {
  for (const { me, foe, q } of cases('passes')) {
    let was = me;
    for (let t = 0; t <= q.swing.lands + 0.3; t += 1 / 60) {
      const p = q.goes(t);
      assert.ok(Math.hypot(p.x - foe.x, p.z - foe.z) > 0.75);
      const v = Math.hypot(p.x - was.x, p.z - was.z) * 60;
      assert.ok(v < 5.5, `${v} m/s`);
      was = p;
    }
    assert.ok(Math.hypot(was.x - me.x, was.z - me.z) > 0.6);
  }
});
test('each is thought of when it is of use, and not otherwise', () => {
  const me = { x: 0, y: 0, z: 0, yaw: 0, id: 4, skill: 0.9 },
    foe = (D, o) => ({ x: 0, y: 0, z: -D, yaw: Math.PI, ...o }),
    of = (...a) => open(...a).map(q => q[0]);
  assert.equal(of(me, SWORD, foe(1.3), { stopped: true })[0], 'slides');
  assert.ok(!of(me, SWORD, foe(1.3)).includes('slides'));
  assert.equal(of(me, SWORD, foe(0.7), { bound: true })[0], 'butts');
  assert.ok(of(me, SWORD, foe(1.4, { ward: { shield: true, high: 1 } })).includes('sweeps'));
  assert.ok(!of(me, SWORD, foe(1.4, { stun: 1 }), { crowd: 2 }).includes('whirls'));
  assert.deepEqual(of({ ...me, skill: 0.1 }, SWORD, foe(1.3), { stopped: true }), []);
  assert.deepEqual(of(me, SWORD, foe(3)), []);
});
