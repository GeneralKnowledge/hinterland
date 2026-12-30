// What a trap catches (base/traps.js), without a picture.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copy } from './hooks.mjs';
const { TRAPS, MOST, settle, reset, breed, count } = await import('base/traps.js'),
  { Mason } = await import('base/blocks.js'),
  { WORKS } = await import('base/works.js'),
  { CARVED, carving, creel } = await import('base/whittle.js');
const full = { rabbits: 1, fish: { roach: 1, perch: 1, trout: 1, pike: 1 } },
  many = (kind, days, game = full, n = 1500) =>
    Array.from({ length: n }, (_, i) =>
      settle({ kind, x: i * 7.3, z: i * 3.1, from: 4.2 }, 4.2 + days, game),
    ),
  share = (l, f) => l.filter(f).length / l.length;

test('it is the same whether anybody looks in between or not', () => {
  for (const kind in TRAPS)
    for (let i = 0; i < 60; i++) {
      const a = { kind, x: i * 5.1, z: 9 - i * 2.7, from: 1.3 },
        b = copy(a);
      settle(a, 9.4, full);
      for (let d = 1.3; d <= 9.4; d += 0.1) settle(b, d, full);
      settle(b, 9.4, full);
      assert.deepEqual(a, b);
    }
});
test('nothing is in it at once, and in the morning often something is, but not always', () => {
  for (const kind in TRAPS) {
    assert.equal(
      share(many(kind, 0.1), t => count(t.got) > 0),
      0,
    );
    const v = share(many(kind, 1), t => count(t.got) > 0);
    assert.ok(v > 0.3 && v < 0.98, `${kind}: ${v}`);
  }
});
test('where nothing lives nothing is caught, and where little does, less', () => {
  for (const kind in TRAPS)
    assert.equal(
      share(many(kind, 6, { rabbits: 0, fish: {} }), t => count(t.got) > 0),
      0,
    );
  const few = many('snare', 1, { rabbits: 0.3 }),
    lots = many('snare', 1);
  assert.ok(share(few, t => t.got.rabbit) < 0.6 * share(lots, t => t.got.rabbit));
});
test('whoever comes back too late finds nothing', () => {
  const l = many('snare', 12);
  assert.ok(share(l, t => ['robbed', 'spoilt', 'sprung'].includes(t.stage)) > 0.9);
});
test('no fox gets into a box, and no trap holds more than fits', () => {
  assert.equal(
    share(many('box', 4), t => t.stage === 'robbed'),
    0,
  );
  for (const kind in TRAPS) for (const t of many(kind, 5)) assert.ok(count(t.got) <= TRAPS[kind].holds);
});
test('each animal is taken once', () => {
  let n = 0;
  const t = settle({ kind: 'weir', x: 3, z: 4, from: 1 }, 5, { ...full, take: () => n++ });
  assert.ok(n >= count(t.got) && n > 0);
  settle(t, 5, { ...full, take: () => assert.fail('a second time') });
});
test('emptied and set again, it begins anew', () => {
  const t = many('snare', 1).find(t => t.stage === 'caught');
  reset(t, 5.2);
  assert.equal(settle(t, 5.3, full).stage, 'set');
  assert.equal(count(t.got), 0);
});
test('rabbits come back in a few months, and never more than there is room for', () => {
  assert.equal(breed(MOST, 100), MOST);
  assert.ok(breed(4, 10) > 4 && breed(4, 10) < 8);
  assert.ok(breed(0, 160) > MOST * 0.9 && breed(0, 160) <= MOST);
});
test('all of it can be drawn, at every stage', () => {
  const sound = b => {
    assert.ok(b.p.length > 0);
    assert.ok(b.p.every(Number.isFinite));
  };
  for (const kind in TRAPS)
    for (const stage of ['set', 'caught', 'sprung', 'robbed', 'spoilt'])
      for (const k of kind === 'weir' ? [0, 0.4, 1] : [1]) {
        const b = new Mason(0.3),
          got = stage === 'caught' ? { roach: 4 } : {};
        WORKS[kind].draw(b, k, { x: 13.4, z: 5, stage, got, long: 4.4 }, () => -0.6);
        sound(b);
      }
  for (const k in CARVED)
    for (const u of [0, 0.3, 0.6, 1]) {
      const b = new Mason(0.3);
      carving(b, k, u);
      sound(b);
    }
  const b = new Mason(0.3);
  creel(b, 0.4);
  sound(b);
});

test('a weir opens to where the water comes from', async () => {
  const { downstream, middle } = await import('hinterland/js/downstream.js'),
    { brook } = await import('weald/js/shire.js'),
    even = (x, z, a, r) => (q => q.even ?? q.level)(brook(x + Math.sin(a) * r, z + Math.cos(a) * r));
  let n = 0,
    across = 0; // in a sharp bend, or where two brooks meet
  for (let i = 0; i < 20000 && n < 200; i++) {
    const b = middle(-3000 + ((i * 97.3) % 5000), 2700 + ((i * 61.7) % 5000));
    if (!(b.d < 0.5) || b.w < 0.8) continue;
    const a = downstream(b.x, b.z);
    assert.ok(even(b.x, b.z, a, 4) <= even(b.x, b.z, a, -4), `uphill at ${b.x}, ${b.z}`);
    across += brook(b.x + Math.sin(a) * 4, b.z + Math.cos(a) * 4).d >= 1.5;
    n++;
  }
  assert.equal(n, 200);
  assert.ok(across <= 6, `${across} of 200 lie across the brook`);
});
