// Being heard and seen (base/unheard.js): whoever creeps gets where somebody who walks does not.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { steps, ears, sight, Wary } = await import('base/unheard.js');

// Somebody comes up from behind, from ten metres to within reach, and how far the other has got with noticing.
const comes = (v, how = {}) => {
  const w = new Wary();
  let d = 10;
  while (d > 0.9) {
    d -= v / 30;
    w.step(1 / 30, [{ id: 1, d, hears: ears(steps({ v, ...how }), how), sees: sight({ x: 0, z: 0, yaw: 0 }, { x: 0, z: d }, how) }]); // prettier-ignore
  }
  return w.of(1);
};
test('from behind, whoever creeps is not noticed on a still night, and whoever walks or runs is', () => {
  assert.ok(comes(0.8, { low: 0.4 }) < 0.7, `${comes(0.8, { low: 0.4 })}`);
  assert.equal(comes(2.1), 1);
  assert.equal(comes(5.4), 1);
});
test('a noisy street hides a step, snow and grass a little, and softer clothes a little', () => {
  assert.ok(comes(1.5, { din: 0.9 }) < comes(1.5));
  assert.ok(steps({ v: 1, on: 'grass' }) < steps({ v: 1, on: 'stone' }));
  const plain = steps({ v: 1 }),
    soft = steps({ v: 1, hush: 0.1 });
  assert.ok(Math.abs(soft / plain - 0.9) < 1e-9);
  assert.equal(steps({ v: 0 }), 0);
});
test('nobody sees behind them, through a wall or asleep, and less far in the dark', () => {
  const o = { x: 0, z: 0, yaw: 0 },
    ahead = { x: 0, z: -6 };
  assert.ok(sight(o, ahead) > 0.7);
  assert.equal(sight(o, { x: 0, z: 6 }), 0);
  assert.equal(sight(o, ahead, { asleep: true }), 0);
  assert.equal(sight(o, ahead, { wall: true }), 0);
  assert.equal(sight(o, { x: 0, z: -9 }, { dark: 1, low: 0.4 }), 0);
});
test('whoever has nearly noticed something forgets it again', () => {
  const w = new Wary();
  w.step(0.2, [{ id: 1, d: 1, hears: 4 }]);
  const k = w.of(1);
  assert.ok(k > 0.2);
  for (let i = 0; i < 40; i++) w.step(0.1, [{ id: 1, d: 1 }]);
  assert.equal(w.of(1), 0);
});
