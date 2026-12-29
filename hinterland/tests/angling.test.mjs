// Fishing for everybody (js/angling.js), without a picture.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { living, state, KEEPS, Angling } = await import('hinterland/js/angling.js'),
  { bites, KINDS } = await import('hinterland/js/life/fish.js');

test('what bites is what swims there, and minnows do not', () => {
  const { lives, shoal } = living([
    { kind: 'trout', x: 3, z: 0 },
    { kind: 'minnow', x: 1, z: 0 },
    { kind: 'bream', x: 14, z: 0 },
  ]);
  assert.deepEqual([...lives], ['trout', 'roach']);
  const lake = Object.fromEntries(Object.keys(KINDS).map(k => [k, lives.has(k) ? KINDS[k].most : 0])),
    { of, rate } = bites(3, 0, shoal, lake, 100.05);
  assert.ok(rate > 0 && of.trout > of.roach && of.pike === 0 && of.perch === 0);
});
test('raw fish keeps for two days, and then it is for the crows', () => {
  assert.equal(state(10, 10.4), 'fresh');
  assert.equal(state(10, 11.9), 'soon');
  assert.equal(state(10, 10.1 + KEEPS), 'off');
  const st = { bag: { fish: {}, fresh: 0 }, x: 0, z: 0 },
    told = [],
    g = { st, date: () => g.day, day: 20, hint: l => told.push(l) },
    a = new Angling(g);
  a.keep({ trout: 1, roach: 2 });
  assert.equal(a.fishes(), 3);
  g.day = 21;
  a.keep({ perch: 1 }); // the oldest decides
  assert.equal(st.bag.fresh, 20);
  a.spend(2);
  assert.deepEqual(st.bag.fish, { perch: 1, trout: 1 });
  g.day = 23;
  a.update(9, {});
  assert.equal(a.fishes(), 0);
  assert.equal(told.length, 1);
});
