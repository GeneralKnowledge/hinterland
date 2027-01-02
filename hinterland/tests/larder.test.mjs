// One store: what a village can spare is what the carts find there, what they take is gone from its barns, and what they bring is eaten (lives/larder.js).
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const tag = () => ({
  style: {},
  append() {},
  setAttribute() {},
  addEventListener() {},
  replaceChildren() {},
});
globalThis.document = { createElement: tag, getElementById: () => null, head: tag(), body: tag() };
globalThis.addEventListener ??= () => {};
await import('hinterland/js/lands.js');
const { net } = await import('hinterland/js/roads.js'),
  { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { live } = await import('../../lives/tools/faiths.mjs'),
  TOWN = 'wood:-1,1:2',
  FARM = 'wood:-1,1:3';

test('what lies there for sale, and what comes and goes', () => {
  const L = live(5, 0),
    { town, village } = L.at;
  for (let i = 0; i < 40; i++) L.step();
  const all = () => [town, village, ...L.rest.homes].reduce((n, x) => n + L.meals(x), 0),
    had = L.has(town, 'grain'),
    was = all(),
    { sale, days } = L.larder.lies(town);
  assert.ok(sale > 0 && sale < had && days === 15, `${sale} of ${had}`);
  assert.equal(L.larder.moved(town, -100), -100);
  assert.equal(L.larder.lies(town).sale, sale - 100);
  assert.equal(all(), was - 100);
  // the hungriest house gets the first sack
  const h = L.b.members(village).filter(h => L.b.members(h).length).sort((a, b) => L.lasts(a) - L.lasts(b))[0], // prettier-ignore
    has = L.meals(h);
  assert.equal(L.larder.moved(village, 10), 10);
  assert.equal(L.meals(h), has + 10);
  L.lose(town, 'grain', L.has(town, 'grain') - 200);
  assert.ok(L.larder.lies(town).sale === 0 && L.larder.lies(town).days < 10);
  assert.equal(L.larder.moved(town, -500), -200);
});

test('over a year the carts take what was too much, and nobody starves for it', () => {
  for (const seed of [8]) {
    const L = live(seed, 0),
      trade = new Trade(net(), new Ledger({}), seed, null, 240),
      from = 240;
    let out = 0,
      into = 0;
    for (let i = 1; i <= 96; i++) {
      L.step();
      trade.advance(from + i);
      for (const [id, s] of [
        [TOWN, L.at.town],
        [FARM, L.at.village],
      ]) {
        const N = trade.s.nodes[id];
        N.folk = L.b.members(s).reduce((n, h) => n + L.b.members(h).length, 0);
        N.hunger = 0;
        const n = L.larder.moved(s, trade.stores(id, L.larder.lies(s)));
        if (n < 0) out -= n;
        else into += n;
      }
    }
    const hungry = Object.values(L.rest.hungry).filter(n => n > 3).length;
    assert.ok(out > 300 && into > 100, `${seed}: ${out} ${into}`); // the farms round it bring theirs to the same market
    assert.ok(hungry < 5);
  }
});

test('a place nobody has told of yet is no book, whatever else marked a day on it', () => {
  const trade = new Trade(net(), new Ledger({}), 8, null, 240),
    N = trade.s.nodes[TOWN];
  N.told = 240; // as the story of the bread did once
  delete N.lay;
  trade.advance(241);
  trade.stores(TOWN, { sale: 900, days: 15 });
  trade.advance(242);
  trade.stores(TOWN, { sale: 900, days: 15 });
  for (const x of [N.stock.food, N.lay, N.came]) assert.ok(Number.isFinite(x), `${x}`);
});

test('a hungry village that a story has picked before its first morning still has a store that is a number', async () => {
  const { Bread } = await import('hinterland/js/bread.js');
  let met = 0;
  for (let seed = 1; seed < 40 && !met; seed++) {
    const trade = new Trade(net(), new Ledger({}), seed, null, 240),
      { s, set } = trade,
      at = trade.node[TOWN],
      b = Object.create(Bread.prototype),
      all = { book: [] };
    for (const n of set.nodes) Object.assign(s.nodes[n.id], { hunger: n.id === TOWN ? 0.5 : 0 });
    Object.assign(s.nodes[TOWN], { folk: 30 });
    trade.declare(...trade.sides);
    Object.assign(b, { all });
    for (const [k, v] of Object.entries({ trade, g: { st: { x: at.x, z: at.z }, water: () => -1e3, sample: () => 0, grove: { around: () => [] }, roads: { trade, works: { near: [] } } }, day: trade.day, t: null })) Object.defineProperty(b, k, { value: v, writable: true }); // prettier-ignore
    if (!b.find() || b.t.node !== TOWN) continue;
    met++;
    trade.advance(241);
    trade.stores(TOWN, { sale: 300, days: 15 });
    trade.advance(242);
    trade.stores(TOWN, { sale: 300, days: 15 });
    const N = s.nodes[TOWN];
    assert.ok(
      [N.stock.food, N.lay, N.came].every(Number.isFinite),
      JSON.stringify([N.stock.food, N.lay, N.came]),
    );
  }
  assert.ok(met, 'no war in which the town of our village is the hungry one');
});
