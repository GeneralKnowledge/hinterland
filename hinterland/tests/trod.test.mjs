// Grass and corn that lie down where somebody has walked (base/trod.js).
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { Trod } = await import('base/trod.js');

const made = () => {
  const stage = { eye: { x: 0, z: 0 }, U: { tTrod: { value: null }, uTrod: { value: { set() {}, z: 0 } } } },
    t = new Trod(stage);
  return { t, stage, at: (x, z) => [...t.data.subarray(o(x, z), o(x, z) + 3)] };
};
const o = (x, z) => ((Math.floor(z * 4) & 255) * 256 + (Math.floor(x * 4) & 255)) * 4;
const walk = (t, id, from, to) => {
  for (let z = from; from < to ? z <= to : z >= to; z += from < to ? 0.1 : -0.1) t.go(id, 1, z);
};

test('it lies where somebody went, pointing on and to either side, and stands beside it', () => {
  const { t, at } = made();
  walk(t, 'a', 0, 6);
  const [, along, lies] = at(1, 3);
  assert.ok(lies > 180 && along > 170);
  assert.ok(at(1.4, 3)[0] > 128 && at(0.6, 3)[0] < 128);
  assert.equal(at(2.5, 3)[2], 0);
});

test('it gets up again, and then costs nothing', () => {
  const { t, stage, at } = made();
  walk(t, 'a', 0, 6);
  for (let i = 0; i < 75 * 30; i++) t.update(1 / 30);
  assert.ok(at(1, 3)[2] > 40 && at(1, 3)[2] < 150);
  for (let i = 0; i < 600 * 30; i++) t.update(1 / 30);
  assert.equal(at(1, 3)[2], 0);
  assert.equal(stage.U.uTrod.value.z, 0);
});

test('whoever is put down somewhere else leaves no track between', () => {
  const { t, at } = made();
  t.go('a', 1, 0);
  t.go('a', 1, 20);
  assert.equal(at(1, 10)[2], 0);
});

test('ground that comes into the picture is clean', () => {
  const { t, stage, at } = made();
  t.update(0.01);
  walk(t, 'a', 0, 6);
  assert.ok(at(1, 3)[2] > 0);
  for (let i = 0; i < 64; i++) {
    stage.eye.x += 1;
    t.update(0.001);
  }
  assert.equal(at(65, 3)[2], 0); // the same dot, 64 m on
});
