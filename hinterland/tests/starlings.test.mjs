// Starlings (js/starlings.js): that they are there on autumn evenings and not by day or in summer, that they stay together in the air, and that all are down when it is dark.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.matchMedia ??= () => ({ matches: false });
const { Starlings, tonight } = await import('hinterland/js/starlings.js'),
  { sample, water } = await import('hinterland/js/map.js'),
  { AT } = await import('hinterland/js/lands.js');

const fen = { id: 'fen', x: AT.weald[0] + 60, z: AT.weald[1], r: 40 };
function world(day, part) {
  let q = 99;
  Math.random = () => (q = (q * 16807) % 2147483647) / 2147483647;
  const [x, z] = AT.weald,
    stage = { eye: { x, y: sample(x, z) + 1.7, z, yaw: 0 }, mat: () => null, scene: { add() {} }, frustum: { intersectsSphere: () => true } }, // prettier-ignore
    g = { stage, edge: { stage }, st: { x, y: sample(x, z), z }, day: day + part, date: () => g.day, inside: () => false, sound: { bird() {} }, habitats: { near: () => [fen] }, grove: { about: () => [], tops: () => [] } }, // prettier-ignore
    s = new Starlings(g);
  return { g, s, run: secs => { for (let t = 0; t < secs; t += 0.05) s.update(0.05, { v: 0 }); } }; // prettier-ignore
}
let day = 60;
while (!tonight(fen, day)) day++;

test('they come before dark in autumn, and not at noon or in summer', () => {
  for (const [d, part, there] of [[day, 0.6, true], [day, 0.4, false], [30, 0.6, false]]) { // prettier-ignore
    const w = world(d, part);
    w.run(3);
    assert.equal(!!w.s.nearest(), there, `day ${d}, ${part}`);
  }
});
test('hundreds keep together and out of each other, and go down into the reeds when it is dark', () => {
  const w = world(day, 0.6);
  w.run(50);
  const B = w.s.flock.birds,
    mid = k => B.reduce((v, b) => v + b[k], 0) / B.length,
    [x, y, z] = [mid('x'), mid('y'), mid('z')],
    off = B.map(b => Math.hypot(b.x - x, b.y - y, b.z - z)).sort((a, b) => a - b);
  assert.ok(w.s.nearest().n > 300);
  assert.ok(off[Math.floor(off.length * 0.8)] < 60, `most within ${off[Math.floor(off.length * 0.8)]} m`);
  assert.ok(off[Math.floor(off.length / 2)] > 4, 'not in a heap');
  assert.ok(y > sample(x, z) + 14, 'high enough to be seen');
  w.g.day = day + 0.66;
  w.run(75);
  assert.equal(w.s.flock.mood, 'sit');
  for (const b of B) assert.ok(b.down && Math.hypot(b.x - fen.x, b.z - fen.z) <= fen.r && b.y < Math.max(sample(b.x, b.z), water(b.x, b.z)) + 2); // prettier-ignore
});
