// A shop that outlives its people (js/shops.js, base/succession.js): what goes along with it, who may have it too early, why it shuts, what else may begin there, and whether
// anybody still knows whose it was. One city by itself for twenty years, as quick as it can go.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
await import('hinterland/js/lands.js');
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js'),
  { Thousand } = await import('hinterland/js/thousand.js'),
  { residents } = await import('hinterland/js/residents.js'),
  { does, follows } = await import('base/succession.js'),
  { told } = await import('hinterland/js/told.js'),
  set = net(),
  YEARS = 20;
const world = seed => {
    const trade = new Trade(set, new Ledger({}), seed, null, 60),
      T = new Thousand({ name: 'meridian', trade: () => trade, called: q => `N${Math.floor(1e6 * q(5))}${q(6) < 0.5 ? 'a' : 'o'}` }); // prettier-ignore
    residents({ st: { bag: {} }, cities: [{ name: 'meridian', side: trade.s.nodes.meridian.side, thousand: T }] }, trade); // prettier-ignore
    return { trade, T };
  },
  goods = ({ stock: { clay, stone, ...l } }) => JSON.stringify(l); // clay and stone are dug every day
// the whole of it once, for every question below
const { trade, T } = world(7),
  N = trade.s.nodes.meridian,
  deeds = [],
  moves = []; // what the city had in store before and after every change of hands
{
  const step = trade.s.t / trade.day;
  trade.s.t = step * 300;
  void T.hold;
  // nothing for the crafts that keep books (base/counter.js): what they use up in a day is not what is asked here
  for (const k of ['food', 'wool', 'iron', 'wood', 'wares', 'hides', 'clay', 'stone']) N.stock[k] = 0.5;
  trade.ledger.hears('test', e => {
    deeds.push(e);
    if (/the shop$|a shop$/.test(e.kind)) moves.push([e, goods(N), trade.purses.all]);
  });
  for (let d = 301; d <= 300 + YEARS * 96; d++) {
    trade.s.t = d * step;
    const was = goods(N),
      coin = trade.purses.all,
      n = moves.length;
    T.goesOn(d);
    if (moves.length > n) {
      assert.equal(goods(N), was, 'no goods come or go because a shop changes hands');
      assert.ok(Math.abs(trade.purses.all - coin) < 1e-6, 'and no coin');
    }
  }
}
const of = kind => deeds.filter(e => e.kind === kind);

test('whoever takes it over pays for it or gives their word, and the word is kept or ends with a deed', () => {
  const given = trade.owns.s.words;
  assert.ok(moves.length > 50, `${moves.length} changes of hands`);
  const sold = of('took over the shop').filter(
    e => e.as === 'buyer' || e.as === 'apprentice' || e.as === 'partner',
  );
  assert.ok(sold.length > 0);
  for (const w of given) assert.ok(w.to && w.n > 0, JSON.stringify(w));
});
test('somebody may have it too early, does less than there is to do, and learns it', () => {
  // nobody else: it is that or the shutters, and a child has it nowhere
  const young = { as: 'apprentice', age: 17, skill: 0.4, feels: 0, wants: 0.3 },
    one = (list, o = {}) => follows(list, { custom: 0.9, r: () => 0.2, ...o });
  assert.equal(one([young]), young);
  assert.equal(one([{ ...young, skill: 0.1 }]), null, 'who knows nothing of it does not');
  assert.equal(one([{ ...young, age: 12 }]), null);
  assert.equal(one([young], { old: true }), null, 'and while the master lives they wait');
  const able = { as: 'kin', age: 30, skill: 0.8, feels: 0, wants: 0 };
  assert.equal(one([young, able]), able, 'whoever can do it goes first');
  assert.ok(does(0.4) < 0.75 && does(1) === 1);
  const early = of('took over the shop').filter(e => e.early);
  for (const e of early)
    assert.match(
      told(e, () => 'X'),
      /too early/,
    );
  const begun = Object.values(T.s.shops).filter(o => o.k !== undefined);
  assert.ok(
    begun.every(o => o.k >= 0.3 && o.k < 1),
    'whoever is not there yet is on the way',
  );
});
test('it shuts for want of custom and for want of anything to make it of', () => {
  const why = new Set(of('closed the shop').map(e => e.for));
  assert.ok(why.has('no custom') || why.has('nothing to work with'), [...why].join());
  const i = Object.keys(T.s.shops).find(
    i => T.s.shops[i].c === 'smith' && T.s.shops[i].shut === undefined && i < 330,
  );
  const had = N.stock.iron;
  N.stock.iron = 30;
  const [much, none] = T.shops.busy(i);
  N.stock.iron = 0;
  const [little, iron] = T.shops.busy(i);
  N.stock.iron = had;
  assert.ok(little < much / 3 && iron === 'iron' && !none, `${much} ${little} ${iron} ${none}`);
});
test('somebody else begins there with something else, now and then after years', () => {
  const l = of('opened a shop');
  assert.ok(l.filter(e => e.was).length > 5, 'another trade');
  assert.ok(
    l.some(e => e.years >= 1),
    'after a year or more',
  );
  for (const e of l) assert.ok(!/undefined|NaN/.test(told(e, () => 'X')));
});
test('whoever had it for long is still spoken of', () => {
  const l = Object.entries(T.s.shops).filter(([i, o]) => o.called && T.who(+i) && T.shops.craft(+i));
  assert.ok(l.length > 5, `${l.length} places are called after somebody`);
  const said = l.flatMap(([i]) => [3, 9].map(n => T.shops.says({ i: +i }, n))).filter(Boolean);
  assert.ok(
    said.some(s => /Everybody says|They will tell you/.test(s)),
    said.join('\n'),
  );
});
