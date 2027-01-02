// What counts as a wrong that somebody alive could put right (tools/wrongs.mjs): the measure for the long runs.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { inVillage, inCity, sums } = await import('../tools/wrongs.mjs');

test('punished for what another did, and somebody knows better', () => {
  const events = [
      { id: 'e1', day: 1, kind: 'theft', by: 'p1', to: 'p9' },
      { id: 'e2', day: 2, kind: 'accused', by: 'p9', to: 'p2', why: ['e1'] },
      { id: 'e3', day: 2, kind: 'punished', by: 'p8', to: 'p2', why: ['e2'] },
      { id: 'e4', day: 3, kind: 'accused', by: 'p9', to: 'p1', why: ['e1'] },
      { id: 'e5', day: 3, kind: 'punished', by: 'p8', to: 'p1', why: ['e4'] }, // that was right
    ],
    knows = [
      { who: 'p1', of: 'e1', sure: 1 },
      { who: 'p3', of: 'e1', sure: 0.9 },
      { who: 'p9', of: 'e1', sure: 0.9, as: { by: 'p2' } },
      { who: 'p4', of: 'e1', sure: 0.3 },
    ],
    gone = new Set(),
    V = { b: { w: { events, knows }, is: p => !gone.has(p), get: () => ({}) }, L: { believed: k => ({ ...events.find(e => e.id === k.of), ...k.as }), age: () => 30, home: () => 'h1' } }, // prettier-ignore
    look = () => inVillage(V);
  const [o, ...more] = look();
  assert.equal(more.length, 0);
  assert.deepEqual([o.by, o.to, o.knows, o.self, o.able, o.guilty, o.end], ['p1', 'p2', 1, true, 1, 1, 'open']);
  assert.equal(sums([look()])['  not put right, though somebody alive knows better'], 1);
  gone.add('p3');
  assert.equal(sums([look()])['  nobody knows but whoever did it'], 1);
  events.push({ id: 'e6', day: 9, kind: 'clearedname', by: 'p3', to: 'p2', why: ['e3', 'e1'] });
  assert.equal(look()[0].end, 'righted');
});

test('in a city too, where the book of cases is soon full', () => {
  const s = { open: [], last: [{ id: 4, kind: 'theft', by: 'a', to: 'c', thinks: 'b', knows: { a: 1, d: 0.9, e: 0.2 }, end: 'wronged', done: 5 }] },
    C = { city: 'meridian', s, is: () => true, record: () => [{ e: 4 }] },
    seen = new Map();
  assert.deepEqual(inCity(C, seen).map(o => [o.knows, o.guilty, o.end]), [[1, 1, 'open']]);
  s.last = [];
  assert.equal(inCity(C, seen).length, 1, 'not forgotten with the book');
  s.open = [{ id: 4, by: 'a', thinks: 'a' }];
  assert.equal(inCity(C, seen)[0].end, 'righted');
});
