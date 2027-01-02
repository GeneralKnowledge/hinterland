// The places somebody who plays can have (js/life/innkeeper.js, maker.js, guard.js), without a picture: while they are played nobody does their work for them, and when they are left
// the rule for everybody decides who goes on.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { net } = await import('hinterland/js/roads.js'),
  { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { Thousand } = await import('hinterland/js/thousand.js'),
  { residents } = await import('hinterland/js/residents.js');
const t = new Trade(net(), new Ledger({}), 5, null, 228),
  T = new Thousand({ name: 'hartholm', trade: () => t, look: 1, called: q => `N${Math.floor(1e6 * q(5))}${q(6) < 0.5 ? 'a' : 'o'}` }); // prettier-ignore
residents({ st: { bag: {} }, cities: [{ name: 'hartholm', side: t.s.nodes.hartholm.side, thousand: T }] }, t);
t.advance(240);
let d = 240;
const days = n => {
  for (const till = d + n; d < till;) (t.advance(++d), T.goesOn(d));
};
test('an inn that is played brews nothing by itself, and has a host again when it is left', () => {
  const i = t.inns.list.sort((a, b) => b.w.seen - a.w.seen)[0],
    { w } = i;
  w.own = { dear: 1, beer: 0.9, there: 0, folk: 0, share: 0.75, last: w.store.coin };
  w.brew = [];
  days(10);
  assert.equal(w.brew.length, 0);
  const all = t.purses.all;
  i.passes({ name: 'Tam', age: 30 });
  assert.equal(w.host.name, 'Tam');
  assert.equal(w.own, undefined);
  days(8);
  assert.ok(w.brew.length + w.store.casks > 0, 'the new one brews');
  assert.ok(Math.abs(t.purses.all - all) < 0.01, 'and no coin is made of it');
});
test('a shop that is played makes nothing by itself, keeps whose it is, and goes on afterwards', () => {
  const [i] = Object.keys(T.s.shops).map(Number).filter(i => i >= 200 && i < 330 && T.shops.craft(i) === 'baker' && T.who(i) && T.family(i).length > 1); // prettier-ignore
  const b = T.shops.book(i),
    p = T.who(i);
  Object.assign(b, { yours: true, there: 0, dear: 1, mat: 2, shelf: 0 });
  delete T.s.shops[i].ap;
  days(20);
  assert.equal(b.mat, 2);
  assert.equal(T.who(i), p);
  T.goes(T.id(p), 'work');
  assert.equal(T.who(i), p, 'nobody sends them away');
  for (const k of ['yours', 'there', 'dear']) delete b[k];
  T.goes(T.id(p), 'work');
  assert.notEqual(T.who(i), p);
  assert.ok(T.s.shops[i].shut !== undefined || T.who(i), 'it is shut, or somebody has it');
});
test('whoever is sent on at a gate goes somewhere else', () => {
  t.residents.leaves({ from: 'meridian', why: 'work', coin: 0, folk: [{ name: 'Tam', sex: 0, age: 20 }] });
  const m = t.residents.road.at(-1);
  m.day -= 4;
  m.no = 'hartholm';
  const fits = q => q.folk[0].name === 'Tam';
  assert.equal(t.residents.comes('hartholm', { fits }), null);
  assert.ok(t.residents.comes('saltwick', { fits }));
});
test('whoever works with something sharp goes to a smith when it is blunt, and goes on badly where there is none', () => {
  const { shops } = T,
    benches = () => Object.values(T.s.shops).filter(o => o.c === 'smith' && o.b);
  days(1);
  assert.ok(benches().length > 1);
  const M = t.works.hartholm.store.smithy,
    all = t.purses.all;
  for (const o of benches()) Object.assign(o.b, { yours: true, there: 0, shelf: 0 });
  days(50);
  const l = shops.lacking('smith');
  assert.ok(l.length > 3, `${l.length} have something blunt`);
  const w = shops.busy(l[0].i)[0];
  shops.fitted(l[0].i, 'smith');
  assert.ok(shops.busy(l[0].i)[0] > w, 'it goes better with a new one');
  assert.equal(shops.sells('smith', 3, 18, { name: 'Tam' }), false);
  for (const o of benches()) (delete o.b.yours, (o.b.shelf = 6));
  const { b } = benches()[0],
    till = benches().reduce((n, o) => n + o.b.till, 0);
  assert.equal(shops.sells('smith', 3, 18, { name: 'Tam' }), true);
  assert.ok(Math.abs(benches().reduce((n, o) => n + o.b.till, 0) - till - 18) < 0.01);
  t.purses.take('hartholm', 18); // the one from the farm brought it
  days(10);
  assert.ok(shops.lacking('smith').length < l.length / 2, 'and now they have come for theirs');
  assert.ok(b && M.coin >= 0);
  assert.ok(Math.abs(t.purses.all - all) < 0.05 * all, 'no coin is made of it');
});
test('who dies, marries or is born in the city needs something of a carpenter, and is asked for it', () => {
  const { shops, houses } = T;
  days(1);
  const benches = Object.values(T.s.shops).filter(o => o.c === 'carpenter' && o.b),
    h = Object.values(houses.homes).find(
      h => h.k !== 'office' && h.f.filter(p => houses.age(p) > 20).length > 1,
    ),
    p = h.f.find(p => houses.age(p) > 20),
    { name } = houses.person(p),
    asks = () => shops.waiting('carpenter').find(q => q.who === name);
  for (const o of benches) Object.assign(o.b, { yours: true, there: 0, shelf: 0 });
  T.dies(p, 'illness');
  const q = asks();
  assert.equal(q.what, 'a coffin');
  assert.notEqual(q.name, name, 'somebody else of the house asks');
  days(2);
  assert.ok(asks(), 'they wait');
  days(4);
  assert.ok(!asks(), 'but not for long');
  const r = h.f.find(k => houses.has(k) && houses.age(k) > 14);
  houses.notes(h, 'born', 'Pim');
  for (const o of benches) (delete o.b.yours, (o.b.shelf = 5));
  days(3);
  assert.ok(r && !shops.waiting('carpenter').some(q => q.who === 'Pim'), 'there is a cradle now');
  const till = () => benches.reduce((n, o) => n + o.b.till, 0),
    had = till();
  for (const o of benches) o.b.shelf = 5;
  assert.ok(shops.sells('carpenter', 5, 34, { name: 'Tam' }), 'and a cart for whoever comes from a farm');
  assert.ok(Math.abs(till() - had - 34) < 0.01);
});
test('one craft lives off another: skins for the cobbler, yarn for the weaver, arrows for the wall', () => {
  const { shops } = T,
    N = t.s.nodes.hartholm,
    of = c => Object.values(T.s.shops).filter(o => o.c === c && o.shut === undefined && o.b);
  days(1);
  N.stock.food = 900;
  N.stock.wool = 20;
  N.stock.hides = 0;
  for (const c of ['cobbler', 'butcher', 'spinner', 'weaver', 'fletcher']) assert.ok(of(c).length, c);
  for (const o of of('cobbler')) Object.assign(o.b, { shelf: 0, mat: 0 });
  days(8);
  assert.ok(
    of('cobbler').reduce((n, o) => n + o.b.shelf + o.b.sold, 0) > 0.5,
    'shoes out of what the butchers had left',
  );
  // no spinner has anything: the weavers go on, with less
  for (const o of of('spinner')) Object.assign(o.b, { yours: true, there: 0, shelf: 0 });
  days(12);
  assert.ok(shops.lacking('spinner').length > 2, 'the weavers wait for yarn');
  const mat = of('weaver').reduce((n, o) => n + o.b.mat, 0),
    lack = shops.lacking('spinner').length;
  N.stock.wool = 0;
  for (const o of of('weaver')) o.b.till += 5;
  for (const o of of('spinner')) (delete o.b.yours, (o.b.shelf = 8));
  days(1);
  assert.ok(
    shops.lacking('spinner').length < lack && of('weaver').reduce((n, o) => n + o.b.mat, 0) > mat,
    'and then it comes',
  );
  // who marries wants a pig, and nobody has one lying there until it is asked for
  const h = Object.values(T.houses.homes)
    .filter(h => h.k !== 'office' && h.f.length > 1)
    .slice(0, 12);
  for (const o of h) T.houses.notes(o, 'wed', 'Pim');
  const pigs = () => shops.waiting('butcher').filter(q => q.who === 'Pim').length,
    asked = pigs();
  assert.ok(asked > 3);
  days(5);
  assert.ok(pigs() < asked, 'some had theirs');
  // whoever rules there pays for arrows
  const { c } = t.courts[N.side];
  c.chest += 50;
  for (const o of of('fletcher')) Object.assign(o.b, { yours: true, there: 9999, shelf: 6, till: 0 });
  days(5);
  assert.ok(of('fletcher').some(o => o.b.came?.some(q => q.c === 'wall')));
});
test('whoever walks for a living needs shoes after a while, and is known to whoever makes them', () => {
  const { shops } = T;
  for (const o of Object.values(T.s.shops))
    if (o.c === 'cobbler' && o.b) Object.assign(o.b, { yours: true, there: 0, shelf: 0 });
  days(6);
  const l = shops.lacking('cobbler');
  assert.ok(l.length > 2 && l.every(o => ['guard', 'carrier'].includes(o.c) && o.name));
  shops.fitted(l[0].i, 'cobbler');
  assert.ok(!shops.lacking('cobbler').some(o => o.i === l[0].i));
});
