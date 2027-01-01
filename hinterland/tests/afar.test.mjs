// Somebody from a far land and their family (lives/afar.js), as the game shows them: what stands in their house, what they have on, what they say and what is told on the road.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { WAYS } = await import('base/faraway.js'),
  { HABITS, PIECES, HANGS, habitsOf } = await import('base/habits.js'),
  { outfit, KIT } = await import('base/clothes.js'),
  { hash } = await import('base/random.js'),
  { ofVillage, TALES } = await import('hinterland/js/wordof.js');

test('whatever a way puts into a home can be drawn there', () => {
  for (const [id, w] of Object.entries(WAYS)) {
    assert.ok(w.we && w.left && w.seen, id);
    for (const r of w.room) assert.ok(HABITS[r], `${id}: ${r}`);
  }
  const named = new Set(
    Object.values(WAYS)
      .flatMap(w => w.room)
      .concat('heirloom'),
  );
  for (const r of named) {
    for (const k of HABITS[r].stand ?? []) assert.ok(PIECES[k], `${r}: ${k}`);
    for (const k of HABITS[r].hang ?? []) assert.ok(HANGS[k], `${r}: ${k}`);
  }
});
test('nobody has any of it by chance, and whoever does has the rest as well', () => {
  const room = ['staffs', 'deadshelf'],
    who = i => ({ seed: i / 41, means: 0.4, heads: 3, kids: 1, trade: 'farmer' }),
    far = new Set(Object.values(WAYS).flatMap(w => w.room));
  for (let i = 0; i < 40; i++) {
    const q = n => hash(i, n, 7),
      plain = habitsOf(who(i), q),
      theirs = habitsOf({ ...who(i), brought: room }, q);
    assert.ok(!plain.some(h => far.has(h)), plain.join());
    for (const r of room) assert.ok(theirs.includes(r));
  }
});
test('it shows in what they have on, and in nothing anybody else has on', () => {
  for (let id = 1; id < 40; id++) {
    const o = { trade: 'farmer', rank: 0.4, sex: id % 2 },
      plain = outfit(id, o);
    assert.deepEqual(outfit(id, { ...o, brought: undefined }).fit, plain.fit);
    assert.equal(outfit(id, { ...o, brought: 'wrapped' }).shut, 3);
    assert.ok(outfit(id, { ...o, brought: 'wound' }).kit & KIT.kerchief);
    assert.equal(outfit(id, { ...o, brought: 'border' }).hem, 3);
    assert.equal(outfit(id, { ...o, brought: 'oneblue', armed: true }).main, outfit(id, { ...o, armed: true }).main); // prettier-ignore
  }
});
test('the road hears of somebody who came, of a school, and of whoever was not welcome', () => {
  const notes = [],
    trade = { node: { a: {} }, note: (kind, at, o) => (notes.push(o), o) },
    say = e => ofVillage(trade, 'a', { id: 'e1', by: 'p1', to: 'p2', ...e }, () => 'Kenji', p => p); // prettier-ignore
  say({ kind: 'camefar', what: 'sword', more: { said: 'the islands' } });
  say({ kind: 'openedschool', what: 'staff' });
  say({ kind: 'wentoff', what: 'nowelcome' });
  assert.equal(say({ kind: 'wentoff', what: 'a trade' }), null);
  assert.equal(notes.length, 3);
  for (const n of notes) {
    assert.ok(!('kind' in n));
    assert.ok(!/undefined|null/.test(TALES[n.did](n, 'Birchholt')));
  }
});
