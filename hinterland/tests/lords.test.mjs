// A village whose land belongs to a great house in the city (lives/lords.js): who pays, who cannot, who fetches it, and how it ends.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const tag = () => ({ style: {}, append() {}, setAttribute() {}, addEventListener() {}, replaceChildren() {} }); // prettier-ignore
globalThis.document = { createElement: tag, getElementById: () => null, head: tag(), body: tag() };
globalThis.addEventListener ??= () => {};
const { begun } = await import('./thousands.mjs'),
  { Village } = await import('hinterland/js/village.js'),
  NODE = 'wood:-1,1:2';
// The two villages and the cities, and nothing in between but the days.
function game(seed = 5) {
  const trade = begun(seed),
    g = {
      trade,
      date: () => trade.day,
      st: { seed, bag: { food: 3, wood: 0, coin: 400 } },
      shell: { aside: l => l.start(), play() {} },
      woods: { people: { list: [] } },
      roads: { trade },
    };
  g.village = new Village(g, { world: () => null, awake: () => false });
  const side = trade.s.nodes[NODE].side;
  g.bound = trade.court(side).bound;
  g.court = trade.court(side);
  // Only the villages and what the courts say of them: each day is a dawn and a day there.
  g.go = days => {
    for (let i = 0; i < days; i++) {
      trade.advance(Math.floor(trade.day) + 1);
      while (!(g.village.tend(), g.village.ready));
    }
  };
  g.go(1);
  Object.assign(g.bound.s, { old: false, law: null, land: {} });
  return g;
}
const LORD = { house: 'h1', name: 'Morcant', word: 'the bound', faith: 0.5, law: false, care: 0.5, wants: 0, hue: 1 },
  // one day of fetching, whatever day it is
  fetch = L => { do L.step(); while (L.b.day % 8); }, // prettier-ignore
  poor = (L, h) => { for (const k of ['coin', 'grain']) if (L.has(h, k)) L.leaves(h, k, L.has(h, k)); }; // prettier-ignore

test('the city says whose the land is, and what is fetched is counted there', () => {
  const g = game(),
    { L } = g.village,
    o = g.court.houses[0];
  assert.deepEqual(L.lords.r.at, {});
  g.bound.s.land[NODE] = [o.id, 0];
  g.bound.s.law = { by: null, name: null, since: 0 }; // or nobody would buy more of it
  g.go(1);
  const A = L.lords.of(L.at.town);
  assert.equal(A.name, o.name);
  let sent = 0;
  const { taken } = L.lords;
  L.lords.taken = function () { const s = taken.call(this); for (const k in s) sent += s[k].coin; return s; }; // prettier-ignore
  g.go(16);
  const p = L.lords.steward(L.at.town);
  assert.ok(p && L.age(p) >= 20);
  assert.ok(sent > 20, `${sent}`);
  assert.equal(L.rest.coin, L.coin());
  assert.equal(L.lords.bound(L.home(p)), null, 'who fetches it does not belong to them');
  // and it ends there
  g.bound.ends();
  g.go(1);
  assert.equal(L.lords.of(L.at.town), null);
});

test('who cannot pay three times gives their hands, gets bread, and works it off', () => {
  const g = game(6),
    { L } = g.village,
    { b } = L,
    s = L.at.town;
  g.roads = null; // from here on nobody in the city says anything
  L.lords.set(s, LORD);
  fetch(L);
  const A = L.lords.of(s);
  const one = () => L.lords.houses(s).find(h => L.lords.bound(h));
  for (let d = 0; d < 160 && !one(); d++) {
    A.rate = 40; // more than anybody has
    L.step();
  }
  const h = one();
  assert.ok(h, JSON.stringify(L.lords.r.miss));
  A.rate = 1;
  const e = b.w.events.findLast(e => e.kind === 'gavehands' && e.to === L.head(h));
  assert.ok(e && b.knows(L.head(h), e.id));
  // none of them chooses where to live, and nobody starves
  poor(L, h);
  for (const k of ['bread', 'flour', 'meat', 'cheese', 'eggs', 'milk']) if (L.has(h, k)) L.lose(h, k, L.has(h, k)); // prettier-ignore
  L.lords.step();
  assert.ok(L.has(h, 'bread') > 0);
  for (let i = 0; i < 99 && L.lords.bound(h); i++) {
    L.gain(h, 'grain', 200);
    fetch(L);
  }
  assert.equal(L.lords.bound(h), null);
});

test('where there is a law nobody works it off, but they can be paid for', () => {
  const g = game(7),
    { L, b, said } = g.village,
    s = L.at.town;
  g.roads = null;
  L.lords.set(s, { ...LORD, law: true, old: true });
  const all = L.lords.houses(s),
    l = all.filter(h => L.lords.bound(h));
  assert.ok(l.length >= all.length / 2 && l.length < all.length, `${l.length} of ${all.length}`);
  assert.equal(b.w.events.filter(e => e.kind === 'landlost' && e.place === s).length, 0, 'it was always so');
  for (let i = 0; i < 6; i++) fetch(L);
  const h = l.find(h => L.lords.bound(h) && b.members(h).length > 1),
    p = L.head(h);
  // what anybody says about it is a whole sentence
  for (const q of L.grown()) for (let n = 0; n < 12; n++) { const t = said.lord(q, n); if (t !== null) assert.ok(/[.]$/.test(t) && !/undefined|null|NaN/.test(t), t); } // prettier-ignore
  const n = L.lords.price(h);
  assert.equal(L.lords.buys(h, L.you, n - 1), null);
  const rows = [];
  g.village.leaf.start = () => rows.push(g.village.leaf.lines?.());
  g.village.talk(p);
  const e = L.lords.buys(h, L.you, n);
  assert.ok(e && !L.lords.bound(h));
  assert.ok(L.lords.r.sent.h1.coin >= n);
  for (const q of b.members(h))
    if (L.age(q) > 6) assert.ok(L.feel(q, L.you) > 0, 'and they do not forget it');
});

test('a greedy house asks for more every season, until more and more cannot pay', () => {
  let n = 0,
    all = 0;
  for (const seed of [6, 8]) {
    const g = game(seed),
      { L } = g.village,
      s = L.at.town;
    g.roads = null;
    L.lords.set(s, { ...LORD, law: true, care: 0.3, wants: 0.25 });
    const had = L.lords.due(L.lords.houses(s)[0]);
    assert.ok(had > 0);
    for (let d = 0; d < 300; d++) L.step();
    assert.ok(L.lords.of(s).rate > 2);
    n += L.lords.houses(s).filter(h => L.lords.bound(h)).length;
    all += L.lords.houses(s).length;
    assert.ok(Object.values(L.rest.homes).every(h => Number.isFinite(L.has(h, 'coin')) && L.has(h, 'coin') >= 0)); // prettier-ignore
  }
  assert.ok(n > all * 0.2, `${n} of ${all}`);
});

test('a game that was put away goes on as if it had not been', () => {
  const g = game(7),
    { L } = g.village;
  g.roads = null;
  L.lords.set(L.at.town, { ...LORD, law: true, care: 0.3, wants: 0.25, old: true });
  for (let d = 0; d < 20; d++) L.step();
  const kept = JSON.stringify(g.village.save()),
    h = new Village({ ...g, roads: null }, { world: () => null, awake: () => false });
  h.load(JSON.parse(kept));
  const M = h.book;
  for (let d = 0; d < 24; d++) for (const x of [L, M]) x.step();
  assert.deepEqual(JSON.parse(JSON.stringify(M.lords.r)), JSON.parse(JSON.stringify(L.lords.r)));
});
