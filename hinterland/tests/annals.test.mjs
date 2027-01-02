// The book of every place (base/annals.js): whoever comes, goes, is born or dies is in it, a household keeps its number wherever it goes, and every line says what it came of.
import test from 'node:test';
import assert from 'node:assert/strict';
import './hooks.mjs';
import { copy } from './hooks.mjs';
const { Annals } = await import('base/annals.js'),
  { Ledger } = await import('base/ledger.js'),
  { Trade } = await import('base/trade.js'),
  { net } = await import('hinterland/js/roads.js'),
  { Farms } = await import('hinterland/js/homesteads/life.js'),
  { sites } = await import('hinterland/js/steading.js'),
  { KEPT } = await import('base/memory.js'),
  { annals } = await import('hinterland/js/annals.js'),
  { wrongs } = await import('hinterland/tools/annals-tell.mjs'),
  { Telling } = await import('hinterland/tools/annals-tell.mjs');

// Two places of which everything is said by hand.
const land = () => {
  const trade = { s: { t: 10, nodes: {} }, set: { nodes: [] }, node: { a: { id: 'a' }, b: { id: 'b' }, far: { id: 'far' } }, ledger: new Ledger(), get day() { return this.s.t; } }, // prettier-ignore
    at = { a: [], b: [] },
    log = {},
    A = (trade.annals = new Annals(trade));
  for (const k of ['a', 'b'])
    A.add(k, {
      homes: () => copy(at[k]),
      went: id => log[id] ?? null,
      event: n => ({ 1: { c: 'was ill', why: [] }, 2: { c: 'put out', why: [1] } })[n] ?? null,
      news: () => log.news?.[k] ?? [],
    });
  return { trade, at, log, A, next: () => (trade.s.t++, A.dawn(), delete log.news) };
};
const house = (key, ...folk) => ({ key, home: key, trade: 'smith', folk });
const ben = ['a:1', 'Ben', -3000],
  ada = ['a:2', 'Ada', -2900],
  kid = ['a:3', 'Kit', -300];

test('a family that leaves one place and comes to another is the same household, and its arrival goes back to what drove it out', () => {
  const { at, A, log, next, trade } = land();
  at.a = [house(1, ben, ada, kid), house(2, ['a:9', 'Old', -6000])];
  next();
  log.news = { a: [{ src: 2, id: 'a:1', to: 'a:9', c: 'put out' }] };
  at.a[0].home = null;
  next();
  const h = A.lines('a')[0].h;
  // they go, and have another name on the road
  at.a.shift();
  for (const q of [ben, ada, kid]) A.renamed(q[0], 'road:' + q[1]);
  A.left([ben, ada, kid].map(([, n, b]) => ['road:' + n, n, b]), 'a', 'debts', null); // prettier-ignore
  next();
  next();
  at.b = [house(7, ...[ben, ada, kid].map(([, n, b]) => ['b:' + n, n, b]))];
  for (const q of [ben, ada, kid]) (A.into('road:' + q[1], 'b', q[1], q[2]), A.renamed('road:' + q[1], 'b:' + q[1])); // prettier-ignore
  // b is looked at for the first time only now: begin it empty
  trade.s.annals.at.b.now ??= {};
  next();
  const came = A.lines('b').find(o => o.k === 'came'),
    went = A.lines('a').find(o => o.k === 'went');
  assert.equal(came.h, h);
  assert.equal(came.from, 'a');
  assert.deepEqual(came.why, [went.n]);
  assert.equal(went.c, 'debts');
  assert.ok(went.all && went.who.length === 3);
  const lost = A.lines('a').find(o => o.k === 'house'),
    out = A.lines('a').find(o => o.k === 'blow');
  assert.deepEqual([lost.from, lost.to, lost.why], [1, null, [out.n]]);
  assert.deepEqual(out.of, ['was ill']);
  assert.equal(went.after, lost.n);
  assert.deepEqual(A.house(h).map(o => o.k), ['there', 'blow', 'house', 'went', 'came', 'house']); // prettier-ignore
  assert.deepEqual(trade.s.annals.off, {});
});
test('who dies, is born, moves next door, and a household that ends in another', () => {
  const { at, A, log, next } = land();
  at.a = [house(1, ben, ada), house(2, kid)];
  next();
  const [h1, h2] = A.lines('a').map(o => o.h);
  log['a:1'] = { dead: true, c: 'illness', src: 5, why: [1] };
  at.a = [house(1, ada), house(2, kid, ['a:4', 'New', 11])];
  next();
  const died = A.lines('a').find(o => o.k === 'died');
  assert.deepEqual([died.h, died.c, died.of, died.who[0][1]], [h1, 'illness', ['was ill'], 'Ben']);
  assert.equal(A.lines('a').find(o => o.k === 'born').h, h2);
  at.a = [house(2, kid, ['a:4', 'New', 11], ada)];
  next();
  const [joined, ended] = ['joined', 'ended'].map(k => A.lines('a').find(o => o.k === k));
  assert.deepEqual([joined.h, joined.from, ended.h, ended.to], [h2, h1, h1, h2]);
  const y = Object.values(A.s.at.a.y)[0];
  assert.equal(A.s.at.a.first + y.born - y.died + (y.came ?? 0) - (y.went ?? 0), 3);
});
test('somebody who goes alone leaves the household as it is, and begins another elsewhere that knows where it comes from', () => {
  const { at, A, next } = land();
  at.a = [house(1, ben, ada)];
  next();
  at.a = [house(1, ben)];
  at.b = [house(5, ['b:2', 'Ada', -2900])];
  A.place('b').now = {};
  A.left([['a:2', 'Ada', -2900]], 'a', 'work');
  A.renamed('a:2', 'b:2');
  next();
  const [began] = A.lines('b').filter(o => o.k === 'began'),
    went = A.lines('a').find(o => o.k === 'went');
  assert.notEqual(began.h, went.h);
  assert.deepEqual(began.from, [went.h]);
  assert.equal(went.to, 'b');
  assert.ok(!went.all);
});

