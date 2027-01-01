// What the graphics card has said about where plants grow (base/rooted.js).
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { Rooted } = await import('base/rooted.js');
const answer = (per, lit) => {
  const px = new Uint8Array(per * 4);
  for (const k of lit) px.set([k, 2 * k, 3 * k, 255], k * 4);
  return px;
};
test('a tile is asked about until there is an answer, and then holds only the places with a plant', () => {
  const r = new Rooted({}, {});
  assert.equal(r.of(-3, 7, 20, 12, 1), null);
  assert.deepEqual(r.wish, [[-3, 7, 20]]);
  r.wish.length = 0;
  r.learn(-3, 7, 20, 12, answer(12, [2, 5, 11]), 0, 1);
  const t = r.of(-3, 7, 20, 12, 2);
  assert.deepEqual([...t.k], [2, 5, 11]);
  assert.deepEqual([...t.at.slice(3, 6)], [5, 10, 15]);
  assert.equal(r.wish.length, 0);
});
test('it is asked again after a while, from much nearer, and when more plants are wanted; what is known holds until then', () => {
  const r = new Rooted({}, {});
  r.learn(1, 1, 40, 12, answer(12, [3]), 0, 1);
  assert.ok(r.of(1, 1, 40, 12, 5) && !r.wish.length);
  assert.ok(r.of(1, 1, 40, 12, 400) && r.wish.length === 1);
  assert.ok(r.of(1, 1, 15, 12, 5) && r.wish.length === 2);
  assert.equal(r.of(1, 1, 40, 20, 5), null);
});
test('another month, or another field nearby, makes it forget; the eye moving past the same field does not', () => {
  const bloom = { value: [0.2, 0.9] },
    at = { x: 30, y: 5, z: 1, w: 0, isVector4: true },
    r = new Rooted({}, { uBloom: bloom, uFieldA: { value: [at] } }),
    stage = { eye: { x: 100, z: 100 }, U: {} };
  assert.equal(r.changed(stage), false);
  stage.eye.x += 4;
  at.x -= 4;
  assert.equal(r.changed(stage), false);
  bloom.value[0] = 0.3;
  assert.equal(r.changed(stage), true);
  at.x += 50;
  assert.equal(r.changed(stage), true);
  assert.equal(r.changed(stage), false);
});
