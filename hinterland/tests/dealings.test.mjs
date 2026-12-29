// The trial of lives/dealings.js: the books still add up, the same beginning gives the same life, and a world that was put away goes on as if it had not been.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run } from '../../lives/tools/dealings.mjs';
import { Slots } from '../../lives/slots.js';
import { Ripples } from '../../lives/ripples.js';
import { Lives } from '../../lives/days.js';
import { Book } from '../../record/book.js';
import { check } from '../../record/form.js';

// A world that was put away and taken out: whoever opens one says which towns there are (lives/law.js).
const again = L => {
  const M = new Lives(new Book(JSON.parse(JSON.stringify(L.b.w))));
  M.law.begin(['Hartholm', 'Meridian']);
  return M;
};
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
    M = again(L),
    E = M.dealings;
  for (let i = 0; i < 40; i++) for (const x of [L, M]) x.step(); // prettier-ignore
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
  for (let seed = 1; seed < 70 && !(searched > 2 && wrong > 0); seed++) {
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
test('open places: what was taken decides how it goes on, the truth may come out, and the books still add up', () => {
  const what = new Set(),
    n = {};
  for (const seed of [1, 14, 19, 20]) {
    const { L } = run(seed, 2, [], false, false, 0, []),
      { b } = L,
      s = L.rest.sums;
    assert.deepEqual(check(b.w), []);
    assert.equal(L.coin(), L.rest.coin);
    assert.equal(L.food(), s.begun + s.grown + s.given - s.eaten);
    for (const e of b.w.events) {
      n[e.kind] = (n[e.kind] ?? 0) + 1;
      if (e.kind === 'theft' && e.day > 0) what.add(e.what);
      if (e.kind === 'affair')
        for (const p of [e.by, ...e.who]) assert(e.day / 96 - b.get(p).born / 96 >= 18);
      if (e.kind === 'tookblame' && b.get(e.why[0]).kind === 'affair') assert((e.day - b.get(e.by).born) / 96 >= 18); // prettier-ignore
      if (e.kind === 'threw') assert.equal(b.get(e.why[0]).kind, 'punished');
      if (e.kind === 'spokeup') assert.notEqual(b.get(e.why[1]).by, e.who[0]); // it was somebody else
    }
  }
  assert(what.size > 8);
  for (const k of ['threw', 'sentaway', 'played', 'affair', 'knewagain']) assert(n[k] > 0, k);
});
test('open places: put away and taken out again, it goes on the same way', () => {
  const { L, D, S } = run(14, 1, [], false, false, 0, []),
    M = again(L),
    E = M.dealings,
    T = new Slots(M, E);
  for (let i = 0; i < 60; i++) for (const [x, d, s] of [[L, D, S], [M, E, T]]) x.step(), s.step(); // prettier-ignore
  assert.equal(JSON.stringify(M.b.w.events), JSON.stringify(L.b.w.events));
});
test('one thing leads to another: what gives way reaches somebody, who believes something about it, and the books still add up', () => {
  const n = {};
  let wrong = 0;
  for (const seed of [7, 13, 14]) {
    const { L } = run(seed, 2, [], false, false, 0, [], {}),
      { b } = L,
      s = L.rest.sums;
    assert.deepEqual(check(b.w), []);
    assert.equal(L.coin(), L.rest.coin);
    assert.equal(L.food(), s.begun + s.grown + s.given - s.eaten);
    for (const e of b.w.events) {
      n[e.kind] = (n[e.kind] ?? 0) + 1;
      if (e.kind === 'reached') assert(['gaveway', 'damaged', 'turnedaside'].includes(b.get(e.why[0]).kind));
      if (e.kind === 'gaveway') assert.equal(e.by, null); // nobody's fault, whatever they think
      if (e.kind === 'thoughtit') wrong += !e.more.right;
    }
  }
  assert(wrong > 10);
  for (const k of ['mendedit', 'turnedaside', 'madeuse', 'becameusual', 'cametoolate']) assert(n[k] > 0, k);
});
test('one thing leads to another: put away and taken out again, it goes on the same way', () => {
  const { L, D, S, R } = run(13, 1, [], false, false, 0, [], {}),
    M = again(L),
    E = M.dealings,
    T = new Slots(M, E),
    Q = new Ripples(M, E, T);
  for (let i = 0; i < 60; i++) for (const l of [[L, S, R], [M, T, Q]]) for (const x of l) x.step(); // prettier-ignore
  assert.equal(JSON.stringify(M.b.w.events), JSON.stringify(L.b.w.events));
});
