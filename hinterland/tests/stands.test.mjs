// The gallery round a yard (base/gallery.js): each stretch of it is another, its straw has its outside outside, and what one walks on is level all the same.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Mason, floorAt } = await import('base/blocks.js'),
  { gallery } = await import('base/gallery.js'),
  { THATCH } = await import('base/stuff.js');
const posts = [-11, -6.6, -2.2, 2.2, 6.6, 11],
  build = (k, o) => gallery(new Mason(0.3), { x: 0, z: 0, posts, k, out: { 2: 0.8 }, ...o });
test('straw is lit from outside, whichever way the gallery looks', () => {
  let wrong = 0,
    all = 0;
  for (let k = 0.02; k < 1; k += 0.14)
    for (const yaw of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) {
      const b = new Mason(0.3),
        loft = b.loft;
      b.loft = function (rows, o) {
        const s = this.p.length;
        loft.call(this, rows, o);
        if (o.mat !== THATCH) return this;
        // what a closed shape holds, counted from its faces, is more than nothing only if they look outwards
        let holds = 0;
        for (let i = s; i < this.p.length; i += 9) {
          const p = this.p.slice(i, i + 9),
            [u, v] = [3, 6].map(j => [0, 1, 2].map(a => p[j + a] - p[a]));
          holds += ((u[2] * v[0] - u[0] * v[2]) * (p[1] + p[4] + p[7])) / 6;
        }
        all++;
        if (holds <= 0) wrong++;
        return this;
      };
      gallery(b, { x: 0, z: 0, yaw, posts, k, out: { 2: 0.8 } });
    }
  assert.ok(all > 20);
  assert.equal(wrong, 0, `${wrong} of ${all} are inside out`);
});
test('it is level to walk on from end to end, also where it stands out, and a rail is in the way at its edge', () => {
  for (const dry of [true, false]) {
    const { solids } = build(0.37, { dry });
    for (let u = -10.9; u < 10.9; u += 0.31)
      for (const v of [0.4, 1.5, 3.2])
        assert.ok(Math.abs(floorAt(solids, u, 3.3, v) - 3.3) < 1e-6, `${u} ${v}`);
    assert.ok(Math.abs(floorAt(solids, 0, 3.3, -0.5) - 3.3) < 1e-6);
    const shut = (u, v) => solids.some(s => s.planes.every(p => p[0] * u + p[1] * 3.9 + p[2] * v <= p[3]));
    for (let u = -10.8; u < 10.9; u += 0.4)
      assert.ok(shut(u, Math.abs(u) < 2.2 ? -0.8 : 0), `no rail at ${u}`);
  }
});
test('no two stretches are as high, and no two houses are alike', () => {
  const roof = b => b.covers.map(c => c.hi[1].toFixed(3)).join(),
    l = [0.1, 0.37, 0.71, 0.9].map(k => roof(build(k)));
  assert.equal(new Set(l).size, l.length);
  for (const r of l) assert.equal(new Set(r.split(',')).size, r.split(',').length);
});
