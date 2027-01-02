// The children of the two cities who have no door (js/astray.js), what they take and what comes of it, and those who come into the tavern without a coin (base/cadgers.js).
// One city by itself for some years (astray.mjs). What is looked for is counted over several worlds: no one of them has to have all of it.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copy, wrong } from './hooks.mjs';
import { city } from './astray.mjs';
const { told } = await import('hinterland/js/told.js'),
  { known, roles } = await import('base/roles.js'),
  { GROWN } = await import('base/households.js'),
  { TRICKS } = await import('base/cadgers.js'),
  { ACT } = await import('hinterland/js/told.js'),
  { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js');

const YEAR = 96,
  OURS = ['out on the street', 'left at the door', 'given a bed', 'put to a trade', 'found a room', 'threw in together', 'knew nothing else'], // prettier-ignore
  worlds = [1, 2, 3].map(seed => {
    const w = city(seed),
      { trade, T } = w,
      ends = {},
      deeds = [],
      note = trade.note.bind(trade);
    trade.note = (kind, n, o, ...more) => {
      const e = note(kind, n, o, ...more);
      if (e && OURS.includes(kind)) deeds.push(e);
      return e;
    };
    const many = [],
      coin = trade.purses.all;
    for (let d = 0; d < 6 * YEAR; d++) {
      w.day(ends);
      many.push(T.astray.all.length);
      if (d % 48 === 0) {
        // nobody lives in two places
        const homes = Object.values(T.hold.homes),
          all = homes.flatMap(h => h.f);
        assert.equal(new Set(all).size, all.length);
      }
    }
    return { ...w, ends, deeds, many, coin };
  });

test('there are some of them out there, not many, and never for no reason', () => {
  for (const { many, deeds, T } of worlds) {
    const most = Math.max(...many);
    assert.ok(most >= 1 && most < 60, `${most} at once`);
    for (const e of deeds.filter(e => e.kind === 'out on the street')) assert.ok(['full', 'ran', 'bread', 'road'].includes(e.for)); // prettier-ignore
    for (const p of T.astray.all) if (T.houses.age(p) < GROWN) assert.ok(T.astray.s.folk[p].e !== undefined);
  }
  const why = new Set(
    worlds.flatMap(w => w.deeds.filter(e => e.kind === 'out on the street').map(e => e.for)),
  );
  assert.ok(why.size >= 2, [...why].join());
});
test('it goes on from there in more than one way, and they do not all stay', () => {
  const kinds = new Set(worlds.flatMap(w => w.deeds.map(e => e.kind)));
  assert.ok(kinds.size >= 5, [...kinds].join());
  const off = worlds.flatMap(w =>
    w.deeds.filter(e => ['given a bed', 'put to a trade', 'found a room'].includes(e.kind)),
  );
  assert.ok(off.length > 6, `${off.length}`);
});
test('somebody is found out, somebody is not, and now and then it is the wrong one', () => {
  const all = {};
  for (const { ends } of worlds) for (const k in ends) all[k] = (all[k] ?? 0) + ends[k];
  const sum = f => Object.entries(all).filter(([k]) => f(k)).reduce((n, [, v]) => n + v, 0); // prettier-ignore
  assert.ok(all.missed > 10, JSON.stringify(all));
  assert.ok(sum(k => /^(bound|warned|fined|shamed|banished)/.test(k)) > 1, JSON.stringify(all));
  assert.ok((all.accused ?? 0) < 0.7 * all.missed, 'most of it nobody ever goes to the judge for');
  // a child is never stood in the square, and never sent out of the gate
  for (const { trade, T } of worlds)
    for (const c of trade.cases.meridian.s.last)
      if (['shamed', 'banished'].includes(c.sentence) && T.ref(c.thinks) && T.houses.has(T.ref(c.thinks))) assert.ok(T.houses.age(T.ref(c.thinks)) >= GROWN); // prettier-ignore
});
test('everything that is written down of it can be said, and says who it was', () => {
  for (const { deeds } of worlds)
    for (const e of deeds) {
      const s = told(e, () => 'Meridian');
      assert.ok(s && !/undefined|null|NaN/.test(s), `${e.kind}: ${s}`);
      assert.ok(known(e.kind), e.kind);
      assert.ok(roles(e).place, e.kind);
    }
});
test('no coin is made by it, and the same world goes on the same after it has been kept', () => {
  const [{ trade }] = worlds;
  assert.equal(wrong(trade.s), null);
  for (const { trade, coin } of worlds) assert.ok(Math.abs(trade.purses.all - coin) < 0.01, `${trade.purses.all} of ${coin}`); // prettier-ignore
  const a = city(4);
  for (let d = 0; d < 200; d++) a.day();
  const b = city(4, 500, copy({ s: a.trade.s, ledger: a.trade.ledger.s }));
  for (let d = 0; d < 100; d++) (a.day(), b.day());
  assert.deepEqual(copy(b.trade.s), copy(a.trade.s));
});
test('whoever plays can have their purse emptied, and do something about it', () => {
  const { T, trade } = worlds.find(w => w.T.astray.all.some(p => w.T.houses.age(p) >= 7)) ?? worlds[0],
    A = T.astray;
  let p = A.all.find(p => T.houses.age(p) >= 7 && T.houses.age(p) < GROWN);
  if (!p) ((p = [...T.houses.of.keys()].find(q => T.houses.age(q) > 10 && T.houses.age(q) < 12)), A.puts([p], 'bread', null)); // prettier-ignore
  const bag = { coin: 40 },
    had = T.real(p).coin,
    { n } = A.lifts(p, bag);
  assert.ok(n >= 1 && bag.coin === 40 - n && Math.abs(T.real(p).coin - had - n) < 1e-9);
  assert.equal(A.back(p, n, bag), n);
  assert.equal(bag.coin, 40);
  const said = A.tells(p);
  assert.ok(['full', 'ran', 'bread', 'road'].includes(said.why) && said.age >= 7);
  if (!A.nobed(p)) {
    A.brought(p);
    assert.equal(T.houses.of.get(p), T.orphanage);
    assert.equal(trade.ledger.s.deeds.findLast(e => e.kind === 'given a bed').for, 'you');
  }
});

// ---------------------------------------------------------------- the tavern
const pub = (seed, days) => {
  const t = new Trade(net(), new Ledger({}), seed),
    W = t.works.meridian,
    nights = [];
  for (let d = 1; d <= days; d++) {
    for (const h of [0.2, 0.5, 0.7]) t.advance(d + h);
    nights.push(copy(W.tavern.s.night));
  }
  return { t, W, K: W.tavern, nights };
};
test('a tavern: a slate, a trick, somebody who never buys; and no more beer than was in the casks', () => {
  const l = [1, 2].map(s => pub(s, 150)),
    all = l.flatMap(p => p.nights),
    n = f => all.filter(f).length;
  assert.ok(n(N => Object.keys(N.slate ?? {}).length) > 3, 'somebody has it chalked up');
  assert.ok(n(N => N.trick) > 15, `${n(N => N.trick)} evenings with a trick`);
  assert.ok(n(N => N.trick?.went === 'well') > n(N => N.trick?.went === 'badly'), 'mostly it works');
  assert.ok(n(N => N.stands?.length) > 1);
  for (const { K } of l)
    for (const p of K.s.folk) assert.ok((p.slate ?? 0) <= 9 && p.coin >= 0, `${p.slate} on the slate, ${p.coin} coin`); // prettier-ignore
});
test('every trick has its words, and whoever plays has a slate too', () => {
  for (const k in TRICKS) assert.ok(ACT[k], k);
  const { K } = pub(3, 20),
    { cadgers: C } = K,
    S = K.store;
  Object.assign(S, { casks: 3 });
  let n = 0;
  while (C.chalks() === null && n < 20) n++;
  assert.equal(C.chalks(), 'full');
  assert.equal(K.s.you.bill, n);
  const purse = { coin: 2 },
    coin = S.coin;
  C.settles(purse);
  assert.ok(purse.coin === 0 && S.coin === coin + 2 && K.s.you.bill === n - 2);
  const mine = { coin: 5 },
    sum = () => mine.coin + K.s.folk.reduce((a, p) => a + p.coin, 0),
    was = sum();
  for (let i = 0; i < 6; i++)
    C.yours(
      'egg',
      0.5,
      K.s.folk.map(p => p.i),
      mine,
    );
  assert.ok(Math.abs(sum() - was) < 1e-9, 'it is all out of somebody else’s purse');
  assert.equal(
    C.yours(
      'egg',
      1,
      K.s.folk.map(p => p.i),
      mine,
    ).went,
    'old',
  );
});
test('what somebody took who has gone away since is offered to nobody', async () => {
  const { company } = await import('hinterland/js/pubfolk.js'),
    { T } = worlds[0],
    tavern = { cadgers: {} };
  company(tavern, T);
  const took = (p, id) => ({ id, what: 'comb', hands: [[T.id(p), 'somebody', T.name, 0, 'taken']] }),
    at = T.hold && [...T.houses.of.keys()][0],
    { grown } = T.astray.s;
  T.astray.s.grown = [at, 'h999999'];
  Object.defineProperty(T.astray, 'T', { configurable: true, value: { kept: { all: [took(at, 1), took('h999999', 2)] } } }); // prettier-ignore
  const l = tavern.cadgers.sellers().filter(o => o.kept);
  delete T.astray.T;
  T.astray.s.grown = grown;
  assert.deepEqual(l.map(o => o.kept), [1]); // prettier-ignore
});
