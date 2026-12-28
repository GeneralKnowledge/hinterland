// Deer last with nobody playing: base/stock.js over the herds of the forest in hinterland/js/deer.js.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { Stock, missing, lose } = await import('base/stock.js'),
  { squares } = await import('hinterland/js/deer.js');

test('a hundred years of wolves, winters and hunters do not empty the forest of deer', () => {
  const { list } = squares(-12, 0, 12, 24);
  assert.ok(list.length > 40 && list.some(q => q.hunters));
  for (let seed = 1; seed < 4; seed++) {
    let n = seed * 7919;
    const s = new Stock(list),
      first = s.all;
    for (let y = 0; y < 100; y++) {
      s.year(() => (n = (n * 16807) % 2147483647) / 2147483647);
      assert.ok(s.all > first * 0.35, `year ${y}: ${s.all} of ${first}`);
    }
    const lived = s.list.filter(q => q.hunters);
    assert.ok(lived.reduce((a, q) => a + q.n / q.room, 0) / lived.length > 0.35);
  }
});
test('what the traveller killed is missing, and others take its place in time', () => {
  const book = {};
  lose(book, '1,2', 10, 100);
  lose(book, '1,2', 11, 100);
  assert.equal(missing(book, '1,2', 12, 100), 2);
  assert.equal(missing(book, '1,2', 200, 100), 0);
  assert.equal(missing(book, '3,2', 12, 100), 0);
});
