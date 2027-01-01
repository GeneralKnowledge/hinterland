// Whose a thing is, and what becomes of it when somebody else has it (base/owns.js).
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Trade } = await import('base/trade.js'),
  { Ledger, whys } = await import('base/ledger.js'),
  { told } = await import('hinterland/js/told.js'),
  { net } = await import('hinterland/js/roads.js');
await import('hinterland/js/lands.js');
const { World } = await import('base/world.js'),
  { Clock } = await import('base/clock.js'),
  { realm } = await import('ashlar/js/realm.js'),
  { Countryfolk } = await import('hinterland/js/countryfolk.js'),
  set = net(),
  name = t => id => t.node[id]?.name ?? 'somewhere';
function begin(seed = 7, day = 300) {
  const trade = new Trade(set, new Ledger({}), seed, null, day - 5),
    C = new Countryfolk({ roads: { trade } }),
    world = new World(realm(0, 1).set, seed, null, day - 130);
  C.joins(world, 'sand:0,1', { list: [], fray: new Map() });
  trade.residents.add('towns', C.residents);
  world.advance(day);
  const clock = new Clock([{ hour: d => trade.advance(d) }, { hour: d => world.advance(d) }]);
  clock.begin(day);
  for (const id in world.s.places)
    if (trade.book('sand:' + id)) world.share(id, () => trade.book('sand:' + id));
  void trade.bands.list; // whoever goes to live with them goes now
  const node = Object.keys(world.books).map(id => 'sand:' + id).find(id => trade.node[id] && trade.residents.at(id)?.length > 6), // prettier-ignore
    l = trade.residents.at(node),
    o = trade.owns,
    deeds = [];
  trade.ledger.hears('test', e => deeds.push(e));
  // only what is in this book, a day at a time, as the morning does it
  let d = trade.day;
  Object.defineProperty(trade, 'day', { get: () => d, configurable: true });
  const goes = (n, until = () => false) => {
    for (let i = 0; i < n && !until(); i++) (d++, o.dawn());
  };
  return { trade, o, node, l, deeds, goes, lives: trade.lives, all: () => l.reduce((n, p) => n + p.coin, 0) };
}
const ENDS = ['let them keep it', 'brought it back', 'gave their word', 'would not give it back'];
const MINE = [
  ...ENDS,
  'asked for it back',
  'asked the wrong one',
  'owned to it',
  'kept their word',
  'broke their word',
];

