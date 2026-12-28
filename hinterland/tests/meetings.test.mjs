// Two people who run into each other in the wood (js/meetings.js).
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { loneNear } = await import('hinterland/js/lone.js'),
  { ground } = await import('hinterland/js/offland.js'),
  { sample, water } = await import('hinterland/js/map.js'),
  M = await import('hinterland/js/meetings.js');
const SPEED = 1.25 * 2100, // metres in a day
  homes = loneNear(-1500, 3200, 6500).filter(o => M.HOST[o.kind] !== undefined),
  day = e => {
    const p = ground(e).front;
    return [
      { t: -1, p },
      { t: 0.1, p: [p[0] + 1, p[1]], act: 'chop-wood', yaw: 0 },
      { t: 0.3, p, act: 'sitting-idle', seat: 0.4, yaw: 0 },
      { t: 0.6, p: [p[0] + 1, p[1]], act: 'chop-wood', yaw: 0 },
    ];
  };

test('somebody comes by about every third day, and it is not always the same', () => {
  let n = 0;
  const seen = new Set();
  for (const o of homes)
    for (let d = 0; d < 60; d++) {
      const m = M.on(o, d);
      assert.deepEqual(m, M.on(o, d));
      if (!m) continue;
      n++;
      seen.add(m.s);
    }
  const often = n / homes.length / 60;
  assert.ok(often > 0.25 && often < 0.45, `on ${often} of the days`);
  assert.equal(seen.size, M.MET.length, 'every one of them happens somewhere');
});
test('both are there at the same time, on dry ground, and each goes home with what the other brought', () => {
  let n = 0;
  for (const o of homes.slice(0, 16)) {
    const e = {
        o,
        end: { door: [0, 0] },
        to: (a, b) => [
          o.x + a * Math.cos(o.yaw) + b * Math.sin(o.yaw),
          o.z - a * Math.sin(o.yaw) + b * Math.cos(o.yaw),
        ],
      },
      d = [...Array(60).keys()].find(d => M.on(o, d)),
      m = M.on(o, d),
      r = M.joins(e, m, day(e), SPEED);
    if (!r) continue;
    n++;
    const [, , brings, takes] = m.s;
    for (const l of [r.l, r.guest])
      for (let i = 1; i < l.length; i++) assert.ok(l[i].t > l[i - 1].t, 'one thing after another');
    const h = r.l.findLast(s => s.t <= r.at[0] + 1e-9),
      v = r.guest.findLast(s => s.t <= r.at[0] + 1e-9),
      far = Math.hypot(h.p[0] - v.p[0], h.p[1] - v.p[1]);
    assert.ok(far > 1 && far < 1.8, `${far} m apart`);
    for (const s of r.guest) assert.ok(water(...s.p) < sample(...s.p) + 0.5, 'not through the water');
    assert.equal(r.guest.at(-1).carry, takes ?? undefined);
    assert.equal(r.l.find(s => s.t >= r.at[1] && s.act)?.carry, brings ?? undefined);
    assert.ok(r.till < 0.95 && r.from > 0);
  }
  assert.ok(n > 10, `${n} houses have room for it`);
});
test('they take turns, by name, and nothing is said before or after', () => {
  for (const s of M.MET) {
    const m = { s, at: [0.3, 0.33], day: 4 },
      l = [];
    for (let t = 0.29; t < 0.34; t += 0.0002) {
      const q = M.said(m, t, 'Host', 'Guest');
      if (q && l.at(-1)?.n !== q.n) l.push(q);
    }
    assert.equal(l.length, s[4].length);
    for (const q of l) assert.ok(!q.text.includes('$'));
    assert.ok(M.CALLED[s[1]] && M.aside(m, true, 1, 'Host', 'Guest'));
  }
});
