// Who had a house before, what they left, where it stands; and the pens. base/tenure.js, base/belongings.js, base/fold.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './hooks.mjs';
const { tenure, tell, STUFF, JOBS, TRADES } = await import('base/tenure.js'),
  { settle, set } = await import('base/belongings.js'),
  { grow, build } = await import('base/fold.js'),
  { Mason } = await import('base/blocks.js');
const facts = i => ({ seed: (i * 0.61803) % 1, id: 'h' + i, age: 4 + (i * 37) % 90, sand: i % 5 === 0, local: ['farmer', 'hunter', 'smith'], now: i % 7 ? { trade: TRADES[i % TRADES.length], means: (i * 0.77) % 1, heads: 1 + (i % 5), women: i % 3, years: (i * 3) % 25 } : null }); // prettier-ignore

test('the same facts give the same past, and it hangs together', () => {
  let again = 0;
  for (let i = 0; i < 300; i++) {
    const a = tenure(facts(i)),
      ids = new Map(a.households.map(p => [p.id, p]));
    assert.deepEqual(a, tenure(facts(i)));
    a.households.forEach((p, k) =>
      assert.ok(!k || p.from === a.households[k - 1].to, 'nobody comes before the last have gone'),
    );
    for (const t of a.things) {
      assert.ok(!t.job || (JOBS[t.job] && STUFF[t.what].does[t.job] > 0), `${t.what} for ${t.job}`);
      t.past.forEach((e, k) => {
        assert.ok(!k || e.year >= t.past[k - 1].year - 1e-9, 'one thing after the other');
        const p = ids.get(e.by);
        assert.ok(
          p && e.year >= p.from - 1e-9 && e.year <= (p.to ?? 0) + 0.31,
          `${e.did} by somebody who was there`,
        );
      });
      if (t.past.filter(e => e.did === 'used').length > 1) again++;
      assert.match(tell(t, a.households), /^An? .*\.$/);
      assert.doesNotMatch(tell(t, a.households), /undefined/);
    }
  }
  assert.ok(again > 40, `things go from one use to another (${again})`);
});
test('an older house has more behind it than a new one', () => {
  const n = age => Array.from({ length: 200 }, (_, i) => tenure({ ...facts(i), age }).households.length).reduce((a, v) => a + v, 0); // prettier-ignore
  assert.ok(n(80) > 2 * n(8));
});
test('nothing stands in the doorway or in something else, and all of it can be drawn', () => {
  for (let i = 0; i < 120; i++) {
    const f = facts(i),
      o = { w: 5.6, d: 4.3, k: i, door: 0.4, trade: f.now?.trade, now: f.now, sand: f.sand },
      l = settle(o, tenure(f)),
      b = new Mason(0.3);
    for (const e of l) {
      const way = ['step', 'bridge'].includes(e.t?.job);
      assert.ok(way || Math.abs(e.x - 0.4) > 0.6 || e.z > -1.7 || e.z < -5, `${e.t?.what} in the doorway`);
      assert.ok(Math.abs(e.x) > 2.8 || Math.abs(e.z) > 2.1, 'not inside the house');
    }
    set(b, l, () => 0, o);
    assert.ok(!b.p.some(Number.isNaN));
    assert.ok(b.p.length / 9 < 12000, `${b.p.length / 9} triangles`);
  }
});
test('no pen is a circle, each has a gate, and room for a cow', () => {
  let n = 0;
  for (let k = 0; k < 120; k++) {
    const wall = 2.4 + (k % 4),
      y = (x, z) => 0.05 * x * ((k % 5) - 2),
      p = grow(k, { free: (x, z) => x < wall && Math.hypot(x, z) < 6, y, to: [-1, 0] });
    if (!p) continue;
    n++;
    const r = p.pts.map(q => Math.hypot(...q));
    assert.ok(Math.max(...r) / Math.min(...r) > 1.12, 'its corners are not all as far out');
    assert.ok(p.room.r >= 1.75 && p.pts.every(q => q[0] < wall + 0.01));
    const b = new Mason(0.3);
    build(b, p, y);
    assert.ok(b.p.length > 900 && !b.p.some(Number.isNaN));
  }
  assert.ok(n > 80, `${n} of 120 spots have room`);
});