test('whoever is robbed in a town does something about it, one way or another, and no coin is made or lost', () => {
  const seen = {};
  for (let seed = 1; seed < 9; seed++) {
    const g = begin(seed),
      { o, l, deeds, trade } = g;
    for (let i = 0; i + 1 < l.length && i < 8; i += 2) {
      const [by, to] = [l[i], l[i + 1]],
        n = Math.min(5, Math.floor(to.coin));
      if (n < 1) continue;
      to.coin -= n;
      by.coin += n;
      const e = trade.note('robbed a shed', trade.node[g.node], { node: g.node, by: by.id, name: by.name, to: to.id, of: to.name, what: 'coin', n, quiet: true, w: 0 }); // prettier-ignore
      if (by.gone || to.gone) continue; // gone to the wild that very day
      assert.ok(o.taken({ by: by.id, to: to.id, what: 'coin', n, why: e.id, saw: [to.id] }));
      assert.equal(
        o.taken({ by: by.id, to: to.id, what: 'coin', n, why: e.id }),
        null,
        'one deed is answered once',
      );
    }
    // in some of these towns there is nothing left by then, neither coin nor bread
    const N = trade.s.nodes[g.node];
    if (seed % 2) ((N.coin = 0), (N.stock.food = 0));
    const was = g.all();
    g.goes(60);
    assert.ok(Math.abs(g.all() - was) < 0.01, `${was} and ${g.all()}`);
    for (const e of deeds) {
      seen[e.kind] = (seen[e.kind] ?? 0) + 1;
      const s = told(e, name(trade), '');
      assert.ok(typeof s === 'string' && !/undefined|null|NaN/.test(s), s);
      if (MINE.includes(e.kind)) assert.ok(whys(e).length, `${e.kind} says what it came of`);
    }
    assert.equal(o.book(g.node).s.open.length, 0, 'it comes to an end');
  }
  for (const k of ENDS) assert.ok(seen[k], `${k}: ${JSON.stringify(seen)}`);
  assert.ok(seen['kept their word'] || seen['broke their word'], JSON.stringify(seen));
});
test('somebody who had nothing to do with it can be asked for it, and it may come out', () => {
  const seen = {};
  for (let seed = 1; seed < 30 && !(seen['asked the wrong one'] && seen['owned to it']); seed++) {
    const g = begin(seed),
      [by, to, other] = g.l,
      c = g.o.taken({ by: by.id, to: to.id, what: 'coin', n: 3, why: -seed });
    if (!c) continue;
    Object.assign(c, { thinks: other.id, sure: 0.9, brought: Math.floor(g.trade.day) });
    g.goes(6);
    for (const e of g.deeds) seen[e.kind] = (seen[e.kind] ?? 0) + 1;
    assert.ok(g.lives.feels(other.id, to.id, g.trade.day + 2) <= 0);
  }
  assert.ok(seen['asked the wrong one'] && seen['owned to it'], JSON.stringify(seen));
});
test('a word outlives the one it was given to, and waits for the one who gave it', () => {
  const g = begin(3),
    { o, trade, l } = g,
    [p, q] = l,
    w = o.promises(p, q, { what: 'coin', n: 2, days: 4 }),
    m = { i: 999001 };
  trade.residents.lets(p, m.i, 'wild');
  assert.equal(w.by, m.i, 'it is still theirs, under whatever name they go by');
  g.goes(20);
  assert.equal(o.s.words.length, 1);
  const back = trade.residents.enters(m.i, g.node, { name: p.name });
  assert.equal(w.by, back.id);
  back.coin += 9;
  g.goes(1);
  assert.equal(o.s.words.length, 0);
  assert.equal(g.deeds.at(-1).kind, 'kept their word');
  assert.ok(o.trust(back.id, q.id) > 0.6);
});
test('a horse is somebody’s: when they go away, when they are dead, and when robbers had it', () => {
  const g = begin(5),
    { o, trade, l } = g,
    h = trade.horses.l[0],
    [p] = l,
    n = trade.node[g.node],
    key = `horse:${h.id}`;
  Object.assign(h, { state: 'kept', owner: p.id, home: [n.x, n.z, n.id], gang: undefined, name: 'Brindle' });
  trade.residents.lets(p, 999002, 'wild');
  assert.equal(o.whose(key), 999002);
  const q = trade.residents.enters(999002, g.node, { name: p.name });
  assert.equal(o.whose(key), q.id);
  // robbers have it, and it is still hers
  Object.assign(h, { gang: 'g1', owner: 'g1', was: q.id, home: undefined });
  assert.deepEqual([o.whose(key), o.holds(key)], [q.id, 'g1']);
  trade.note('broken', n, { by: 'x', to: 'g1', name: 'the gang' });
  assert.deepEqual([h.owner, h.home[2], h.gang], [q.id, g.node, undefined]);
  assert.ok(g.deeds.some(e => e.kind === 'horse given back' && e.to === q.id));
  g.goes(1);
  q.dies('illness');
  g.goes(1);
  const now = o.whose(key);
  assert.ok(now !== q.id && (now === `at:${g.node}` || trade.residents.person(now)), String(now));
});
test('whoever is playing is asked for what they have, and it is remembered what they did', () => {
  const g = begin(6),
    { o, l, lives, trade } = g,
    [p, q] = l,
    a = o.taken({ by: 'you', to: p.id, what: 'coin', n: 2, why: -1, saw: [p.id] }),
    b = o.taken({ by: 'you', to: q.id, what: 'coin', n: 2, why: -2, saw: [q.id] }),
    N = trade.s.nodes[g.node],
    was = N.coin;
  assert.ok(lives.feels(p.id, 'you', trade.day + 2) < 0);
  o.returns(a);
  assert.ok(Math.abs(N.coin - was - 2) < 1e-9, 'it is with them again');
  g.goes(20);
  assert.equal(o.s.yours.length, 0);
  assert.ok(g.deeds.some(e => e.kind === 'would not give it back' && e.to === 'you'));
  assert.ok(lives.feels(p.id, 'you', trade.day + 2) > lives.feels(q.id, 'you', trade.day + 2));
  void b;
});
test('what happens to somebody who is away waits for them, and is answered once, however late', () => {
  let n = 0;
  for (let seed = 1; seed < 20 && n < 3; seed++) {
    const g = begin(seed),
      { trade, o, l, deeds } = g,
      [by, to] = l.filter(p => p.free);
    if (!to) continue;
    const b = trade.bands.list.find(b => b.men.length),
      m = trade.bands.fetches(to, 'hungry');
    b.men.push(m);
    const e = trade.note('robbed a shed', trade.node[g.node], { node: g.node, by: by.id, name: by.name, to: m.i, what: 'coin', n: 3, quiet: true, w: 0 }), // prettier-ignore
      lent = trade.note('never paid back', trade.node[g.node], {
        node: g.node,
        to: 'saltwick',
        mind: m.i,
        of: to.name,
        n: 20,
        w: 1,
      });
    assert.ok(!o.taken({ by: by.id, to: m.i, what: 'coin', n: 3, why: e.id, saw: [] }));
    g.goes(300);
    assert.equal(trade.follows.s.waiting.length, 2);
    if (!o.is(by.id)) continue;
    b.men = b.men.filter(x => x !== m);
    const q = trade.bands.back(m);
    assert.equal(trade.follows.s.waiting.length, 0);
    assert.ok(
      o.book(g.node).s.open.some(c => c.why === e.id && c.to === q.id),
      'it is looked into now',
    );
    assert.ok(
      trade.lives.own(q.id).some(x => x.did === 'was not paid back'),
      'they hear of the debt',
    );
    assert.ok(trade.follows.s.answered['never paid back'].includes(lent.id));
    assert.equal(o.taken({ by: by.id, to: q.id, what: 'coin', n: 3, why: e.id }), null, 'once');
    assert.equal(deeds.filter(x => x.kind === 'home after all' && x.who === q.id).length, 1);
    n++;
  }
  assert.ok(n >= 2);
});
test('who has taken the traveller in is known again wherever they live by then, until it has been returned', () => {
  const { o, l, goes } = begin(),
    you = { id: 'you' };
  for (const q of l.slice(0, 7)) o.thanks(you, q, 1);
  o.thanks(you, l[6], 2);
  assert.equal(o.s.words.filter(w => w.by === 'you').length, 6); // the last six, and nobody twice
  assert.equal(o.thanked('you', l[0].id), null);
  goes(60); // nobody waits for it, and nobody is told that a word was broken
  o.renamed(l[3].id, 'elsewhere:1');
  assert.ok(o.thanked('you', 'elsewhere:1') && !o.thanked('you', l[3].id));
  o.thanked('you', 'elsewhere:1', true);
  assert.equal(o.thanked('you', 'elsewhere:1'), null);
  assert.ok(o.thanked('you'));
  assert.ok(!o.s.stood.you);
});
test('somebody who dies out there under another name leaves what they had, and what they owed, to their house', () => {
  let n = 0;
  for (let seed = 1; seed < 30 && n < 3; seed++) {
    const g = begin(seed),
      { o, trade, l } = g,
      p = l.find(p => p.free && l.some(k => k.house === p.house && k.id !== p.id)),
      q = l.find(q => q.house !== p?.house);
    if (!p || !q) continue;
    const h = trade.horses.l[0],
      at = trade.node[g.node],
      house = p.house,
      w = o.promises(p, q, { what: 'coin', n: 2, days: 200 });
    Object.assign(h, {
      state: 'kept',
      owner: p.id,
      home: [at.x, at.z, at.id],
      gang: undefined,
      name: 'Brindle',
    });
    g.goes(1);
    trade.residents.lets(p, 999003, 'wild');
    g.goes(30);
    assert.deepEqual([o.whose(`horse:${h.id}`), w.by], [999003, 999003], 'alive, it is all still theirs');
    delete trade.lives.s.past[999003];
    g.goes(1);
    const heir = o.is(o.whose(`horse:${h.id}`));
    if (!heir) continue; // they were the last
    assert.equal(heir.house, house);
    assert.equal(o.is(w.by)?.house, house);
    assert.ok(g.deeds.some(e => e.kind === 'has it to pay now' && e.who === w.by));
    n++;
  }
  assert.ok(n);
});
test('a debt does not go without a word: nobody left to pay it is a deed, and the lender hears', () => {
  const g = begin(4),
    { o, l } = g,
    w = o.promises(l[0], l[1], { what: 'coin', n: 4, days: 200 });
  w.by = 999004; // nobody the land has ever heard of
  w.from = undefined;
  g.goes(1);
  assert.equal(o.s.words.length, 0);
  const e = g.deeds.at(-1);
  assert.deepEqual([e.kind, e.how, e.mind], ['never to be paid', 'debtor', l[1].id]);
  assert.ok(!/undefined/.test(told(e, name(g.trade), '')));
});
test('who is refused may fetch it themselves, once, and no coin is made', () => {
  let n = 0,
    fetched = 0;
  for (let seed = 1; seed < 40 && !(fetched && n > 3); seed++) {
    const g = begin(seed),
      { o, l, deeds } = g;
    for (let i = 0; i + 1 < Math.min(8, l.length); i += 2)
      o.taken({ by: l[i].id, to: l[i + 1].id, what: 'coin', n: 2, why: -1 - i, saw: [l[i + 1].id] });
    const was = g.all();
    g.goes(90);
    assert.ok(Math.abs(g.all() - was) < 0.01);
    assert.equal(o.s.sore?.length ?? 0, 0, 'and there it ends');
    const no = deeds.filter(e => e.kind === 'would not give it back'),
      took = deeds.filter(e => e.kind === 'fetched it themselves');
    assert.ok(took.length <= no.length);
    n += no.length;
    fetched += took.length;
  }
  assert.ok(fetched, `${n} were refused`);
});
test('what somebody gave their word for is known until it is settled, however much has happened since', () => {
  const g = begin(3),
    { o, l, trade, deeds } = g,
    [p, q] = l,
    w = o.promises(p, q, { what: 'coin', n: 1, days: 30 });
  assert.ok(w.e);
  for (let i = 0; i < 4000; i++) trade.note('a great thing', trade.node[g.node], { node: g.node, w: 2 });
  assert.ok(trade.ledger.get(w.e), 'it stands in the book still');
  assert.ok(trade.ledger.s.deeds.length <= 700);
  g.goes(50, () => !trade.s.owns.words.includes(w) && !trade.s.owns.words.some(x => x.e === w.e));
  const end = deeds.find(e => /their word|never to be paid|has it to pay/.test(e.kind) && whys(e).includes(w.e)); // prettier-ignore
  assert.ok(end, 'and how it ended says what it was about');
  for (let i = 0; i < 1500; i++) trade.note('a great thing', trade.node[g.node], { node: g.node, w: 2 });
  assert.ok(!trade.ledger.get(w.e), 'and then it may be forgotten like anything else');
});
