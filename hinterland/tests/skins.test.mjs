// Hides and feathers (js/skins.js), without a picture.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
await import('hinterland/js/map.js');
const { Skins } = await import('hinterland/js/skins.js');
const game = day => {
  const g = {
    st: { x: 0, z: 0, T: 0, bag: {} },
    day,
    date: () => g.day,
    said: [],
    hint: s => g.said.push(s),
    one: { play() {} },
  };
  g.skins = new Skins(g);
  return g;
};
const WINTER = 84,
  SUMMER = 36;

test('fur is worth more in winter, leather nearly the same', () => {
  const s = game(WINTER).skins;
  assert.ok(s.season('fox', WINTER) > 1.3 * s.season('fox', SUMMER));
  assert.ok(s.season('gazelle', WINTER) === s.season('gazelle', SUMMER));
});
test('one brings a hide home, and sells it once', () => {
  const g = game(SUMMER),
    s = g.skins;
  assert.ok(s.has({ kind: 'deer' }) && !s.has({ kind: 'duck' }));
  assert.match(s.take({ kind: 'deer', meat: 5 }), /deer hide/);
  assert.equal(s.take({ kind: 'duck', meat: 1 }), null);
  s.plumes.heron = 2;
  assert.deepEqual(s.loads(), ['a deer hide', '2 heron feathers']);
  const l = s.sales();
  assert.equal(l.length, 2);
  for (const [what, coin, f] of l) (assert.ok(what && coin >= 1), f());
  assert.deepEqual([s.sales(), s.loads()], [[], []]);
});
test('raw hides turn after some days, dried ones keep and are worth more', () => {
  const g = game(SUMMER),
    s = g.skins;
  s.take({ kind: 'wolf', meat: 3 });
  const raw = s.sales()[0][1];
  s.dry();
  assert.ok(s.sales()[0][1] > raw && s.raw === 0);
  s.take({ kind: 'deer', meat: 5 });
  g.day += 8;
  s.update(1);
  assert.deepEqual(
    s.l.map(o => o.kind),
    ['wolf'],
  );
  assert.match(g.said.at(-1), /smell/);
});
test('nobody carries a whole herd', () => {
  const s = game(SUMMER).skins;
  for (let i = 0; i < 20; i++) s.take({ kind: 'rabbit', meat: 1 });
  assert.equal(s.l.length, 12);
  assert.ok(!s.has({ kind: 'deer' }));
});
test('a feather lies where a heron has stood, now and then, and only after it has gone', () => {
  let n = 0;
  for (let i = 0; i < 60; i++) {
    const g = game(SUMMER),
      s = g.skins,
      // somewhere dry
      b = { x: 300 + 37 * i, z: 900, y: -99, fold: 1 };
    Object.assign(g.st, { x: b.x, z: b.z });
    g.herons = { list: [{ at: {}, birds: [b] }] };
    g.woods = { homes: {}, stage: { put: (object, at) => ({ object, at }), take() {} } };
    s.update(1);
    assert.equal(s.lie.length, 0);
    b.fold = 0;
    s.update(1);
    if (s.lie.length) {
      n++;
      s.hands(g.st)[0].act();
      assert.equal(s.plumes.heron, 1);
      assert.equal(s.lie.length, 0);
    }
  }
  assert.ok(n > 5 && n < 40, String(n));
});
