// What becomes of broken carts and whatever else lies about (base/salvage.js, js/wrecks.js), with nobody watching.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copy } from './hooks.mjs';
const { lasting, turnOf } = await import('base/salvage.js'),
  { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { YEAR } = await import('base/world.js'),
  { net } = await import('hinterland/js/roads.js'),
  { Wrecks } = await import('hinterland/js/wrecks.js');

const set = net(),
  begun = (seed, ways, state, book) => {
    const t = new Trade(set, new Ledger(book), seed, state),
      w = new Wrecks(t.ledger, t, ways);
    t.onOver = (f, won, lost) => lost.kind === 'cart' && w.leave(f.x, f.z);
    return { t, w };
  },
  all = ({ t }) => JSON.stringify([t.s, t.ledger.s]),
  middle = l => l.sort((a, b) => a - b)[l.length >> 1],
  days = where =>
    middle(Array.from({ length: 400 }, (_, i) => lasting('cart', where, (i + 0.5) / 400, 0.5).days));

test('near houses a cart is gone in days, along a road in a week or two, in the deep wood in seasons', () => {
  const [house, road, wood] = [{ people: 80, busy: 0.6 }, { people: 1500, busy: 1 }, { people: 3000, busy: 0 }].map(days);
  assert.ok(house < 6, `${house}`);
  assert.ok(road > house && road < 20, `${road}`);
  assert.ok(wood > YEAR, `${wood}`);
}); // prettier-ignore
test('what lies in one place changes with the days, never piles up, and is the same for whoever asks again', () => {
  for (const where of [{ people: 80, busy: 1 }, { people: 1500, busy: 1 }, { people: 3000, busy: 0 }]) {
    let there = 0;
    for (let a = 0; a < 60; a++)
      for (let day = 130; day < 130 + 6 * YEAR; day += 3.7) {
        const t = turnOf('cart', where, a, 5, day);
        assert.deepEqual(t, turnOf('cart', where, a, 5, day));
        assert.ok(t.until > day, 'the next change is still to come');
        if (t.stage !== null) there++;
      }
    assert.ok(there / 60 / ((6 * YEAR) / 3.7) < 0.55, 'more than half the time nothing lies there');
    assert.ok(there > 0);
  }
}); // prettier-ignore
test('after six years only a few robbed carts still lie there, and the wood went somewhere', () => {
  for (const seed of [1, 2, 3]) {
    const G = begun(seed);
    G.t.advance(6 * YEAR);
    const robbed = G.t.s.tally.lost;
    assert.ok(robbed > 40 && G.w.all.length < 8, `${G.w.all.length} of ${robbed}`);
    assert.ok(Object.values(G.t.ledger.s.reused).flat().length > 5);
    assert.ok(JSON.stringify(G.t.ledger.s.reused).length < 1500);
  }
});
test('a day at a time or all at once, saved or not, the same carts lie in the same places', () => {
  const a = begun(2),
    b = begun(2);
  a.t.advance(200);
  for (let d = 0; d <= 200; d += 0.61) b.t.advance(d);
  b.t.advance(200);
  assert.equal(all(a), all(b));
  const c = begun(0, undefined, copy(a.t.s), copy(a.t.ledger.s));
  a.t.advance(260);
  c.t.advance(260);
  assert.equal(all(a), all(c));
});
test('what a story still needs stays where it is, however long that takes', () => {
  let wanted = true;
  const G = begun(4, { needed: () => wanted, people: () => 20, busy: () => 1 });
  G.t.onOver = null;
  G.t.advance(10);
  const n = set.nodes.find(n => n.kind === 'town'),
    o = G.w.leave(n.x + 60, n.z, { load: { food: 6 } });
  G.t.advance(90);
  assert.ok(G.t.ledger.s.made[o.id] && o.load.food === 6);
  wanted = false;
  G.t.advance(92);
  assert.ok(G.t.ledger.s.made[o.id], 'and not from one moment to the next');
  G.t.advance(140);
  assert.ok(!G.t.ledger.s.made[o.id]);
});
test('somebody comes by daylight, twice: for the best of it, and for the rest', () => {
  const G = begun(4);
  G.t.onOver = null;
  G.t.advance(10);
  for (const n of set.nodes.filter(n => n.kind === 'town')) {
    const o = G.w.leave(n.x + 90, n.z + 40),
      p = G.w.plan(o);
    assert.ok(p.ends >= p.picked + 1);
    for (const d of [p.picked, p.ends]) assert.ok(d % 1 > 0.1 && d % 1 < 0.56, `${d % 1}`);
    G.w.look(o, p.picked - 0.01);
    assert.equal(o.stage, undefined);
    G.w.look(o, p.picked + 0.01);
    assert.equal(o.stage, 1);
    if (p.how === 'taken') assert.equal(G.w.visits(p.ends, 0.1).filter(v => v.o === o && v.last).length, 1);
  }
});
