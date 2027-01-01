// What animals do when it pours: goats and deer mind it, and when it is over they shake themselves.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { habit } = await import('base/atease.js');

test('in heavy rain they get up and stand, and shake themselves when it is over', () => {
  for (let seed = 0; seed < 1; seed += 0.1) {
    const b = { x: 0, z: 0, yaw: 0, seed, lie: 0 },
      did = { wet: {}, dry: {} };
    let shaken = false;
    for (let t = 0; t < 400; t += 0.1) {
      const wet = t > 60 && t < 260 ? 1 : 0,
        how = habit(b, 0.1, {
          way: 'deer',
          mood: 'graze',
          mates: [],
          wet,
          lee: 1.2,
          home: { x: 0, z: 0, r: 3 },
        });
      if (t > 90 && wet) {
        did.wet[b.doing] = (did.wet[b.doing] ?? 0) + 0.1;
        if (b.doing === 'stand') assert.ok(Math.abs(how.yaw - 1.2) < 0.4, 'tail to the wind');
      }
      if (t > 260 && t < 276 && b.doing === 'shake') shaken = true;
      if (t > 300) did.dry[b.doing] = (did.dry[b.doing] ?? 0) + 0.1;
    }
    assert.ok(!did.wet.graze && did.wet.stand > 60, JSON.stringify(did.wet));
    assert.ok(did.dry.graze > 20, JSON.stringify(did.dry));
    assert.ok(shaken, 'it shakes the water out');
  }
});
test('one that has only been led about so far does not lose its way when it is let be', () => {
  const b = { x: 9, z: 0, yaw: 1, doing: 'walk', did: 0, long: 20, lie: 0 },
    how = habit(b, 0, { way: 'deer', mood: 'graze', mates: [], wet: 1, lee: 1, home: { x: 0, z: 0, r: 3 } });
  assert.ok(Number.isFinite(how.yaw) && Number.isFinite(b.bent));
});
test('a herd walks to the thickest trunk near it, and on when the rain will not end', async () => {
  const { Beasts } = await import('base/beasts.js'),
    trees = [
      { x: 20, z: 5, girth: 0.3 },
      { x: 30, z: 10, girth: 0.9 },
      { x: 5, z: -5, girth: 1, wet: true },
    ];
  let rain = 1;
  const land = {
      h: () => 0,
      dark: () => 0,
      season: () => 1,
      home: (i, j) => (i === 0 && j === 0 ? { x: 0, z: 0 } : null),
      trunks: (x, z, r) => trees.filter(t => Math.hypot(t.x - x, t.z - z) < r),
      wet: (x, z) => (Math.hypot(x - 5, z + 5) < 1 ? 0.5 : -3),
      rain: () => rain,
      lee: () => 0,
    },
    B = new Beasts({}, {}, land, { draw() {} }),
    who = { x: 90, z: 90, y: 0 };
  for (let t = 0; t < 60; t += 0.1) B.update(0.1, who, 0);
  const h = [...B.herds.values()][0],
    far = () => Math.max(...h.list.filter(b => !b.hid).map(b => Math.hypot(b.x - 30, b.z - 10)));
  assert.ok(h.cover?.tree && far() < 9, `${JSON.stringify(h.cover)} ${far()}`);
  for (let t = 0; t < 400; t += 0.1) B.update(0.1, who, 0);
  assert.equal(h.cover, null);
  rain = 0;
});
