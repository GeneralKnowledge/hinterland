// What goes on from dealings.js once lives/more.js has been read: it lives inside a day of Lives, only where it was begun, and a village put away and
// taken out again goes on the same way.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { check } from '../../record/form.js';
import { Book } from '../../record/book.js';
import { Lives } from '../../lives/days.js';
import { live } from '../../lives/tools/faiths.mjs';
import { begin, OFTEN } from '../../lives/more.js';
import { WORDS } from '../../lives/words.js';

const village = (seed, on = true) => {
  const L = live(seed, 0, true, null, true, true);
  L.dealings.begin({ off: [] });
  if (on) begin(L);
  return L;
};
test('more: nothing of it happens where it was not begun', () => {
  const L = village(3, false);
  for (let i = 0; i < 96; i++) L.step();
  assert.equal(L.rest.slots, undefined);
  for (const e of L.b.w.events) assert(!['gaveway', 'thoughtit', 'played', 'gone'].includes(e.kind), e.kind);
});
test('more: a year and a half of it in a day of theirs, the books add up, and everything it tells of has words', () => {
  const n = {};
  for (const seed of [3, 8]) {
    const L = village(seed),
      s = L.rest.sums;
    assert.equal(L.rest.slots.often, OFTEN);
    for (let i = 0; i < 144; i++) L.step();
    assert.deepEqual(check(L.b.w), []);
    assert.equal(L.coin(), L.rest.coin);
    assert.equal(L.food(), s.begun + s.grown + s.given - s.eaten);
    for (const e of L.b.w.events) if (e.day > 0) n[e.kind] = (n[e.kind] ?? 0) + 1;
  }
  for (const k of ['gaveway', 'reached', 'thoughtit', 'played']) assert(n[k] > 0, k);
  for (const k of ['outofpocket', 'knewagain', 'soldon', 'gavestolen', 'putback', 'played', 'cheated', 'affair', 'threw', 'calledso', 'confessed', 'spokeup', 'sentaway', 'gaveway', 'damaged', 'wentmissing', 'reached', 'thoughtit', 'mendedit', 'madeuse', 'madedo', 'becameusual', 'nobodyknows', 'turnedup', 'gone', 'sneaked', 'sentmen', 'searched', 'foundher', 'scar']) assert(WORDS[k], k); // prettier-ignore
});
test('more: a small matter is seldom taken to the leader', () => {
  const L = village(3);
  assert.equal(L.grave({ kind: 'theft', more: {} }), 0.6);
  assert(L.grave({ kind: 'theft', more: { worth: 1 } }) < 0.3);
  assert.equal(L.grave({ kind: 'theft', more: { worth: 40 } }), 1);
  assert(L.grave({ kind: 'struck', more: { grave: 0.2 } }) < 0.3);
});
test('more: put away and taken out again, it goes on the same way', () => {
  const L = village(5);
  for (let i = 0; i < 40; i++) L.step();
  const M = new Lives(new Book(JSON.parse(JSON.stringify(L.b.w))));
  for (let i = 0; i < 40; i++) (L.step(), M.step());
  assert.equal(JSON.stringify(M.b.w.events), JSON.stringify(L.b.w.events));
});
