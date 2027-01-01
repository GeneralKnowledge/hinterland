// What only showed after years with nobody playing (tools/longrun.mjs), each so small here that it need not take years again.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
await import('hinterland/js/lands.js');
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { World } = await import('base/world.js'),
  { Clock } = await import('base/clock.js'),
  { net } = await import('hinterland/js/roads.js'),
  { realm } = await import('ashlar/js/realm.js'),
  { Countryfolk } = await import('hinterland/js/countryfolk.js'),
  { live } = await import('../../lives/tools/faiths.mjs'),
  { begin } = await import('../../lives/more.js'),
  trade = () => new Trade(net(), new Ledger({}), 7, null, 300);

test('a game that was read back goes on where only a few are left who are known by name', () => {
  const t = trade(),
    F = t.needs.people,
    n = t.set.nodes.find(n => n.kind === 'town'),
    at = t.residents.at.bind(t.residents);
  t.residents.at = id => (id === n.id ? [{ id: 'x1', name: 'Una', node: n.id, real: true, coin: 1, bread: 1 }] : at(id)); // prettier-ignore
  F.of = F.home = undefined; // as it is when a game has just been read
  const p = F.join(n.id);
  t.residents.at = at;
  assert.equal(F.at(n.id).filter(q => q.id === p.id).length, 1, 'there once, and not twice');
});

test('a village whose people are all known is empty when nobody lives there, and that is said once', () => {
  const t = trade(),
    n = t.set.nodes.find(n => n.kind === 'town'),
    N = t.s.nodes[n.id],
    empty = () => t.ledger.s.deeds.filter(e => e.kind === 'left empty' && e.to === n.id).length,
    days = (folk, k) => {
      for (let i = 0; i < k; i++) {
        N.folk = folk; // somebody else counts them
        t.stores(n.id, { sale: 0, days: 20 });
        t.advance(Math.floor(t.day) + 1);
      }
    };
  n.own = true;
  try {
    days(4, 5);
    assert.equal(empty(), 0, 'four are not nobody');
    days(0, 5);
    assert.equal(empty(), 1);
    days(3, 2);
    days(0, 2);
    assert.equal(empty(), 2, 'and again when it has happened again');
  } finally {
    delete n.own;
  }
});

test('a town on the roads never pays a wagon with coin that is not in its purse', () => {
  const t = new Trade(net(), new Ledger({}), 7, null, 240),
    C = new Countryfolk({ roads: { trade: t } }),
    w = new World(realm(0, 1).set, 7, null, 170);
  C.joins(w, 'sand:0,1', { list: [], fray: new Map() });
  t.residents.add('towns', C.residents);
  t.advance(300);
  w.advance(300);
  let short = 0,
    paid = 0;
  const books = new Map();
  for (const id in w.s.places) {
    const of = () => {
      const b = t.book('sand:' + id);
      if (!books.has(b)) books.set(b, new Proxy(b, { set: (o, k, v) => (k === 'coin' && (paid++, v < -1e-6 && short++), (o[k] = v), true) })); // prettier-ignore
      return books.get(b);
    };
    if (t.book('sand:' + id)) w.share(id, of);
  }
  const clock = new Clock([{ hour: d => t.advance(d) }, { hour: d => w.advance(d) }]);
  clock.begin(300);
  for (const id in w.books) t.s.nodes['sand:' + id].coin = 3; // and they have next to nothing
  clock.advance(360);
  assert.ok(paid > 20, String(paid));
  assert.equal(short, 0);
});

test('beyond the map things get dearer with what has been spent there, and a place off the roads spends what it has put by', () => {
  const w = new World(realm(0, 1).set, 7, null, 170),
    { mouth } = w.set,
    [a, b] = Object.keys(w.s.places).filter(id => id !== mouth && w.s.places[id].folk),
    book = { folk: w.at(a).length, coin: 0, stock: {}, foe: () => false, side: 'x' },
    was = w.price(mouth, 'tools');
  w.s.away = 500;
  assert.ok(w.price(mouth, 'tools') > was * 1.5);
  w.s.away = -500;
  assert.ok(w.price(mouth, 'tools') < was / 1.5);
  w.share(a, () => book);
  w.s.places[b].coin = 3000;
  w.advance(190);
  assert.ok(w.s.places[b].coin < 2500, String(w.s.places[b].coin));
  assert.ok(w.s.away !== -500, 'and what goes out and comes in is counted');
});

test('what somebody is told in confidence does not come out by that', () => {
  const L = live(2, 0),
    { b } = L;
  L.dealings.r || L.dealings.begin();
  begin(L);
  L.rest.slots.priest[L.grown()[3]] = { told: [] };
  for (let i = 0; i < 192; i++) L.step();
  const of = kind => b.w.events.filter(e => e.kind === kind);
  assert.ok(of('confided').length > 2);
  assert.ok(!of('cameout').some(e => of('confided').some(c => c.id === e.why[0])));
});
