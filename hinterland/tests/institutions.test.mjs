// What outlives the people it began with (tools/institutions.mjs), counted on a small made-up world of two years.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { lasting, Institutions } = await import('../tools/institutions.mjs');

test('a shop that goes on in other hands, a trade that is lost, a custom without its first people', () => {
  const g = shops => ({ k: 'g', cities: { m: { shops, doors: {} } }, village: {} }),
    i = o => ({ k: 'i', families: { village: [4, 4, 0] }, offices: { throne: { ruler: 'h1', judge: 'h2' } }, customs: [], known: [], told: [], ...o }),
    M = lasting([
      i({}),
      g({ 1: ['baker', 7, 0], 2: ['smith', 8, 0], 3: ['baker', 9, 0] }),
      i({ families: { village: [4, 2, 1] }, offices: { throne: { ruler: 'h1', judge: 'h1' } }, customs: [['1', 5, 0], ['2', 1, 1]], known: [[0, 2, 2, 0], [6, 4, 1, 1]], told: [[0, 3, 3, 1], [1, 1, 1, 1]] }), // prettier-ignore
      g({ 1: ['baker', 17, 0], 2: [null, 8, 0], 3: ['baker', 9, 0] }),
      { k: 's', again: { a: [300, 420], b: [310, null] } },
    ]);
  assert.deepEqual(M['families of the beginning in the villages with anybody left, %'], [50]);
  assert.equal(M['shops whose keeper was gone within a year'], 2);
  assert.equal(M['  the same trade goes on there in other hands, %'], 50);
  assert.deepEqual(M['first shops: the same trade there, %'], [67]);
  assert.deepEqual(M['trades of the beginning still followed where they were, %'], [50]);
  assert.equal(M['places given up that were lived in again, %'], 50);
  assert.equal(M['  by people of whom none was there when it began'], 1);
  assert.deepEqual(M['offices held by the family that had them at the beginning, %'], [50]);
  assert.deepEqual(M['offices held by a family that had any at the beginning, %'], [100]);
  assert.equal(M['villages: weighty things of 5 to 10 years ago that somebody alive knows of, %'], 25);
  assert.equal(M['towns: tales told otherwise than it was, %'], 50);
});

test('three generations of one family are followed, and newcomers are nobody of the beginning', () => {
  const people = [['a', []], ['b', ['a']]].map(([id, of]) => ({ id, of })),
    g = {
      cities: [],
      village: { b: { w: { people }, is: () => true }, L: { home: p => 'h' + p, kin: { parents: p => people.find(q => q.id === p).of } } },
    },
    I = new Institutions(g);
  I.look();
  people.push({ id: 'c', of: ['b'] }, { id: 'new', of: [] });
  I.look();
  assert.deepEqual(I.kin.village, { a: ['ha', 0], b: ['ha', 1], c: ['ha', 2], new: [null, 0] });
});
