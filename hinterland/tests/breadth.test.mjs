// The two readers of long worlds: how far a story reaches (tools/breadth.mjs), and whether everything still belongs to somebody (tools/owned.mjs).
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { stories } = await import('hinterland/tools/breadth.mjs'),
  { owned } = await import('hinterland/tools/owned.mjs'),
  d = (id, kind, o = {}, file = 'a', named = {}) => ({ k: 'd', at: 'land', file, named, e: { id, kind, day: id, ...o } }), // prettier-ignore
  s = (day, o) => ({ k: 's', day, owned: { things: {}, lost: [], twice: [], debts: [], words: [], ...o } });

test('a story is counted by who and what it reaches, not by how many deeds it has', () => {
  const [a, ...more] = stories([
    d(1, 'robbed', {}, 'gangs', { p: 'h1' }),
    d(2, 'asked', { why: [1] }, 'owns', { p: 'h1', q: 'h2' }),
    d(3, 'asked', { why: [1] }, 'owns', { q: 'h2' }),
    d(4, 'paid', { why: [3, 2] }, 'owns', { r: 'h2' }),
    d(5, 'rain'),
  ]);
  assert.equal(more.length, 0, 'rain alone is no story');
  assert.deepEqual([a.deeds.length, a.files, a.houses, a.people, a.days], [4, 2, 2, 3, 3]);
});
test('a debt may end or be passed on, but not vanish; and nothing may lose its owner', () => {
  const o = owned([
    s(1, { things: { 'boat:1': ['p'] }, debts: [[1, 'p', 'q', 20], [2, 'p', 'q', 20], [3, 'p', 'q', 20]] }), // prettier-ignore
    d(9, 'paid back', { why: [1] }),
    s(8, { things: { 'boat:1': ['x', 'p'] }, lost: [['boat:1', 'x']], words: [[3, 'p', 'q', 'coin', 20]] }),
  ]);
  assert.deepEqual(o.gone.map(l => l[1]), [2]); // prettier-ignore
  assert.equal(o.lost.size, 1);
  assert.equal(o.passed, 1);
  assert.equal(o.held, 1);
});
