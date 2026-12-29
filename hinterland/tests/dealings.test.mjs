// The trial of lives/dealings.js: the books still add up, the same beginning gives the same life, and a world that was put away goes on as if it had not been.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run } from '../../lives/tools/dealings.mjs';
import { Dealings } from '../../lives/dealings.js';
import { Lives } from '../../lives/days.js';
import { Book } from '../../record/book.js';
import { check } from '../../record/form.js';

test('nothing is made or lost by dealing, and the record holds together', () => {
  for (const seed of [2, 7]) {
    const { L } = run(seed, 2),
      s = L.rest.sums;
    assert.deepEqual(check(L.b.w), []);
    assert.equal(L.coin(), L.rest.coin);
    assert.equal(L.food(), s.begun + s.grown + s.given - s.eaten);
    assert(L.b.w.events.some(e => e.kind === 'dealt'));
  }
});
test('put away and taken out again, it goes on the same way', () => {
  const { L, D } = run(3, 1),
    M = new Lives(new Book(JSON.parse(JSON.stringify(L.b.w)))),
    E = new Dealings(M);
  for (let i = 0; i < 40; i++) for (const [x, d] of [[L, D], [M, E]]) x.step(), d.step(); // prettier-ignore
  assert.equal(JSON.stringify(M.b.w.events), JSON.stringify(L.b.w.events));
});
test('somebody who takes the blame is thought to have done it, until it comes out', () => {
  let n = 0;
  for (let seed = 1; seed < 6; seed++) {
    const { L } = run(seed, 2);
    for (const x of L.b.w.events.filter(e => e.kind === 'tookblame')) {
      const d = L.b.get(x.why[0]);
      assert.notEqual(d.by, x.by); // it was somebody else
      n++;
    }
  }
  assert(n > 2);
});
test('somebody missing: the search follows what is believed, and the books still add up', () => {
  let searched = 0,
    wrong = 0;
  for (const seed of [18, 19, 23]) {
    const { L } = run(seed, 2, [], false, false, 1),
      { b } = L;
    assert.deepEqual(check(b.w), []);
    assert.equal(L.coin(), L.rest.coin);
    for (const e of b.w.events.filter(e => e.kind === 'sentmen')) {
      searched++;
      const s = b.get(e.why[0]);
      assert.equal(s.kind, 'suspected');
      assert.equal(e.to, s.to); // they go to whom somebody named, not to where the missing one is
      wrong += !s.more.right;
    }
  }
  assert(searched > 2 && wrong > 0);
});
