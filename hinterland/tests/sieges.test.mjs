// Sieges (base/engines.js, ablaze.js, storm.js; js/sieges.js), without anybody to see them: what a stone does to ranks of people, and a gate that is stormed.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Battle } = await import('base/battle.js'),
  { Engines } = await import('base/engines.js'),
  { Fires } = await import('base/ablaze.js'),
  { GEAR, WEAR } = await import('base/crowd.js'),
  { marches, stormed } = await import('../js/sieges.js');

const people = () => {
  let id = 0;
  return (side, i, as) => ({ id: ++id, p: {}, world: {}, ...(as === 'brother' ? { gear: GEAR.sword, wear: WEAR.tall + WEAR.helmet + WEAR.plates } : {}) }); // prettier-ignore
};
const whole = b => {
  for (const m of b.men)
    assert.ok(Number.isFinite(m.x + m.z + m.yaw + m.health + (m.lift ?? 0)), `${m.id} is nowhere`);
};
// a gate with a tower to each side of it and thirty metres of wall beyond each, on level ground
const gate = () => {
  const high = 7,
    wall = (x, z) => z > -2.2 && z < 1.75 && Math.abs(x) > 17 && Math.abs(x) < 47,
    roof = (x, z) => Math.abs(x) > 5.5 && Math.abs(x) < 17 && z > -5 && z < 6.7,
    run = x => ({ x, z: 0, ux: 1, uz: 0, nx: 0, nz: 1, L: 30, in: -2.1, out: 1.7, foot: 3.45, high });
  return { at: (x, z) => ({ x, z }), runs: [run(-47), run(17)], yaw: 0, gate: { x: 0, z: 0, nx: 0, nz: 1, half: 4.7, high: 7.5 }, up: (x, z) => (wall(x, z) ? high : roof(x, z) ? 9 : 0), ground: () => 0, inside: (x, z) => z < 0 }; // prettier-ignore
};
const storms = (seed, o, stop = () => false) => {
  const place = gate(),
    b = new Battle({ seed, up: place.up }),
    S = stormed(b, place, people(), o);
  for (let i = 0; i < 30 * 420 && b.over === null && !stop(S, b); i++) b.update(1 / 30);
  whole(b);
  return { b, S, ...S.F.count };
};

test('a stone from the side takes a good many of the Order off their feet, and only then does the battle begin', () => {
  let down = 0;
  for (const seed of [1, 2, 3]) {
    const b = new Battle({ seed }),
      S = marches(b, { x: 0, z: 0, yaw: 0 }, people(), { level: () => 0 });
    let met = 0;
    for (let i = 0; i < 30 * 90 && !(S.hit && b.t > S.hit + 6); i++) {
      b.update(1 / 30);
      if (!S.hit) met += b.men.some(m => m.mode !== 'fight');
    }
    assert.ok(S.hit, 'it was let go and it came down among them');
    assert.equal(met, 0, 'nobody was hurt before it');
    down += b.engines.count.struck + b.engines.count.bowled;
    whole(b);
  }
  assert.ok(down / 3 > 15, `${down / 3}`);
});
test('a march goes on to its end', () => {
  const b = new Battle({ seed: 4 }),
    S = marches(b, { x: 0, z: 0, yaw: 0 }, people(), { level: () => 0 });
  for (let i = 0; i < 30 * 300 && b.over === null; i++) b.update(1 / 30);
  assert.notEqual(b.over, null);
  assert.match(S.says(), /brother/);
  whole(b);
});
test('a gate is stormed to the end: it breaks, people get over the top, fall, are scalded and burn', () => {
  const l = [1, 2].map(s => storms(s));
  for (const { b, S } of l) {
    assert.notEqual(b.over, null);
    assert.match(S.says(), /wall held|city is taken/);
  }
  for (const k of ['fell', 'scalded', 'over', 'blows', 'pushed'])
    assert.ok(l.reduce((n, q) => n + q[k], 0) > 2, k);
  assert.ok(l.some(q => q.S.F.open));
  assert.ok(l.every(q => q.b.engines.fires.caught > 0));
  // nobody hangs on a ladder who cannot hold on
  for (const { b } of l) assert.ok(!b.men.some(m => m.ladder && (m.mode === 'dead' || m.mode === 'hurt')));
});
test('a wall with many on it is not taken, and one with hardly anybody is', () => {
  assert.equal(storms(5, { army: 80, guards: 50, yard: 70 }).b.over, 1);
  assert.equal(storms(5, { guards: 4, yard: 3 }).b.over, 0);
});
test('whoever burns can set the next one on fire, and it goes out', () => {
  const b = new Battle({ seed: 3 }),
    E = new Engines(b),
    F = new Fires(E),
    who = people(),
    men = Array.from({ length: 12 }, (_, i) => b.add({ ...who(0, i), side: 0, x: (i % 4) * 0.7, z: (i >> 2) * 0.7, yaw: 0, home: [0, 100] })); // prettier-ignore
  F.catches(men[5], 0.8);
  for (let i = 0; i < 30 * 60; i++) b.update(1 / 30);
  assert.ok(F.caught >= 1);
  assert.ok(!men.some(m => m.fire), 'nobody burns for ever');
});
