// An open door (base/within.js): the hole is asked for where the house is, everything else of the street is drawn as before, also once the page has let go of the shapes.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Mason, given } = await import('base/blocks.js'),
  { parted } = await import('base/within.js');

test('a street with one house open is drawn whole, and only the house near the door with a hole', () => {
  const b = new Mason(0.5);
  for (let i = 0; i < 40; i++) for (let k = 0; k < 12; k++) b.block(10 * i, k, 0, 5, 1, 5, { mat: 2 });
  const g = given(b.geometry()),
    all = g.index?.count ?? g.attributes.position.count;
  for (const a of [g.index, ...Object.values(g.attributes)]) a?.onUploadCallback(); // as when the graphics card has it
  const o = parted(g, 200, 0, 6);
  let at = 0;
  for (const { start, count } of o.groups) {
    assert.equal(start, at);
    at += count;
  }
  assert.equal(at, all, 'something is left out');
  assert.equal(o.index, g.index);
  const near = o.groups.reduce((n, q) => n + q.materialIndex * q.count, 0);
  assert.ok(near > 0 && near < all / 5, `${near} of ${all}`);
  assert.equal(parted(g, 200, 300, 6), null);
});
