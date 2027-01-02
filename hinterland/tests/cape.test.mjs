// The traveller's sleeves stay under the cloak (base/traveller.js), whatever lies on it and from wherever it blows.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { Traveller } = await import('base/traveller.js'),
  { Walker } = await import('base/walker.js'),
  THREE = await import('base/vendor/three.module.min.js');
const W = 15, // threads across and down, as there
  H = 11,
  stage = { mat: () => new THREE.MeshBasicMaterial(), deepU: {}, rehearse() {}, put() {}, carried: [] },
  sub = (a, b) => a.map((v, i) => v - b[i]),
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  mid = (p, q, k) => p.map((v, i) => v + (q[i] - v) * k);
// does the line from p to q go through the triangle?
function through(p, q, A, B, C) {
  const d = sub(q, p),
    e = sub(B, A),
    f = sub(C, A),
    h = cross(d, f),
    a = dot(e, h),
    s = sub(p, A),
    k = cross(s, e),
    [u, v, t] = [dot(s, h) / a, dot(d, k) / a, dot(f, k) / a];
  return u >= 0 && v >= 0 && u + v <= 1 && t > 0 && t < 1;
}
function cloth(x, p, q) {
  const at = k => [x[k * 3], x[k * 3 + 1], x[k * 3 + 2]];
  for (let j = 1; j < H - 1; j++)
    for (let i = 0; i < W - 1; i++) {
      const [a, b, c, d] = [0, 1, W, W + 1].map(n => at(j * W + i + n));
      if (through(p, q, a, c, b) || through(p, q, b, c, d)) return true;
    }
  return false;
}
test('no sleeve comes through the cloak, with a load or without, whichever way it blows', () => {
  const bad = [];
  for (const load of [[], ['satchel'], ['roll', 'satchel'], ['frame', 'satchel']])
    for (let w = 0; w < 8; w++)
      for (const pace of [0, 1.4, 4]) {
        const one = new Traveller(stage),
          p = { x: 0, y: 0, z: 0 },
          body = new Walker(p),
          wind = [5.5 * Math.cos(w * 0.785), 5.5 * Math.sin(w * 0.785)];
        one.place(p, 0);
        for (let i = 0; i < 200; i++) {
          p.z -= pace / 60;
          body.vz = -pace;
          one.load = load;
          one.update(1 / 60, p, body, { under: () => 0, wind });
          if (i < 60 || i % 6) continue;
          const { x } = one.cloth;
          one.J.arms.forEach(([sh, e, h], s) => {
            const in1 = mid(sh, e, 0.6);
            if (cloth(x, mid(sh, e, 0.25), e) || cloth(x, e, mid(e, h, 0.9))) bad.push(`${load} ${pace} wind ${w} arm ${s}: through it`); // prettier-ignore
            // nor the thickness of a sleeve or a leg, behind and to its side
            for (const [a, b, r] of [
              [sh, e, 0.05],
              [e, h, 0.045],
              [...one.J.legs[s].slice(0, 2), 0.06],
              [...one.J.legs[s].slice(1, 3), 0.045],
            ])
              // prettier-ignore
              for (const k of [0.3, 0.6, 0.9])
                for (const turn of r === 0.05 || r === 0.045 ? [0, 0.7, 1.3] : [0]) {
                  const c = mid(a, b, k),
                    out = one.J.cr.map((v, i) => (s ? 1 : -1) * v * Math.sin(turn) - one.J.cf[i] * Math.cos(turn)); // prettier-ignore
                  if (cloth(x, c, c.map((v, i) => v + r * out[i]))) bad.push(`${load} ${pace} wind ${w}: ${a === sh ? 'upper arm' : a === e ? 'forearm' : r > 0.05 ? 'thigh' : 'shin'} shows`); // prettier-ignore
                }
            if (cloth(x, in1, [one.J.waist[0], in1[1], one.J.waist[2]])) bad.push(`${load} ${pace} wind ${w} arm ${s}: outside it`); // prettier-ignore
          });
        }
      }
  // for a single frame a leg may still show when somebody runs across a strong wind: a few of many thousand
  const legs = bad.filter(b => /shin|thigh/.test(b)).length;
  assert.ok(legs < 15, `${legs} times a leg shows`);
  const count = {};
  for (const b of bad) if (!/shin|thigh/.test(b)) count[b] = (count[b] ?? 0) + 1;
  assert.deepEqual(count, {});
});
