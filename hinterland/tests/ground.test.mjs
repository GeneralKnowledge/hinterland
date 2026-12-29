// The programs the ground is drawn with: parts that fit together, and shorter ones for a machine that refuses the first (base/surely.js).
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { ground } = await import('hinterland/js/shade.js');
test('the ground has shorter programs to fall back on, and none does the work of two', () => {
  const long = ground.steps.map(l => Math.max(...l.map(p => p.f.length)));
  assert.equal(long.length, 3);
  assert.ok(long[0] > long[1] && long[1] > long[2] * 1.5, long.join());
  for (const l of ground.steps)
    for (const { f } of l) {
      assert.equal(f.match(/void main\(\)/g).length, 1);
      assert.ok(
        !(f.includes('void sandy()') && f.includes('void grassy()')),
        'both in one was more than an iPhone took',
      );
    }
});

test('a part made again in the background is the same as all of it made again', async () => {
  const { Clip, N } = await import('base/ground.js');
  const out = { rock: 0, hue: 0 };
  let hill = 0;
  const land = (x, z) => {
      const d = Math.hypot(x - 20, z + 10),
        h = d < 30 ? hill * (1 - d / 30) : 0;
      out.rock = Math.sin(x * 0.1) + h;
      out.hue = Math.cos(z * 0.1);
      return Math.sin(x * 0.05) * 3 + Math.cos(z * 0.07) * 2 + h;
    },
    a = new Clip(land, out),
    b = new Clip(land, out);
  for (const c of [a, b]) for (let l = c.low; l < c.top; l++) c.reset(l, 0, 0, 0);
  hill = 4;
  a.renew(-11, -41, 51, 21);
  b.stale();
  let x = 0;
  for (let i = 0; i < 3000 && (i < 40 || a.job || b.job || !a.stands(x, 0, 0) || !b.stands(x, 0, 0)); i++) {
    if (i < 40) x += 0.3; // somebody walks on meanwhile
    a.update(x, 0, 0, 0.5);
    b.update(x, 0, 0, 5);
  }
  assert.ok(a.stands(x, 0, 0) && b.stands(x, 0, 0));
  for (let l = a.low; l < a.top; l++) {
    const o = l * N * N,
      { cx, cz } = a.lv[l];
    assert.deepEqual([cx, cz], [b.lv[l].cx, b.lv[l].cz]);
    for (let k = o; k < o + N * N; k++) assert.equal(a.H[k], b.H[k], `level ${l}`);
    // slopes at the very edge are never drawn
    for (let z = cz - 120; z < cz + 120; z++)
      for (let x = cx - 120; x < cx + 120; x++) {
        const k = o + (z & 255) * N + (x & 255);
        for (let i = 0; i < 4; i++) assert.equal(a.A[k * 4 + i], b.A[k * 4 + i], `level ${l}, slope`);
      }
  }
});

test('ground that the wind does not move is looked at less often, dunes as often as ever', async () => {
  const { Clip } = await import('base/ground.js'),
    out = { rock: 0, hue: 0 },
    times = (speed, walks) => {
      let n = 0;
      const c = new Clip((x, z, T) => (n++, Math.sin(x * 0.2 - T * speed) * 2), out);
      c.top = c.low + 1;
      c.reset(0, 0, 0, 0);
      n = 0;
      for (let i = 1; i <= 4000; i++) c.update(walks * i * 0.01, 0, i * 0.00001, 50);
      return n / (256 * 256);
    };
  const [still, dune, walking] = [times(0, 0), times(60, 0), times(0, 1)];
  assert.ok(dune > 15, `dunes ${dune}`);
  assert.ok(still < dune / 4, `still ${still}, dunes ${dune}`);
  assert.ok(walking < dune / 2, `walking ${walking}`);
});
