// Cranes, geese and swallows: js/journeys.js says when and where, base/skeins.js how a line of them holds together.
import test from 'node:test';
import assert from 'node:assert/strict';
import './hooks.mjs';
globalThis.matchMedia ??= () => ({ matches: false });
const { Skein } = await import('base/skeins.js');
const { passing, season, swallows, KINDS } = await import('hinterland/js/journeys.js');
const { hypot, abs, sin, cos } = Math;

test('cranes and geese go south in autumn and north when winter ends, and in summer none do', () => {
  for (const k in KINDS) {
    assert.ok(season(k, 57).share > 0.9 && season(k, 57).yaw === Math.PI, k);
    assert.ok(season(k, 94).share > 0.9 && season(k, 94).yaw === 0, k);
    for (const d of [20, 30, 40, 75]) assert.equal(season(k, d).share, 0, `${k} on ${d}`);
  }
});
test('a line of birds is the same one a little later, further on, and at most a few go by in a day', () => {
  const day = 57 + 96 * 3,
    seen = new Map();
  let last = null;
  for (let t = 0; t < 1; t += 1 / 420) {
    const l = passing(500, 2100, day + t, 1150);
    for (const p of l) {
      const was = last?.find(q => q.id === p.id);
      if (was) {
        assert.equal(p.n, was.n);
        assert.ok(abs(p.z - was.z - KINDS[p.kind].speed * 5) < 0.5, `${p.z - was.z} m in 5 s`); // to the south
      }
      seen.set(p.id, p);
    }
    last = l;
  }
  assert.ok(seen.size >= 1 && seen.size < 14, `${seen.size} in a day`);
  assert.equal(passing(500, 2100, 96 * 3 + 30.3).length, 0);
});
test('swallows are here from April to September only', () => {
  assert.equal(swallows(0) + swallows(60) + swallows(95), 0);
  assert.ok(swallows(15) > 0.2 && swallows(15) < 0.5);
  assert.ok(swallows(40) > 0.9);
  for (let d = 0; d < 96; d += 0.25) assert.ok(abs(swallows(d + 0.25) - swallows(d)) < 0.1, `day ${d}`);
});
test('they fly in a line: each beside the one before, nobody runs into anybody, whoever led falls back', () => {
  for (let run = 0; run < 6; run++) {
    const s = new Skein({ look: 'goose', n: 21, size: 1.5, speed: 17, beats: 4.2, x: 0, z: 0, yaw: 0, high: 80, ground: (x, z) => 20 * sin(z / 400) }); // prettier-ignore
    const led = new Set();
    let near = 1e9,
      loose = 0,
      jump = 0,
      was = null;
    for (let t = 0; t < 400; t += 0.05) {
      s.step(0.05);
      led.add(s.first.i);
      if (t > 5) {
        const falls = s.birds.some(b => b.falls);
        if (!falls) loose = Math.max(loose, s.loose);
        if (Math.round(t * 20) % 10 === 0)
          for (const a of s.birds) for (const b of s.birds) if (a.i < b.i) near = Math.min(near, hypot(a.x - b.x, a.y - b.y, a.z - b.z)); // prettier-ignore
        if (was)
          s.birds.forEach((b, i) => (jump = Math.max(jump, hypot(b.x - was[i].x, b.z - was[i].z) / 0.05)));
      }
      was = s.birds.map(b => ({ x: b.x, z: b.z }));
    }
    assert.ok(led.size >= 3, `${led.size} have led`);
    assert.equal(s.arms[0].l.length + s.arms[1].l.length + 1, 21);
    assert.ok(near > 0.6, `${near} m apart`);
    assert.ok(loose < 5, `${loose} wingspans from its place`);
    assert.ok(jump < 17 + 6, `${jump} m/s`);
    assert.ok(s.first.z < -400 * 17 * 0.9, 'it gets on');
    const { first: f } = s;
    // behind the leader, on both sides of it
    for (const b of s.birds)
      if (b !== f && !b.falls) assert.ok((b.x - f.x) * sin(f.yaw) + (b.z - f.z) * cos(f.yaw) > 0);
  }
});
