// Where rain and grass stay out (base/roofs.js), without a picture.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { roofs } = await import('base/roofs.js'),
  { Mason } = await import('base/blocks.js'),
  { WORKS } = await import('base/works.js');
const N = 64,
  CELL = 0.25,
  flat = () => 10;
// The map of one thing standing at 100, 50, turned by yaw; at(x, z): the roof over a place, in its own directions.
function over(solids, yaw = 0) {
  const map = roofs(
    new Float32Array(N * N),
    N,
    CELL,
    92,
    42,
    [{ d: { x: 100, y: 10, z: 50, yaw }, solids }],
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
