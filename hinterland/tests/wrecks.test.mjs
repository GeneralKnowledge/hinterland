// What becomes of broken carts and whatever else lies about (base/salvage.js, js/wrecks.js), with nobody watching.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copy } from './hooks.mjs';
const { lasting, turnOf, staying, sortOf, SORT, OLD, plain } = await import('base/salvage.js'),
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
test('what does not stay in one place changes with the days, never piles up, and is the same for whoever asks again', () => {
  for (const where of [{ people: 80, busy: 1 }, { people: 1500, busy: 1 }, { people: 3000, busy: 0 }]) {
    let there = 0;
    for (let a = 0; a < 60; a++)
      for (let day = 130; day < 130 + 6 * YEAR; day += 3.7) {
        const t = turnOf('cart', where, a, 5, day);
        assert.deepEqual(t, turnOf('cart', where, a, 5, day));
        assert.ok(t.until > day, 'the next change is still to come');
        if (t.stays) continue;
        if (t.stage !== null) there++;
      }
    assert.ok(there / 60 / ((6 * YEAR) / 3.7) < 0.55, 'more than half the time nothing lies there');
    assert.ok(there > 0);
  }
}); // prettier-ignore
test('after six years some robbed carts are part of the place, no two together, and of the others hardly any is left', () => {
  for (const seed of [1, 2, 3]) {
    const G = begun(seed);
    G.t.advance(6 * YEAR);
    const robbed = G.t.s.tally.lost;
    const stay = G.w.all.filter(o => o.stays),
      rest = G.w.all.length - stay.length;
    assert.ok(robbed > 40 && rest < 8, `${rest} of ${robbed}`);
    assert.ok(stay.length > 12 && stay.length <= 60, `${stay.length} have become part of the place`);
    for (const o of stay) assert.ok(!stay.some(q => q !== o && Math.hypot(q.x - o.x, q.z - o.z) < 80));
    assert.ok(JSON.stringify(stay).length < 14000, 'and the save stays small');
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
    o = G.w.leave(n.x + 60, n.z);
  delete o.stays;
  G.t.advance(90);
  assert.ok(G.t.ledger.s.made[o.id]);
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
    delete o.stays;
    assert.ok(p.ends >= p.picked + 1);
    for (const d of [p.picked, p.ends]) assert.ok(d % 1 > 0.1 && d % 1 < 0.56, `${d % 1}`);
    G.w.look(o, p.picked - 0.01);
    assert.equal(o.stage, undefined);
    G.w.look(o, p.picked + 0.01);
    assert.equal(o.stage, 1);
    if (p.how === 'taken') assert.equal(G.w.visits(p.ends, 0.1).filter(v => v.o === o && v.last).length, 1);
  }
});
test('a good part of what lies about stays where it is, grows over and is never fetched: most of it where few people pass', () => {
  for (const [people, least] of [[60, 0.3], [1500, 0.6]])
    for (const sort of ['cart', 'useful', 'wood', 'trash']) {
      const where = { people, busy: 0.3 },
        l = Array.from({ length: 500 }, (_, a) => [0, 200, 900].map(day => turnOf(sort, where, a, 9, day))).filter(([t]) => t.stays);
      assert.ok(l.length / 500 > least && staying(sort, where) < 1, `${sort}: ${l.length / 500}`);
      for (const t of l) {
        assert.ok(t.every(q => q.stays && q.ends === undefined));
        assert.equal(t[2].stage, 'old', 'and in the end looks like it');
      }
    }
}); // prettier-ignore
test('a cart that stays is picked over once, grows over, and is still there after ten years', () => {
  const G = begun(4, { people: () => 90 });
  G.t.onOver = null;
  G.t.advance(10);
  const n = set.nodes.find(n => n.kind === 'town'),
    o = G.w.leave(n.x + 60, n.z);
  o.stays = 1;
  G.t.advance(OLD + 20);
  G.w.look(o, G.t.day);
  assert.equal(o.stage, 2);
  G.t.advance(10 * YEAR);
  assert.ok(G.t.ledger.s.made[o.id]);
  assert.equal(o.had, 1);
  assert.ok(!G.w.visits(G.t.day, 5 * YEAR).length, 'and nobody comes again');
});
test('nothing that somebody made for its own sake, or put there to stay, is ever fetched', () => {
  const useless = /^(wheel|wheel2|wheel3|axle|planks|crate|barrel|sack|sacks|rope|bucket|basket|yoke|spade|smashed|staves|heap|faggot|billets|rag|boot|boots|hat|jug|shards|cart|spill)$/;
  for (const k of Object.keys(SORT)) assert.match(k, useless);
  for (const k of ['seat', 'post', 'marker', 'fence', 'stop', 'millstone', 'plough', 'cauldron', 'trough', 'wheel old']) assert.equal(sortOf(k), undefined, plain(k));
}); // prettier-ignore
test('who comes for a cart is settled when it is left, not when somebody first looks at it', () => {
  const G = begun(4),
    n = G.t.set.nodes.find(n => n.kind === 'farm'),
    o = G.w.leave(n.x + 5, n.z);
  assert.equal(o.to, n.id);
  G.t.s.nodes[n.id].folk = 0; // the farm empties before anybody has seen it
  assert.equal(G.w.plan(o).to, n.id);
});
