// How far a tree has been cut: kept in the ledger, and shown as a cut in its trunk.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './hooks.mjs';
const { Ledger } = await import('base/ledger.js'),
  { YEAR } = await import('base/world.js'),
  { grow, flesh } = await import('base/trees.js'),
  { KINDS } = await import('hinterland/js/grows.js'),
  { trunkOf, outline, wedges, inCut, bare } = await import('base/notch.js');

test('blows on one side make one cut deeper, from elsewhere they begin another, and the ledger keeps them', () => {
  const l = new Ledger();
  l.cut(10.04, 20.06, 5, 0.1);
  l.cut(10.04, 20.06, 5, 6.2, 1.5);
  assert.deepEqual(l.cut(10.04, 20.06, 6, 3.1), [[0.1, 2.5], [3.1, 1]]); // prettier-ignore
  const again = new Ledger(JSON.parse(JSON.stringify(l.s))),
    [t] = again.cuts(0, 0, 60, 7);
  assert.equal(t.cuts.length, 2);
  assert.ok(Math.hypot(t.x - 10, t.z - 20) < 0.2);
  assert.equal(again.cuts(200, 0, 60, 7).length, 0);
  // never more than three
  for (const a of [1.5, 4.5, 2.3]) l.cut(10.04, 20.06, 6, a);
  assert.equal(l.cuts(10, 20, 5, 7)[0].cuts.length, 3);
});
test('a tree that is down has no cut left in it, and one that was left standing heals', () => {
  const l = new Ledger();
  l.cut(1, 1, 5, 0);
  l.fell(1, 1, 5, 4, 'you', 0.5);
  assert.deepEqual(l.s.cuts, {});
  assert.equal(l.stumps(1, 1, 5, 6)[0].r, 0.5);
  l.cut(1, 1, 5, 0);
  assert.equal(l.cuts(1, 1, 5, 5 + 5 * YEAR).length, 1);
  assert.equal(l.cuts(1, 1, 5, 5 + 7 * YEAR).length, 0);
  assert.deepEqual(l.s.cuts, {});
});
test('a game saved before there were cuts goes on', () => {
  const s = JSON.parse(JSON.stringify(new Ledger().s));
  delete s.cuts;
  assert.equal(new Ledger(s).cuts(0, 0, 50, 1).length, 0);
});
test('the bare wood closes every cut: it ends where the bark does, in every kind of trunk', () => {
  for (const [i, k] of KINDS.entries()) {
    const g = flesh(grow(k, 0.31 + i * 0.17), 1),
      trunk = trunkOf(g.attributes.position),
      top = Math.min(...trunk[6][1].map(p => p[1]));
    if (top < 1.5) continue; // cut pole by pole
    let was = 0;
    for (const share of [0.1, 0.4, 0.75]) {
      const w = wedges(trunk, [{ dir: [0.6, 0.8], share, y: 0.8 }, { dir: [-0.6, -0.8], share: 0.1, y: 0.87 }]), // prettier-ignore
        b = bare(trunk, w),
        p = b.attributes.position;
      assert.ok(b.index.count >= 12, k.name);
      let wide = 0;
      for (let j = 0; j < p.count; j++) {
        const [x, y, z] = [p.getX(j), p.getY(j), p.getZ(j)],
          c = w.list.map(q => inCut(q, w.mid, x, y, z));
        assert.ok(Math.min(...c.map(Math.abs)) < 1e-3, `${k.name}: on the face of a cut`);
        // on the outline at its height: nowhere outside it, and not short of it
        const o = outline(trunk, y);
        let d = 1e9;
        for (let q = 0; q < o.length; q++) {
          const [a, e] = [o[q], o[(q + 1) % o.length]],
            l = (e[0] - a[0]) ** 2 + (e[1] - a[1]) ** 2 || 1,
            u = Math.max(0, Math.min(1, ((x - a[0]) * (e[0] - a[0]) + (z - a[1]) * (e[1] - a[1])) / l));
          d = Math.min(d, Math.hypot(a[0] + (e[0] - a[0]) * u - x, a[1] + (e[1] - a[1]) * u - z));
        }
        assert.ok(d < 0.012, `${k.name}: ${d.toFixed(3)} m from the bark`);
        if (Math.abs(c[0]) < 1e-3) wide = Math.max(wide, y);
      }
      assert.ok(wide > was, `${k.name}: wider with every blow`);
      was = wide;
    }
  }
});
