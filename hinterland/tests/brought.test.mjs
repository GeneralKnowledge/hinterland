// Those who walk with whoever is playing (base/brought.js), and everybody who belongs to somebody (base/belongs.js): where they come from, where they end up, and who is never sold.
import test from 'node:test';
import assert from 'node:assert/strict';
import { world } from './somebody.mjs';
const { GROWN } = await import('base/brought.js'),
  { SEAT } = await import('base/serfs.js'),
  { told } = await import('hinterland/js/told.js'),
  { roles } = await import('base/roles.js'),
  { Street } = await import('hinterland/js/street/rules.js'),
  { YEAR } = await import('base/world.js'),
  { abs } = Math;

function old(seed, days = 12) {
  const t = world(seed, days),
    W = t.sworn,
    was = W.r;
  t.s.sworn = { list: [], letters: [] };
  let k = 0;
  W.r = () => (k++ ? 0.9 : 0);
  W.dawn();
  W.r = was;
  return [t, W.list[0]];
}
const last = (t, kind) => t.ledger.deeds({ kind: [kind] }, 1)[0],
  says = (t, kind) => {
    const e = last(t, kind),
      text = e && told(e, id => t.node[id]?.name ?? id);
    assert.ok(text && !/undefined|NaN|null/.test(text), `${kind}: ${text}`);
    assert.ok(Object.keys(roles(e)).length, kind);
    return text;
  },
  grown = (t, o) => o.seat.serfs.filter(m => (t.day - m.born) / YEAR > GROWN + 1);

test('whoever comes along is nowhere else, goes home by themselves if it takes too long, and is then looked for', () => {
  const [t, o] = old(5),
    [m] = o.seat.serfs,
    c = t.purses.all,
    L = t.belongs.of(m.i);
  assert.equal(L.kind, 'order');
  assert.ok(['breadfolk', 'the bound'].includes(L.word));
  const q = t.belongs.leads(m.i, 'ran');
  assert.ok(!o.seat.serfs.includes(m) && t.brought.list.includes(q));
  assert.equal(t.belongs.of(m.i), null);
  says(t, 'ran from the order');
  t.brought.dawn(q.day + 40);
  assert.equal(t.brought.list.length, 0);
  assert.equal(o.runs.length, 1);
  assert.ok(abs(t.purses.all - c) < 1e-6);
});
test('three at the most, and paid for only once', () => {
  const [t, o] = old(4),
    h = t.sworn.serfs.house(o),
    c = h.coin;
  for (const m of o.seat.serfs.slice(0, 5)) t.belongs.leads(m.i, 'bought');
  assert.equal(t.brought.list.length, 3);
  assert.equal(h.coin, c + 3 * SEAT.price);
  assert.match(says(t, 'was bought free'), /walked out of the gate/);
});
test('an order has somebody for coin, most for whom it is looking for; they know who it was', () => {
  const [t, o] = old(4),
    h = t.sworn.serfs.house(o),
    m = grown(t, o)[0],
    q = t.belongs.leads(m.i, 'bought');
  h.coin = 100;
  o.seat.want = { what: 'land', day: t.day };
  q.does = 'land';
  const L = t.belongs.lords().find(l => l.kind === 'order'),
    n = t.belongs.pays(q, L);
  assert.equal(n, SEAT.pays[1]);
  assert.equal(t.belongs.sells(q, L), n);
  assert.equal(h.coin, 100 - n);
  assert.equal(o.seat.want, null);
  assert.ok(o.seat.serfs.some(s => s.i === m.i && s.does === 'land' && s.why === 'sold'));
  assert.ok(t.lives.own(m.i).some(e => e.thing === 'you' && e.wrong > 0.5));
  assert.match(says(t, 'was sold to them'), /Nobody had told/);
});
test('nobody who is not grown is sold, or left behind, whoever asks', () => {
  const [t, o] = old(4),
    [m] = o.seat.serfs;
  t.sworn.serfs.house(o).coin = 100;
  m.born = t.day - 15 * YEAR;
  const q = t.belongs.leads(m.i, 'bought'),
    L = t.belongs.lords()[0];
  assert.equal(t.belongs.pays(q, L), 0);
  assert.equal(t.belongs.sells(q, L), null);
  assert.equal(t.brought.sells(q, o, 5), null);
  const city = t.set.nodes.find(n => n.kind === 'city').id;
  for (const how of ['street', 'sold']) assert.equal(t.brought.settles(q, city, how), null);
  assert.ok(t.brought.list.includes(q));
  assert.ok(t.brought.settles(q, city, 'place'));
  says(t, 'found them a place');
});
test('whoever ran and is given back has been fetched back, and that is how they see it', () => {
  const [t, o] = old(4),
    m = grown(t, o)[0],
    q = t.belongs.leads(m.i, 'ran');
  t.sworn.serfs.house(o).coin = 100;
  assert.ok(t.belongs.sells(q, t.belongs.lords()[0]));
  assert.ok(o.seat.serfs.some(s => s.i === m.i && s.back === 1));
  says(t, 'was fetched back');
  const k = t.belongs.leads(grown(t, o)[1].i, 'ran');
  t.brought.caught(k);
  assert.ok(o.seat.serfs.some(s => s.i === k.i));
  assert.equal(t.brought.list.length, 0);
});

