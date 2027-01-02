// Where rain and grass stay out (base/roofs.js), without a picture.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { roofs } = await import('base/roofs.js'),
  { Mason } = await import('base/blocks.js'),
  { WORKS } = await import('base/works.js'),
  { barn, shed } = await import('base/barns.js'),
  { put } = await import('base/goods.js'),
  { rick } = await import('base/handmade.js');
const N = 64,
  CELL = 0.25,
  flat = () => 10;
// The map of one thing standing at 100, 50, turned by yaw; at(x, z): the roof over a place, in its own directions.
function over(solids, yaw = 0, covers = []) {
  const map = roofs(
    new Float32Array(N * N),
    N,
    CELL,
    92,
    42,
    [{ d: { x: 100, y: 10, z: 50, yaw }, solids, covers }],
    flat,
  );
  return (x, z) => {
    const c = Math.cos(yaw),
      s = Math.sin(yaw),
      i = Math.floor((100 + x * c + z * s - 92) / CELL),
      j = Math.floor((50 - x * s + z * c - 42) / CELL);
    return map[j * N + i];
  };
}
const built = (kind, k) => {
  const b = new Mason(0.5);
  WORKS[kind].draw(b, k, { x: 100, z: 50, done: k }, () => 0);
  return b.solids;
};
test('it is dry in a finished cabin and a finished house, whichever way they stand, and not beside them', () => {
  for (const kind of ['cabin', 'house'])
    for (const yaw of [0, 0.7, 2.4]) {
      const at = over(built(kind, 1), yaw);
      for (const [x, z] of [[0, 0], [1.8, 1.2], [-1.8, -1.2], [-2, 1.3]]) assert.ok(at(x, z) > 12, `${kind} ${yaw} ${x} ${z}: ${at(x, z)}`); // prettier-ignore
      assert.ok(at(4.6, 0) < 0 && at(0, -4.2) < 0, kind);
    }
});
test('walls without a roof keep nothing out, nor does a table', () => {
  assert.ok(over(built('cabin', 0.6))(0, 0) < 0);
  assert.ok(over(built('fire', 1))(0, 0) < 0);
});
test('a roof with three corners is a roof with three corners', () => {
  const b = new Mason(0.5),
    [p, q, r] = [[-3, -3], [3, -3], [-3, 3]]; // prettier-ignore
  b.solidOnly([...[p, q, r, r].map(([x, z]) => [x, 2.2, z]), ...[p, q, r, r].map(([x, z]) => [x, 2.4, z])]);
  const at = over(b.solids);
  assert.ok(at(-2, -2) > 12);
  assert.ok(at(2, 2) < 0);
});
test('a camp has bare earth in it, and rain', () => {
  const map = roofs(
      new Float32Array(N * N),
      N,
      CELL,
      92,
      42,
      [{ d: { x: 100, y: 10, z: 50 }, bare: WORKS.camp.bare }],
      flat,
    ),
    at = (x, z) => map[Math.floor((50 + z - 42) / CELL) * N + Math.floor((100 + x - 92) / CELL)];
  for (const [x, z] of [[0, 0], [3, 2], [-2, -3]]) assert.equal(at(x, z), 10); // prettier-ignore
  assert.ok(at(7, 0) < 0 && at(0, 7) < 0);
});
test('it is dry in every corner of a drawn cabin', () => {
  for (const [roof, ends] of [
    ['straw', 'slope'],
    ['grass', 'gable'],
  ]) {
    const plan = { pts: [[-4, -4], [4, -4], [4, 0], [0, 0], [0, 4], [-4, 4]], trees: [], door: { i: 0, t: 4 }, floor: 'earth', roof, ends }, // prettier-ignore
      b = new Mason(0.5);
    WORKS.shaped.draw(b, 1, { x: 100, z: 50, done: 1, plan }, () => 0);
    const at = over(b.solids);
    let wet = 0;
    for (let x = -3.6; x < 3.7; x += 0.25)
      for (let z = -3.6; z < 3.7; z += 0.25) if ((x < -0.4 || z < -0.4) && at(x, z) < 11.9) wet++;
    assert.equal(wet, 0, `${roof} ${ends}`);
    assert.ok(at(2.5, 2.5) < 0, 'the yard in its crook is outside');
  }
});

// Lost in a merge more than once, and then it rains into every house.
test('the game keeps the map of roofs up to date', async () => {
  const { readFile } = await import('node:fs/promises'),
    s = await readFile(new URL('../js/game/walking.js', import.meta.url), 'utf8');
  assert.match(s, /new Roofs\(stage\)/);
  assert.match(s, /roofs\.update\(/);
});
test('no grass grows in a shed or a barn, however low the roof is, and nobody bumps into that roof', () => {
  const b = new Mason(0.5);
  shed(put(b, 0, 0, 0, 0.4), { w: 3, d: 2, seed: 0.3 }, () => 0);
  barn(put(b, 0, 0, 5), { seed: 0.3 }, () => 0);
  const at = over(b.solids, 0.7, b.covers),
    [c, s] = [Math.cos(0.4), Math.sin(0.4)];
  for (const [u, t] of [[0, -1], [-1.2, -0.3], [1.2, -1.9], [-1.2, -1.9]]) assert.ok(at(u * c + t * s, -u * s + t * c) > 10, `shed ${u} ${t}`); // prettier-ignore
  for (const [x, z] of [
    [0, 5],
    [2.6, 6.8],
    [-2.6, 3.2],
  ])
    assert.ok(at(x, z) > 12, `barn ${x} ${z}`);
  assert.ok(at(0, 2) < 0);
  for (const q of b.solids)
    assert.ok(Math.min(q.hi[0] - q.lo[0], q.hi[2] - q.lo[2]) < 1.5, 'only walls and posts are solid');
});
test('a haystack looks outwards on every side and has no holes', () => {
  const b = new Mason(0.5);
  rick(b, 0, 0, 0, 1.5, 2, 0.3);
  const { p, n } = b;
  let out = 0,
    round = 0;
  for (let i = 0; i < p.length; i += 9) {
    if (b.f[(i / 3) * 4 + 2] !== 90) continue; // the stick and the wisps
    const P = k => p.slice(i + 3 * k, i + 3 * k + 3),
      [a, q, r] = [P(0), P(1), P(2)],
      u = q.map((v, k) => v - a[k]),
      v = r.map((w, k) => w - a[k]),
      f = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    round++;
    if (f[0] * n[i] + f[1] * n[i + 1] + f[2] * n[i + 2] > 0 && n[i] * a[0] + n[i + 2] * a[2] > -0.05) out++;
  }
  assert.equal(round, 144);
  assert.equal(out, round);
});
