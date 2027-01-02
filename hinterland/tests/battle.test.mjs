// Many people fighting (base/battle.js), without anybody to see it.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Battle, SOLDIER, uprising } = await import('base/battle.js'),
  { WEAR } = await import('base/crowd.js'),
  fight = (seed, o, after = 0) => {
    const b = new Battle({ seed });
    let id = 0;
    uprising(b, { x: 0, z: 0, who: () => ({ id: ++id }), ...o });
    for (let i = 0; i < 30 * 240 && b.over === null; i++) b.update(1 / 30);
    for (let i = 0; i < 30 * after; i++) b.update(1 / 30);
    return b;
  },
  wins = o => [11, 22, 33, 44, 55, 66].filter(s => fight(s, o).over === 0).length;

test('ten who stand together beat fifty who do not; without their wall they lose more often than they win', () => {
  assert.ok(wins({}) >= 5);
  assert.ok(wins({ drill: false }) <= 4);
});
test('a wall can be drowned', () => assert.ok(wins({ peasants: 220 }) <= 2));
test('the same battle ends the same way', () => assert.deepEqual(fight(7, {}).tally(), fight(7, {}).tally()));
test('nobody is lost count of, and nobody is somewhere that is no place', () => {
  const b = fight(5, {}, 60);
  for (const s of b.tally()) assert.equal(s.stand + s.ran + s.hurt + s.dead, s.of);
  for (const m of b.men) assert.ok(Number.isFinite(m.x + m.z + m.yaw + m.health));
});
test('a first step that takes no time loses nobody', () => {
  const b = new Battle({ seed: 5 });
  let id = 0;
  uprising(b, { x: 0, z: 0, who: () => ({ id: ++id }) });
  for (const dt of [0, 0, 1 / 30, 1 / 30]) b.update(dt);
  for (const m of b.men) assert.ok(Number.isFinite(m.x + m.z + m.yaw));
});
test('some of those who are down are alive, a minute later fewer are', () => {
  const now = fight(5, {}).tally()[1],
    then = fight(5, {}, 60).tally()[1];
  assert.ok(now.hurt > 3 && now.dead > 3);
  assert.ok(then.dead > now.dead);
});
test('where a blow lands decides', () => {
  const one = () => {
      const b = new Battle({ seed: 3 });
      return b.add({ id: 1, side: 0, x: 0, z: 0, yaw: 0, gear: 4 });
    },
    after = (hit, how = {}) => {
      const m = one();
      m.battle.struck(m, { dx: 0, dz: 1, square: 1, ...hit }, how);
      return m;
    };
  assert.notEqual(after({ part: 'neck' }).mode, 'fight', 'an edge to the neck');
  assert.equal(after({ part: 'neck', square: 0.1 }).mode, 'fight', 'the same, only grazing');
  assert.ok(after({ part: 'chest', square: 0.1 }).health > 0.9, 'a glancing blow');
  assert.equal(after({ part: 'shield' }).health, 1, 'a shield');
  const m = one();
  for (let i = 0; i < 2 && m.mode === 'fight'; i++)
    m.battle.struck(m, { part: 'leg', dx: 0, dz: 1 }, { arrow: true, weight: 0.6 });
  assert.equal(m.mode, 'hurt', 'two arrows in the legs, and they cannot stand, but live');
});
test('somebody runs without their tall shield', () => {
  const b = new Battle({ seed: 3 }),
    m = b.add({ id: 1, side: 0, x: 0, z: 0, yaw: 0, gear: 4, wear: WEAR.tall + WEAR.helmet });
  b.flees(m);
  assert.equal(m.wear, WEAR.helmet);
});
test('the wounded of those who won are taken away', () => {
  const b = new Battle({ seed: 3 });
  let id = 0;
  uprising(b, { x: 0, z: 0, peasants: 1, who: () => ({ id: ++id }) });
  const [, a, c] = b.men;
  b.fell(b.men.at(-1), { part: 'chest' }, 0);
  b.fell(a, { part: 'leg' }, 0.6);
  b.fell(c, { part: 'belly' }, 0.6);
  for (let i = 0; i < 30 * 120; i++) b.update(1 / 30);
  assert.ok(a.safe && c.safe);
});
test('somebody whose legs are gone may live, drags themselves home and never walks', () => {
  for (const [dz, lies] of [
    [-1, 'belly'],
    [1, 'sits'],
  ]) {
    const b = new Battle({ seed: 5 });
    const m = b.add({ id: 1, side: 0, x: 0, z: 0, yaw: 0, gear: 0, home: [0, 60] });
    b.fell(m, { part: 'leg', dx: 0, dz }, 0.6);
    assert.equal(m.lies, lies);
    m.bleeds = 0;
    for (let i = 0; i < 30 * 200; i++) b.update(1 / 30);
    assert.equal(m.mode, 'hurt');
    assert.ok(m.z > 4 && m.z < 40, `got to ${m.z}`);
  }
});
test('of two walls that meet, the one that is losing runs before all of it is dead', () => {
  let ran = 0;
  for (const seed of [99, 198, 297]) {
    const b = new Battle({ seed });
    let id = 0;
    for (const side of [0, 1]) {
      const d = side ? -1 : 1,
        l = Array.from(
          { length: 24 },
          (_, i) =>
          b.add({ ...SOLDIER, wear: SOLDIER.wear(), id: ++id, side, x: ((i % 8) - 3.5) * 0.9, z: d * (8 + Math.floor(i / 8)), yaw: side ? Math.PI : 0, home: [0, d * 70] }), // prettier-ignore
        );
      b.wall(l, { x: 0, z: d * 8, yaw: side ? Math.PI : 0 });
    }
    // slow work (respite.js): they draw apart for breath and change rows, which can take more than a quarter of an hour
    for (let i = 0; i < 20 * 1200 && b.over === null; i++) b.update(1 / 20);
    assert.notEqual(b.over, null);
    ran += b.men.filter(m => m.mode === 'flee' || m.mode === 'gone').length;
  }
  assert.ok(ran > 9, `${ran} ran`);
});
test('whoever is struck down while they are falling over still lies somewhere', () => {
  const b = new Battle({ seed: 3 });
  for (let i = 0; i < 30; i++) {
    const m = b.add({ id: i + 1, side: 0, x: i * 9, z: 0, yaw: 0, heart: 1, home: [0, 50] });
    m.over = { t: 0, name: 'pulledover', long: 1, lies: 2 }; // how brawl.js keeps a fall
    b.fell(m, { part: 'chest', dx: 0, dz: 1 }, 0.9, null);
    Object.assign(m, { health: 0.9, bleeds: 0, look: 99, moves: true, lies: 'back' });
  }
  for (let i = 0; i < 30 * 40; i++) b.update(1 / 30);
  for (const m of b.men) assert.ok(Number.isFinite(m.x + m.z + m.yaw));
});
test('one of them behind a tree does not stop all the others for ever', () => {
  const b = new Battle({ seed: 3 }),
    l = Array.from({ length: 24 }, (_, i) => b.add({ id: i, side: 0, x: i - 12, z: 0, skill: 0.7, heart: 1, yaw: 0 })); // prettier-ignore
  const those = [0, 1, 2, 3].map(i => b.add({ id: 90 + i, side: 1, x: i, z: -90, skill: 0.5, heart: 1, yaw: Math.PI })); // prettier-ignore
  b.wall(those, { x: 0, z: -90, yaw: Math.PI, goes: false });
  const w = b.wall(l, { x: 0, z: 0, yaw: 0, ranks: 3, pace: 0.95 }),
    tree = { x: w.slots[4].x, z: -12 };
  for (let t = 0; t < 60; t += 1 / 30) {
    b.update(1 / 30);
    // somebody in front of whom the trunk is: it keeps them where they are
    const m = l[0];
    if (Math.hypot(m.x - tree.x, m.z - tree.z) < 3) m.z = Math.max(m.z, tree.z + 0.5);
  }
  assert.ok(w.z < -30, `they stood still at ${w.z.toFixed(1)}`);
});
