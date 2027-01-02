// Who goes on with a shop (base/succession.js), one rule for the cities, the streets and the villages.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { follows, custom, lacks } = await import('base/succession.js');
const { draw } = await import('base/random.js');

const many = (list, o = {}) => {
  const s = { seed: 7, luck: {} },
    n = { none: 0 };
  for (let k = 0; k < 2000; k++) {
    const c = follows(list, { custom: 0.6, r: () => draw(s, 'x'), ...o });
    n[c?.as ?? 'none'] = (n[c?.as ?? 'none'] ?? 0) + 1;
  }
  return n;
};
test('whoever is nearest and can do the work mostly has it, and not always', () => {
  const l = [
      { as: 'child', age: 25, skill: 0.9 },
      { as: 'apprentice', age: 22, skill: 1 },
      { as: 'buyer', age: 40, skill: 1, coin: 50 },
    ],
    n = many(l, { price: 20 });
  assert.ok(n.child > n.apprentice && n.apprentice > n.buyer && n.buyer > 0 && n.none > 0, JSON.stringify(n));
  const hated = many([
    { ...l[0], feels: -0.9 },
    { ...l[1], feels: 0.6 },
  ]);
  assert.ok(hated.apprentice > hated.child, 'whom they could not bear comes after whom they liked');
});
test('nobody has a shop who is a child, cannot do it or cannot pay for it', () => {
  assert.equal(many([{ as: 'child', age: 9, skill: 1 }]).none, 2000);
  assert.equal(many([{ as: 'child', age: 30, skill: 0.1 }]).none, 2000);
  assert.equal(many([{ as: 'buyer', age: 30, skill: 1, coin: 5 }], { price: 20 }).none, 2000);
  assert.equal(many([{ as: 'spouse', age: 50, skill: 0 }]).none, 2000);
  assert.ok(many([{ as: 'spouse', age: 50, skill: 0, hand: true }]).spouse > 500, 'a widow keeps it if somebody in the house can work'); // prettier-ignore
});
test('a shop nobody comes to is let go more often, and what is missing is begun', () => {
  const l = [{ as: 'child', age: 25, skill: 0.9 }];
  assert.ok(many(l, { custom: 0.05 }).none > 2 * many(l, { custom: 0.9 }).none);
  const kinds = { smith: 1, weaver: 3 };
  assert.ok(custom('smith', kinds, { smith: 4 }, 100) < custom('smith', kinds, {}, 100));
  assert.equal(
    lacks(kinds, { weaver: 5 }, 100, () => 0),
    'smith',
  );
});
