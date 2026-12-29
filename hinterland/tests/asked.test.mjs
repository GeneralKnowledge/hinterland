// Which places the automatic test goes to when somebody asks for them from outside: base/asked.js.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { sound, found, fetched, long, MOST } = await import('base/asked.js');

test('stops are found by name or by where they are, and whatever nobody knows is said', () => {
  const all = [{ name: 'A marsh', seconds: 6 }, { name: 'A marsh at night' }],
    q = sound({ id: 'x', say: 'why', stops: ['A marsh', { name: 'Behind the inn', at: { x: 5, z: 6 }, seconds: 400, go: 'fly', closely: 1 }, 'Atlantis'] }), // prettier-ignore
    [l, lost] = found(q, all, at => ({ set: () => at }));
  assert.deepEqual(l.map(s => s.name), ['A marsh', 'Behind the inn']); // prettier-ignore
  assert.equal(l[1].set().x, 5);
  assert.deepEqual([l[1].seconds, l[1].go, l[1].closely], [60, undefined, true]);
  assert.deepEqual(lost, ['Atlantis']);
  assert.equal(found(sound({ stops: ['A marsh at'] }), all)[0][0].name, 'A marsh at night');
  assert.ok(long(l) > 60);
});
test('nonsense is not a list, and a page without an answer is not waited for', async () => {
  for (const q of [null, 7, {}, { stops: 'all' }, { stops: [] }, { stops: [{ name: 'x', at: { x: 'a' } }, 5, null] }]) assert.equal(sound(q), null); // prettier-ignore
  assert.equal(sound({ stops: Array(99).fill('x') }).stops.length, MOST);
  assert.equal(await fetched(new Promise(() => {}), 20), null);
  assert.equal(await fetched(Promise.resolve(null)), null);
  const D = { doc: n => ({ get: async () => ({ data: () => ({ id: n, stops: ['a'] }) }) }) };
  assert.equal((await fetched(D)).id, 'tests/next');
});