// The farms of the whole land with the trade they belong to; each morning as in js/living.js.
const START = 260,
  set = net();
const world = (seed, days, { book = true, again = 0 } = {}) => {
  const g = { cities: [], farms: {}, date: () => g.t.day };
  const opens = (t, farms) => {
    g.t = t;
    g.farms.life = new Farms(sites, () => t);
    // the people of the farms, as far as they come and go between places
    const f = () => g.farms.life;
    t.residents.add('homesteads', {
      at: n => f().grown(n),
      of: id => { const o = /^farm:/.test(id) && f().somebody(+id.slice(5)); return o ? { name: `${o.p.name} ${o.h.line}`, node: o.node, house: `${o.node}/${o.h.i}`, coin: o.h.coin, bread: 3 } : null; }, // prettier-ignore
      self: id => (/^farm:/.test(id) ? f().self(+id.slice(5)) : null),
      free: id => f().mayGo(+id.slice(5)),
      age: id => { const o = f().somebody(+id.slice(5)); return o ? f().age(o.p) : undefined; }, // prettier-ignore
      houses: n => f().houses(n),
      clears: n => f().clears(n),
      goes(id, why, how) {
        const o = f().somebody(+id.slice(5));
        if (!o) return;
        t.s.nodes[o.node].folk -= 1;
        if (why === 'dead') (t.annals.died(id, how), f().killed(f().site[o.node], o.p.id, how));
        else f().goes(o.p.id, KEPT.has(why) ? null : why);
      },
    });
    f().begin(seed, t.day, farms);
    annals(g, t);
  };
  const t = new Trade(set, new Ledger({}), seed, null, 200);
  t.advance(START);
  opens(t);
  for (let d = START + 1; d <= START + days; d++) {
    g.t.advance(d);
    g.farms.life.advance(d);
    if (book) g.t.annals.dawn();
    if (again && d % again === 0) {
      const s = copy({ t: g.t.s, l: g.t.ledger.s, f: g.farms.life.s });
      opens(new Trade(set, new Ledger(s.l), seed, s.t), s.f);
    }
  }
  return g;
};
const YEARS = 2 * 96;
test('on the farms it always adds up, for years, and nothing in it is a number without a line', () => {
  let went = 0;
  for (const seed of [3, 4]) {
    const g = world(seed, YEARS);
    assert.deepEqual(wrongs(g.t.s.annals), []);
    for (const at in g.t.s.annals.at) went += g.t.annals.lines(at).filter(o => o.k === 'went').length;
    const T = new Telling({ book: g.t.s.annals, names: Object.fromEntries(set.nodes.map(n => [n.id, [n.name, n.kind, n.to]])) }); // prettier-ignore
    for (const o of T.all) assert.doesNotMatch(T.line(o, true), /undefined|null|NaN|\[object/);
  }
  assert.ok(went > 5, 'somebody has gone away');
});
test('the world goes the same way with the book and without it, and a game that is opened again goes on writing the same', () => {
  const all = g => JSON.stringify({ t: g.t.s, l: g.t.ledger.s, f: g.farms.life.s }),
    bare = g => { const s = copy({ t: g.t.s, l: g.t.ledger.s, f: g.farms.life.s }); delete s.t.annals; return JSON.stringify(s); }, // prettier-ignore
    one = world(5, 96);
  assert.equal(bare(one), bare(world(5, 96, { book: false })));
  assert.equal(all(one), all(world(5, 96, { again: 7 })));
});
test('nobody has come to an empty farm: what stands in the way is asked of the rule itself', () => {
  const trade = world(3, 0).t;
  const n = trade.set.nodes.find(n => n.kind === 'farm' && !trade.node[n.to].own),
    N = trade.s.nodes[n.id],
    T = trade.s.nodes[n.to];
  assert.equal(trade.untaken(n), null);
  Object.assign(N, { folk: 0, left: trade.day - 5 });
  T.folk = 60;
  T.hunger = 0;
  trade.s.sides[N.side].fear = 0;
  assert.deepEqual(trade.untaken(n), ['too soon']);
  N.left -= 60;
  assert.deepEqual(trade.untaken(n), []);
  trade.s.sides[N.side].fear = 0.5;
  T.hunger = 0.4;
  assert.deepEqual(trade.untaken(n), ['hunger in the town', 'fear in the land']);
  trade.annals.dawn();
  assert.deepEqual(trade.annals.place(n.id).lies.no, { 'hunger in the town': 1, 'fear in the land': 1 });
  // and when somebody lives there again it is written down what it was, most of the time
  for (let i = 0; i < 40; i++) ((trade.s.t += 96), (N.folk = 0), trade.annals.dawn());
  N.folk = 4;
  trade.s.t += 96;
  trade.annals.dawn();
  const w = trade.annals.lines(n.id).findLast(o => o.k === 'waits');
  assert.equal(w.c, 'hunger in the town');
  assert.ok(w.what > 30);
  assert.equal(trade.annals.place(n.id).lies, undefined);
});
test('a burnt farm is a line, and it names the deed', () => {
  const trade = world(4, 0).t;
  const n = trade.set.nodes.find(n => n.kind === 'farm'),
    e = trade.note('burnt', n, { by: trade.sides[0], to: n.id, node: n.to, w: 2 }),
    l = trade.annals.lines(n.id).at(-1);
  assert.deepEqual([l.k, l.c, l.e, l.by], ['land', 'burnt', e.id, trade.sides[0]]);
});
test('every line can be said', () => {
  const { at, A, next } = land();
  at.a = [house(1, ben, ada), house(2, kid)];
  next();
  at.a = [house(1, ben, kid)];
  next();
  const T = new Telling({ book: A.s, names: { a: ['Ashby', 'town', null], b: ['Birch', 'town', null] } });
  for (const o of T.all) assert.doesNotMatch(T.line(o, true), /undefined|null|NaN|\[object/);
});
test('of a household that comes apart on the way, the first to find a home has its number, and the others know where they come from', () => {
  const { at, A, next } = land();
  at.a = [house(1, ben, ada)];
  next();
  A.place('b').now = {};
  at.a = [];
  A.left([ben, ada], 'a', 'homesick');
  next();
  const h = A.lines('a')[0].h;
  at.b = [house(5, ben)];
  next();
  at.a = [house(8, ada)];
  next();
  assert.equal(A.lines('b').find(o => o.k === 'came').h, h);
  const began = A.lines('a').find(o => o.k === 'began');
  assert.notEqual(began.h, h);
  assert.deepEqual(began.from, [h]);
});
test('whoever comes to a town where nobody is kept by name has their number still when they go on', () => {
  const { at, A, next } = land();
  at.a = [house(1, ben)];
  next();
  const [{ h }] = A.lines('a');
  at.a = [];
  A.left([ben], 'a', 'work');
  A.into('a:1', 'far', 'Ben', -3000);
  next();
  const came = A.lines('far').find(o => o.k === 'came');
  assert.equal(came.h, h);
  A.renamed('a:1', 'road:3');
  A.left([['road:3', 'Ben', -3000]], 'far', 'hunger');
  next();
  const went = A.lines('far').find(o => o.k === 'went');
  assert.deepEqual([went.h, went.after], [h, came.n]);
});
test('one of a family who goes on alone from a town begins another household, and those who stay are the old one', () => {
  const { at, A, next } = land();
  at.a = [house(1, ben, ada)];
  next();
  const [{ h }] = A.lines('a');
  at.a = [];
  A.left([ben, ada], 'a', 'raid');
  for (const q of [ben, ada]) A.into(q[0], 'far', q[1], q[2]);
  next();
  A.place('b').now = {};
  A.left([ben], 'far', 'work');
  next();
  assert.ok(!A.lines('far').at(-1).all);
  at.b = [house(5, ben)];
  next();
  const began = A.lines('b').find(o => o.k === 'began');
  assert.deepEqual(began.from, [h]);
  A.left([ada], 'far', 'work');
  next();
  assert.deepEqual([A.lines('far').at(-1).h, A.lines('far').at(-1).all], [h, true]);
});
test('an apprentice who ran away does not carry the number of the master’s house on, also when that house is no more', () => {
  const { at, A, next } = land();
  at.a = [house(1, ben, ada)];
  next();
  const [{ h }] = A.lines('a');
  at.a = [house(1, ben)];
  A.left([ada], 'a', 'ran');
  A.into(ada[0], 'far', ada[1], ada[2]);
  next();
  at.a = [];
  next();
  A.left([ada], 'far', 'work');
  next();
  A.place('b').now = {};
  at.b = [house(5, ada)];
  next();
  const began = A.lines('b').find(o => o.k === 'began');
  assert.notEqual(began.h, h);
  assert.deepEqual(began.from, [h]);
});
