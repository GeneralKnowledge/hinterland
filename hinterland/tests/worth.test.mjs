// What makes a spot worth settling (base/worth.js).
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { worth, choose, reasons } = await import('base/worth.js');

// a river along x = 0, a road along z = 0 that another meets at 300, a marsh round (-400, 0), a steep hill in the north
const land = {
  height: (x, z) => (z > 500 ? (z - 500) * 0.5 : 0),
  wet: (x, z) => Math.max(0, 1 - Math.hypot(x + 400, z) / 150),
  water: x => Math.abs(x),
  road: (x, z) => Math.min(Math.abs(z), z > 0 ? Math.abs(x - 300) : Infinity),
  forks: [{ x: 300, z: 0, n: 3 }],
  near: [
    { x: 60, z: -500, gives: 'fish' },
    { x: 200, z: -500, gives: 'game' },
  ],
};
test('nobody settles in the river or in the marsh', () => {
  assert.equal(worth(2, 0, land).v, -Infinity);
  assert.equal(worth(-400, 10, land).v, -Infinity);
});
test('water, a fork in the road, and level ground each make a place better', () => {
  assert.ok(worth(70, -200, land).v > worth(900, -200, land).v);
  assert.ok(worth(300, -30, land).v > worth(700, -30, land).v);
  assert.ok(worth(70, 100, land).v > worth(70, 800, land).v);
});
test('a neighbour with fish or game to sell is a reason, and is named', () => {
  const w = worth(120, -450, land);
  assert.deepEqual(w.from.map(o => o.gives).sort(), ['fish', 'game']);
  assert.ok(w.v > worth(120, -450, { ...land, near: [] }).v);
  assert.equal(worth(60, -490, land, { apart: 100 }).v, -Infinity);
});
test('an inn ends up by the fork, and somebody who wants to be alone does not', () => {
  const grid = i => [-900 + 50 * (i % 37), -900 + 50 * Math.floor(i / 37)],
    inn = choose(1369, grid, land, { r: 15, cares: { fork: 2, road: 1.5 } }),
    loner = choose(1369, grid, land, { r: 10, cares: { fork: -1, road: -1, food: 0, alone: 2 } });
  assert.ok(Math.hypot(inn.x - 300, inn.z) < 130, `${inn.x}, ${inn.z}`);
  assert.ok(Math.hypot(loner.x - 300, loner.z) > 500 && Math.abs(loner.z) > 200, `${loner.x}, ${loner.z}`);
  assert.ok(reasons(inn.why).includes('fork'));
});
