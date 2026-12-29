// The hut of whoever lives off the wild goats (base/crag.js, lone.js), and whether one can get up to it.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { loneNear, L } = await import('../js/lone.js'),
  { sample, water, out } = await import('../js/map.js'),
  { herdsNear } = await import('../js/ibex.js'),
  { crag, cairn } = await import('base/crag.js'),
  { Mason } = await import('base/blocks.js');
const o = loneNear(752, 998, 5).find(o => o.kind === 'crag');
test('it stands high up on level ground, near the goats and not among them', () => {
  assert.ok(o && o.y > 200);
  for (let i = 0; i < 8; i++) assert.ok(Math.abs(sample(o.x + 5 * Math.cos(i * 0.785), o.z + 5 * Math.sin(i * 0.785)) - o.y) < 0.5); // prettier-ignore
  const d = Math.min(...herdsNear(o.x, o.z, 700).flatMap(h => h.meadows.map(m => Math.hypot(m.x - o.x, m.z - o.z)))); // prettier-ignore
  assert.ok(d > 100 && d < 260, `${d.toFixed(0)} m to the nearest meadow`);
});
test('one can walk up to it from the valley floor without climbing', () => {
  const l = o.trail;
  assert.ok(sample(...l.at(-1)) < 60);
  let steepest = 0,
    long = 0;
  for (let i = 1; i < l.length; i++) {
    const [a, b] = [l[i - 1], l[i]],
      d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    long += d;
    for (let u = 0; u < d; u += 2) {
      const p = [0, 2].map(v => a.map((q, k) => q + ((b[k] - q) * (u + v)) / d)),
        [y0, y1] = p.map(q => sample(...q));
      assert.ok(water(...p[0]) < y0);
      if (i > 1) assert.ok((sample(...p[0]), L.firm) > 0.75, 'firm underfoot');
      steepest = Math.max(steepest, Math.abs(y1 - y0) / 2);
    }
  }
  assert.ok(steepest < 0.85, `steepest ${steepest.toFixed(2)} over ${long.toFixed(0)} m`);
  sample(...l[5]);
  assert.ok(out.hue < 0.9, 'and it is kept clear');
});
test('hut and piles of stones can be drawn, and no pile is like another', () => {
  const b = new Mason(0.4),
    e = crag(b, { g: (x, z) => 0.03 * x - 0.02 * z, k: o.k });
  assert.ok(e.green && b.solids.length > 20 && b.p.every(Number.isFinite));
  const seen = new Set();
  for (let k = 0; k < 20; k++) {
    const b = new Mason(0.4);
    cairn(b, k);
    seen.add(b.p.reduce((s, v, i) => s + v * (1 + (i % 7)), 0).toFixed(3));
  }
  assert.equal(seen.size, 20);
});
