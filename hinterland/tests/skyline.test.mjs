// What is left out of the picture because houses stand before it can really not be seen: base/skyline.js.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { Skyline, wall, runs } = await import('base/skyline.js');
let seed = 7;
const R = (a = 0, b = 1) => a + (b - a) * ((seed = (seed * 48271) % 2147483647) / 2147483647);

// whether a line from the eye to a point runs through a house, a box turned any way
const through = (e, p, h) => {
  const c = Math.cos(h.yaw),
    s = Math.sin(h.yaw),
    to = q => [(q.x - h.x) * c + (q.z - h.z) * s, q.y, -(q.x - h.x) * s + (q.z - h.z) * c],
    [a, b] = [to(e), to(p)];
  let lo = 0,
    hi = 1;
  for (const [i, from, till] of [
    [0, -h.w, h.w],
    [1, -50, h.top],
    [2, -h.l, h.l],
  ]) {
    // prettier-ignore
    const d = b[i] - a[i];
    if (Math.abs(d) < 1e-9) {
      if (a[i] < from || a[i] > till) return false;
      continue;
    }
    const [u, v] = [(from - a[i]) / d, (till - a[i]) / d].sort((x, y) => x - y);
    lo = Math.max(lo, u);
    hi = Math.min(hi, v);
  }
  return lo <= hi;
};
const town = () =>
  Array.from({ length: 60 }, () => {
    const h = { x: R(-60, 60), z: R(-60, 60), yaw: R(0, 3), w: R(2, 5), l: R(2, 7), top: R(4, 11) },
      c = Math.cos(h.yaw),
      s = Math.sin(h.yaw),
      out = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [h.x + i * h.w * c - j * h.l * s, h.z + i * h.w * s + j * h.l * c]); // prettier-ignore
    return { ...h, r: Math.hypot(h.w, h.l), wall: wall(out, h.top, 1.1) };
  });

test('nothing that is hidden can be seen, also from half a metre beside', () => {
  let houses = 0,
    people = 0;
  for (let n = 0; n < 12; n++) {
    const all = town(),
      eye = { x: R(-50, 50), y: R(1.5, 5), z: R(-50, 50) },
      s = new Skyline(),
      sees = (x, y, z, but) => {
        const a = R(0, 6.28),
          e = { x: eye.x + 0.55 * Math.cos(a), y: eye.y, z: eye.z + 0.55 * Math.sin(a) };
        return !all.some(h => h !== but && through(e, { x, y, z }, h));
      };
    s.look(eye, all);
    for (const h of all.filter(h => h.hid)) {
      houses++;
      for (let k = 0; k < 40; k++) {
        const i = R(-h.w, h.w),
          j = R(-h.l, h.l),
          c = Math.cos(h.yaw),
          q = Math.sin(h.yaw);
        assert.ok(
          !sees(h.x + i * c - j * q, R(0, h.top), h.z + i * q + j * c, h),
          'a hidden house is in sight',
        );
      }
    }
    for (let k = 0; k < 400; k++) {
      const x = R(-70, 70),
        z = R(-70, 70);
      if (!s.hides(x, z, 0.8, 2.7)) continue;
      people++;
      for (let j = 0; j < 12; j++) assert.ok(!sees(x + R(-0.5, 0.5), R(0, 2.6), z + R(-0.5, 0.5)), 'a hidden person is in sight'); // prettier-ignore
    }
  }
  assert.ok(houses > 100 && people > 1000, `${houses} houses and ${people} people were hidden`);
});
test('a mesh is drawn in few pieces, and nothing visible is left out', () => {
  const p = Array.from({ length: 300 }, (_, i) => [i * 900, (i + 1) * 900, { hid: R() < 0.8 }]),
    l = runs(p);
  assert.ok(l.length <= 3);
  for (const [a, b, t] of p) assert.ok(t.hid || l.some(([c, d]) => c <= a && d >= b));
});
