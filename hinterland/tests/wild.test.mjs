// Bears, wolves and voices through the year: base/wild.js, base/beasts.js, js/nerve.js. How often it goes wrong over many days: tools/wild.mjs.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Wild } = await import('base/wild.js');
const { YEAR } = await import('base/world.js');
const { nerve, voices, DARE } = await import('../js/nerve.js');
const { days } = await import('../tools/wild.mjs');

// Somebody goes up to a bear until they are `near` metres off, stands there for as long as `stands`, and goes back. How many bites it cost.
const meet = (seed, { cubs = 0, near = 8, stands = 3, from = 60, den } = {}) => {
  let q = seed * 7907;
  Math.random = () => (q = (q * 16807) % 2147483647) / 2147483647;
  const said = [],
    W = new Wild({}, null, { h: () => 0, trunks: () => [], dark: () => 0.6, den }, { bodies: { draw() {} } });
  let bites = 0;
  W.hunt = { fire: () => 1e9, off: () => false, bite: () => bites++ };
  W.onBear = what => said.push(what);
  if (!den) W.put('bear', 0, 0, 0, 0, { cubs });
  const who = { x: 0, z: from };
  let stood = 0;
  for (let i = 0; i < 1600; i++) {
    const b = [...W.bears.values()].find(Boolean)?.b,
      d = b ? Math.hypot(b.x - who.x, b.z - who.z) : 99,
      back = stood > stands || i > 800;
    let v = 0;
    if (back) v = 1.6;
    else if (d > near) v = -1.6;
    else stood += 0.05;
    who.z += v * 0.05;
    W.update(0.05, who, Math.abs(v), []);
  }
  return { bites, said, W };
};
const many = (n, o) => Array.from({ length: n }, (_, i) => meet(i + 1, o));
const hurt = l => l.filter(r => r.bites).length;

test('a bear that is passed at a distance does nothing but look', () => {
  for (const cubs of [0, 2]) assert.equal(hurt(many(20, { cubs, near: 32 })), 0);
});
test('one that sees somebody come from afar goes away by itself', () => {
  assert.ok(hurt(many(40, { near: 7 })) < 4);
});
test('nobody is bitten without being warned, and a bear with young is the dangerous one', () => {
  // round a rock, and there it is
  const alone = many(60, { from: 13, near: 6 }),
    young = many(60, { from: 13, near: 6, cubs: 2 });
  for (const r of [...alone, ...young]) if (r.bites) assert.ok(r.said.includes('warns'), r.said.join());
  assert.ok(hurt(alone) < 60 / 4, `alone: ${hurt(alone)} of 60`);
  assert.ok(hurt(young) > 2 * hurt(alone), `with young: ${hurt(young)}, alone: ${hurt(alone)}`);
  assert.ok(Math.max(...alone.concat(young).map(r => r.bites)) <= 3, 'it stops');
});
test('a bear asleep in its den lies still until somebody comes right up to it', () => {
  const den = (i, j) =>
      i || j ? null : { id: 'a', x: 0, y: 0, z: 0, yaw: 0, cubs: 1, small: 0.2, asleep: true },
    by = meet(1, { den, near: 6 }),
    [e] = [...by.W.bears.values()].filter(Boolean);
  assert.deepEqual([e.b.asleep, e.kids[0].asleep, e.b.lie, by.bites], [true, true, 1, 0]);
  assert.ok(by.said.includes('sleeps'));
  assert.ok(by.W.sleeper({ x: 1, z: 1 }));
  const on = meet(1, { den, near: 1.5 });
  assert.equal([...on.W.bears.values()].filter(Boolean)[0].b.asleep, false);
});
test('a bear that roams keeps out of the water and off the cliffs', () => {
  let q = 77;
  Math.random = () => (q = (q * 16807) % 2147483647) / 2147483647;
  // a stream on both sides of its home
  const wet = (x, z) => Math.abs(Math.abs(x) - 22) < 5,
    W = new Wild({}, null, { h: () => 0, trunks: () => [], dark: () => 0.6, wet }, { bodies: { draw() {} } }),
    b = W.put('bear', 0, 0, 0);
  let went = 0;
  for (let i = 0; i < 20000; i++) {
    W.update(0.1, { x: 0, z: 150 }, 0, []);
    went = Math.max(went, Math.abs(b.z));
    assert.ok(!wet(b.x, b.z), `in it at ${b.x.toFixed(1)}`);
  }
  assert.ok(went > 20, 'it does go about');
});
test('few packs of wolves dare to come at people, more in winter and after meat', () => {
  const packs = Array.from({ length: 400 }, (_, i) => ({ temper: i / 400 })),
    dare = (s, m) => packs.filter(p => nerve(s, m, p) > 0).length / 400;
  for (let s = 0; s < 4; s++) {
    assert.ok(dare(s, true) > dare(s, false));
    assert.ok(Math.abs(dare(s, false) - DARE[s][0] / 100) < 0.01);
  }
  assert.ok(dare(3, false) > 2 * dare(1, false) && dare(3, true) < 0.4);
});
test('days on end without a fire: seldom attacked, never without a warning, and most deer live', () => {
  const l = [1, 2, 3].map(seed => days(3, { season: 1, walks: true, seed })),
    sum = k => l.reduce((a, r) => a + r[k], 0);
  assert.ok(sum('attacks') <= 2, `${sum('attacks')} in nine days`);
  assert.equal(sum('unwarned'), 0);
  assert.ok(sum('packs') >= 9, 'there are wolves all the same');
  assert.ok(sum('kills') < sum('deer') * 0.05, `${sum('kills')} of ${sum('deer')}`);
});
test('the voices of the year', () => {
  const at = k => voices(k * YEAR);
  assert.equal(at(0.88).insects, 0);
  assert.equal(at(0.88).croak, 0);
  assert.equal(at(0.88).frogs, 0);
  assert.ok(at(0.44).insects > 0.95);
  assert.ok(at(0.06).croak > at(0.44).croak);
  assert.ok(at(0.69).owl > 2 * at(0.31).owl);
  assert.ok(at(0.19).song > 2 * at(0.6).song);
  for (let i = 0; i < 200; i++)
    for (const [k, v] of Object.entries(at(i / 100))) {
      assert.ok(v >= 0 && v <= 1, k);
      assert.ok(Math.abs(v - at(i / 100 + 0.001)[k]) < 0.02, 'no jump');
    }
});
