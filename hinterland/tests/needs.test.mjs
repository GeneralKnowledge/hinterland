// What people are short of, and what they do about it (base/needs.js, base/folk.js), with nobody there to help them.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wrong } from './hooks.mjs';
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { SMALL, GOODS } = await import('base/needs.js'),
  { net } = await import('hinterland/js/roads.js');

const set = net(),
  world = (seed, days = 20) => {
    const t = new Trade(set, new Ledger(), seed);
    t.advance(days);
    return t;
  },
  // One where somebody is known in the smallest of the villages by then.
  peopled = (seed, days) => {
    for (; ; seed++) {
      const t = world(seed, days);
      if (t.needs.people.at('vale:oxlow').length || seed > 20) return t;
    }
  },
  // A town with two people in it who are nothing to each other, and a shed of one of them.
  pair = (t, holds, n, more) => {
    const F = t.needs.people,
      [p, q] = F.at('vale:oxlow');
    F.tie = () => 0;
    t.needs.s.sheds = [{ id: 9001, node: q.node, who: q.id, holds, n, day: 1, known: {}, ...more }];
    return { F, p, q, o: t.needs.s.sheds[0] };
  };

test('what is short is short in some places and not in others, and not for ever', () => {
  const worlds = [1, 2, 3, 4].map(seed => world(seed, 40)), // one alone may have bad luck with its boats
    towns = set.nodes.filter(n => n.kind === 'town'),
    high = Object.fromEntries(SMALL.map(g => [g, 0])),
    low = { ...high },
    sure = {}; // what comes out of the water or the ground: where it does
  let n = 0;
  for (const [i, t] of worlds.entries())
    for (let d = 40; d <= 200; d += 4) {
      t.advance(d);
      for (const { id } of towns)
        for (const g of SMALL) {
          const v = t.needs.price(id, g) / GOODS[g].coin;
          assert.ok(v > 0.5 && v <= 3, `${g} costs ${v}`);
          if (v > 1.8) high[g]++;
          if (v < 1.1) low[g]++;
          if (v < 1.1) ((sure[g] ??= [])[i] ??= {})[id] = (sure[g][i][id] ?? 0) + 1;
        }
      n += towns.length;
    }
  // a good that only some places have by them is cheap there, and dear a long way off; where that is differs from world to world
  // (milk as well: there it goes by who has cows, and over all the towns it lies close to the line, now above and now below)
  for (const g of SMALL)
    if (GOODS[g].from || g === 'milk')
      assert.ok((sure[g] ?? []).reduce((k, o) => k + Math.max(0, ...Object.values(o ?? {})), 0) > (n / towns.length) * 0.1, `never enough ${g} anywhere`); // prettier-ignore
    else assert.ok(low[g] > n * 0.1, `never enough ${g}`);
  assert.ok(SMALL.filter(g => high[g] > n * 0.1).length >= 5, JSON.stringify(high));
  for (const t of worlds) assert.equal(wrong(t.needs.s), null);
});
test('asks end by themselves, some because somebody else was quicker', () => {
  const how = {};
  for (const seed of [1, 2]) {
    const t = world(seed, 1),
      seen = new Set();
    for (let d = 1; d <= 240; d++) {
      t.advance(d);
      for (const a of t.needs.s.asks) {
        assert.ok(a.who && a.name, 'asked by nobody'); // they may have gone since
        if (!a.over) assert.ok(d - a.day < 16, `${a.kind} has been open for ${d - a.day} days`);
        else if (!seen.has(a.id)) {
          seen.add(a.id);
          how[`${a.kind} ${a.how}`] = (how[`${a.kind} ${a.how}`] ?? 0) + 1;
        }
      }
    }
  }
  for (const k of ['want other', 'want late', 'guard late', 'dear other', 'key other', 'spite other'])
    assert.ok(how[k], `never: ${k} (${JSON.stringify(how)})`);
});
test('grain that is put away is missing in the town, and is there again when the shed is opened', () => {
  const t = world(1, 1),
    { F } = { F: t.needs.people };
  let o;
  for (let d = 2; d < 300 && !o; d++) {
    t.advance(d);
    o = t.needs.s.sheds.find(o => o.holds === 'grain' && o.why === 'price' && !o.over);
  }
  assert.ok(o, 'nobody ever holds any back');
  const before = t.s.nodes[o.node].stock.food,
    { n } = o;
  F.open(o, 'you');
  assert.equal(t.s.nodes[o.node].stock.food, before + n);
  assert.equal(F.person(o.who).gone, 'shame');
});
test('the same person decides otherwise when they have eaten', () => {
  const { F, p, o } = pair(world(4), 'grain', 12, { why: 'price' });
  F.watched = () => 0.4; // whether that world has a hungry guard today is another matter
  p.care = 0.4;
  p.bread = 0;
  assert.equal(F.decide(p, o, true).does, 'take');
  p.bread = 6;
  assert.notEqual(F.decide(p, o, true).does, 'take');
});
test('a guard who has eaten keeps people honest, and one who has gone home does not', () => {
  const { F, p, o } = pair(world(4), 'savings', 20);
  p.care = 0.25;
  p.coin = 12;
  F.s.post[o.node] = { until: 1e6, fed: false };
  assert.equal(F.decide(p, o, true).does, 'take');
  F.s.post[o.node].fed = true;
  assert.equal(F.decide(p, o, true).does, 'leave');
});
test('what is stolen turns up in the shed of whoever stole it, and goes back', () => {
  const t = world(4),
    { F, p, q, o } = pair(t, 'savings', 20);
  F.rob(o, p);
  const loot = t.needs.s.sheds.find(o => o.holds === 'loot');
  assert.deepEqual([loot.who, loot.n, loot.from], [p.id, 20, q.id]);
  const ask = t.needs.s.asks.find(a => a.kind === 'who' && a.who === q.id && a.shed === o.id);
  assert.equal(ask.thief, p.id);
  const had = q.coin;
  assert.equal(F.accuse(o.node, q.name, 'you'), null); // the wrong name
  F.accuse(o.node, p.name, 'you');
  assert.equal(q.coin, had + 20);
  assert.equal(ask.how, 'you');
  assert.ok(p.gone);
});
test('what somebody does with an animal they have found, or could sell, follows from how they are', () => {
  const t = peopled(2, 10),
    F = t.needs.people,
    N = 'vale:oxlow',
    [p] = F.at(N),
    is = (coin, care) => Object.assign(p, { coin, care });
  F.watched = () => 0.4;
  assert.equal(F.finds(is(50, 0.8), N), 'home');
  assert.equal(F.finds(is(1, 0.2), N), 'ransom');
  assert.equal(F.finds(is(1, 0.2), N, { friend: 1 }), 'home', 'not from a friend');
  assert.ok(F.sells(is(1, 0.4)));
  assert.ok(!F.sells(is(1 + 20, 0.4)), 'nobody sells twice who has been paid');
  assert.ok(!F.sells(is(50, 0.1)), 'and nobody who is not in want');
  const lonely = [];
  for (let i = 0; i < 40; i++) lonely.push(F.finds(F.join(N, { coin: 50, care: 0.9 }), N, { pet: true }));
  const n = lonely.filter(d => d === 'keep').length;
  assert.ok(n > 4 && n < 28, `${n} of 40 keep a cat that is not theirs`);
});
test('several things may say what a place makes, and what they say is added up', () => {
  const t = world(2, 5),
    { needs } = t,
    N = 'vale:oxlow',
    days = (f, g) => {
      needs.from('one', f);
      needs.from('two', g);
      for (let d = 0; d < 30; d++) t.advance(Math.floor(t.needs.day) + 1);
      return needs.price(N, 'milk');
    },
    little = days(
      () => ({ milk: 0 }),
      () => ({ milk: 0 }),
    ),
    plenty = days(
      () => ({ milk: 20 }),
      () => ({ milk: 20, stone: 3 }),
    );
  assert.ok(plenty < little, `${plenty} with cows, ${little} without`);
  assert.equal(wrong(needs.s), null);
});
test('a lost animal is asked for until its time is over, and saved like the rest', () => {
  const t = peopled(2, 10),
    [p] = t.needs.people.at('vale:oxlow'),
    a = t.needs.raise('vale:oxlow', 'stray', 7, { animal: 'x', beast: 'goat', pay: 4, seen: {} }, p);
  t.advance(14);
  assert.ok(!a.over);
  t.advance(20);
  assert.equal(a.how, 'late');
  assert.equal(wrong(t.needs.s), null);
});
test('what somebody asks for ends once', () => {
  let ended = 0;
  for (let seed = 1; seed < 5; seed++) {
    const t = new Trade(set, new Ledger(), seed);
    t.advance(4);
    const was = t.needs.end.bind(t.needs);
    t.needs.end = (a, how) => {
      assert.ok(!a.over, `${a.kind} ended as ${a.how}, and again as ${how}`);
      ended++;
      return was(a, how);
    };
    t.advance(60);
  }
  assert.ok(ended > 50);
});
test('what one was given to carry to a farm, which has no stall, is taken by somebody who has come out to the road', async () => {
  globalThis.document ??= { getElementById: () => true }; // no page is opened here
  const { Wants } = await import('hinterland/js/needs.js'),
    t = world(2, 10),
    farm = set.nodes.find(n => n.kind === 'farm'),
    towns = set.nodes.filter(n => n.kind === 'town').values(),
    ask = n => t.needs.turn(null, { dir: 'carry', node: n.id, to: farm.id, good: 'eggs', n: 3 }), // null where enough is asked already
    a = towns.map(ask).find(Boolean),
    st = { x: farm.x, z: farm.z, bag: { coin: 5, goods: {} } },
    task = { stalls: {} },
    w = new Wants({ st, date: () => t.day, roads: { trade: t } }, { all: { of: () => task } });
  w.strays.people = w.troubled.people = () => [];
  assert.ok(a && a.held === 3);
  const there = () => (void w.about, [...w.people()].filter(o => o.role === 'takes'));
  assert.equal(there().length, 0, 'nobody waits for what nobody carries');
  st.bag.goods.eggs = t.needs.hand(a);
  a.toAt = { x: farm.x, z: farm.z, yaw: 0 };
  const [o] = there(),
    said = w.takes(o.a, o),
    before = t.needs.count(farm.id, 'eggs');
  assert.match(said.replies[0][0], /^Hand over 3 eggs/);
  said.replies[0][1]();
  assert.equal(a.how, 'you');
  assert.equal(a.did, 'helped');
  assert.equal(st.bag.coin, 5 + a.pay);
  assert.ok(!st.bag.goods.eggs);
  assert.ok(t.needs.count(farm.id, 'eggs') > before);
  assert.equal(there().length, 0);
});
