// The books say only what is in the record, and listening changes nothing. node --test legends/tests/*.test.mjs (about 20 seconds: a small world lives six years)
import test from 'node:test';
import assert from 'node:assert/strict';
import { live } from '../live.js';
import { Library } from '../books.js';
import { check } from '../../record/form.js';

const { L } = live(4, 6),
  w = JSON.parse(JSON.stringify(L.b.w)),
  lib = new Library(w),
  { S } = lib,
  books = lib.shelf.map(b => lib.open(b.id));

test('the record has no fault with the names in it', () => assert.deepEqual(check(w), []));

test('every nickname has a giver, a deed that happened before it, and people who say it', () => {
  const { names } = w.rest.legends;
  assert.ok(names.length > 5);
  for (const n of names) {
    assert.ok(n.why.length, n.text);
    for (const e of n.why) assert.ok(S.get(e).day <= n.day, n.text);
    if (!n.house) assert.ok(S.get(n.by) && n.by !== n.who, n.text);
  }
});

test('every book can be read to the end, with no hole in any sentence', () => {
  assert.ok(books.length > 5);
  let texts = 0;
  const walk = x => {
    if (typeof x === 'string') {
      assert.doesNotMatch(x, /undefined|null|NaN|\[object|  /);
      texts++;
    } else if (Array.isArray(x)) x.forEach(walk);
    else if (x && typeof x === 'object') {
      if (x.id?.[0] === 'p') assert.ok(S.get(x.id));
      Object.entries(x).forEach(([k, v]) => k !== 'id' && walk(v));
    }
  };
  for (const b of books) for (const c of b.chapters) assert.ok(c.title && c.blocks.length), walk(c.blocks);
  for (const p of S.met) walk(lib.person(p));
  assert.ok(texts > 500);
});

test('what is told of old times was handed on by people who were alive together', () => {
  let n = 0;
  for (const p of w.people.filter(p => p.dead !== null && p.line).slice(0, 400)) {
    const l = [...S.met].filter(q => S.line(q) === p.line),
      c = lib.chain(p.id, l);
    if (!c) continue;
    n++;
    for (let i = 1; i < c.length; i++) assert.ok(S.get(c[i - 1]).dead === null || S.get(c[i]).born < S.get(c[i - 1]).dead);
    assert.equal(S.get(c.at(-1)).dead, null);
  }
  assert.ok(n > 5);
});

test('where the family tells it otherwise, one can ask how it was', () => {
  const l = books.flatMap(b => b.chapters.flatMap(c => c.blocks.flatMap(x => x.items ?? [x]))).filter(x => x.truth);
  assert.ok(l.length);
  for (const x of l) assert.notDeepEqual(x.truth, x.say);
});

test('reading changes nothing', () => assert.deepEqual(w, JSON.parse(JSON.stringify(L.b.w))));