// ---------------------------------------------------------------- on a street
const along = { long: 120, half: 5, at: (s, a, more) => (more ? [a, s, 0, 1] : [a, s]) },
  homes = Array.from({ length: 27 }, (_, i) => ({ i, x: i % 2 ? 4.6 : -4.6, z: 5 + i * 4, yaw: 0, s: 5 + i * 4, side: i % 2 ? 4.6 : -4.6 })), // prettier-ignore
  street = seed => new Street({ homes, along, gate: [0, 125, 0, 1], store: [0, 0, 1], secs: 2100, names: [['Ser', 'Mar'], ['ana', 'ek']], from: ['Ashcote'] }, { seed, day: 0, past: 0 }), // prettier-ignore
  who = (age, o) => ({ name: 'Marek', age, coin: 0, street: o });
test('on a street there is a corner in a house, a room, or the wall; and the street lives on with them', () => {
  const S = street(3);
  S.advance(20.4);
  const [h] = S.hires(25),
    a = S.settles(who(25, { how: 'hand', h: h.id })),
    b = S.settles({ ...who(30, { how: 'room', o: S.rooms()[0].i }), coin: 6 }),
    c = S.settles(who(40, { how: 'street' }));
  assert.ok(h.folk.includes(a));
  assert.ok(S.of(S.s.people[b]).home !== null);
  assert.equal(S.rank(S.of(S.s.people[c])), 'doorless');
  assert.ok(S.of(S.s.people[c]).likes.you < 0);
  for (const id of [a, b, c]) assert.equal(S.age(S.s.people[id]), { [a]: 25, [b]: 30, [c]: 40 }[id]);
  for (let d = 21; d < 60; d++) S.advance(d + 0.5);
  assert.equal(S.settles(who(25, { how: 'room', o: -1 })), null);
});
test('the red lantern takes nobody who is not grown, holds nobody, and pays once', () => {
  let seen = 0;
  for (let seed = 1; seed < 12 && !seen; seed++) {
    const S = street(seed);
    for (let d = 1; d < YEAR && !seen; d++) {
      S.advance(d + 0.85);
      const B = S.bawdy;
      if (!B.open || B.house.coin < 30) continue;
      seen++;
      for (const age of [10, 17, 19.9]) {
        assert.equal(B.pays(age), 0);
        assert.equal(S.settles(who(age, { how: 'lantern' })), null);
      }
      const { house: h } = B,
        coin = h.coin,
        n = B.pays(25),
        id = S.settles(who(25, { how: 'lantern' }));
      assert.ok(n > 3 && id);
      assert.equal(h.coin, coin - 4 * n);
      assert.ok(!B.works(id) && !h.folk.includes(id), 'nobody is held there');
      assert.equal(S.rank(S.of(S.s.people[id])), 'doorless');
      assert.equal(B.pays(25), 0);
      assert.equal(S.settles(who(25, { how: 'lantern' })), null);
    }
  }
  assert.ok(seen, 'no such house in eleven worlds');
});
