// What a shop lives off (base/counter.js): nothing out of nothing, a better name sells more, and who has nothing may owe a little and no more.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { book, fills, gets, share, works, draws, TRADES } = await import('base/counter.js');
const city = (coin, stock) => {
  const c = {
    coin,
    stock,
    purse: { take: n => ((n = Math.min(n, c.coin)), (c.coin -= n), n), put: n => void (c.coin += n) },
  };
  return c;
};
test('coin only goes round, and material becomes goods and nothing more', () => {
  const c = city(500, { food: 500 }),
    l = Array.from({ length: 8 }, (_, i) => ({ b: { ...book(), fame: 0.3 + 0.08 * i }, open: true }));
  let sold = 0,
    lived = 0;
  for (let d = 0; d < 60; d++) {
    for (const { b } of l) works(b, 'baker', { ...c, hands: 1, good: b.fame });
    sold += share(l, 'baker', 600, { ...c, ease: 1 }).sold;
    for (const { b } of l) {
      const n = draws(b);
      lived += n;
      c.coin += n; // it is spent again
    }
  }
  const till = l.reduce((n, { b }) => n + b.till, 0);
  assert.ok(Math.abs(c.coin + till - 500) < 1, `${c.coin} and ${till}`);
  assert.ok(lived > 60, `they live on it: ${lived}`);
  const used = 500 - c.stock.food,
    left = l.reduce((n, { b }) => n + b.mat, 0);
  assert.ok(sold * TRADES.baker.per <= used - left + 0.5, `${sold} loaves of ${used}`);
  assert.ok(l[7].b.sold > l[0].b.sold, 'the better name sells more');
});
test('an empty till can owe for material, but not for ever', () => {
  const c = city(0, { wool: 50 }),
    b = book(),
    got = fills(b, 'weaver', 40, c);
  assert.ok(got > 0 && got < 10, `${got}`);
  assert.equal(fills(b, 'weaver', 40, c) > 0.01, false);
  assert.ok(b.owes > 5 && b.owes < 6.1);
});
test('a smith needs wood for the fire as well as iron, and whoever needs a plough gets it from one who has it', () => {
  const c = city(50, { iron: 20, wood: 0.5 }),
    b = { ...book(), till: 20 };
  assert.equal(fills(b, 'smith', 2, c), 0, 'no fire');
  c.stock.wood = 10;
  const got = fills(b, 'smith', 2, c);
  assert.ok(got > 1.9 && Math.abs(c.stock.wood - (10 - got / 2)) < 0.01);
  const a = { ...book(), shelf: 2 },
    d = { ...book(), shelf: 4 },
    l = [a, d].map(b => ({ b, open: true }));
  assert.equal(gets(l, 3, 18, 0.01), d);
  assert.equal(d.till, 18);
  assert.equal(gets(l, 3, 18, 0.5), null);
});
