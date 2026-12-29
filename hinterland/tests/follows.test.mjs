// One book of what happens, and what the others make of it (base/follows.js, base/sickness.js); and who steps in when somebody is beaten (js/panic.js).
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { hash } = await import('base/random.js'),
  { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js'),
  { onlooker } = await import('hinterland/js/panic.js');
const set = net(),
  begun = (seed, days) => {
    const t = new Trade(set, new Ledger(), seed);
    t.advance(days);
    return t;
  },
  tells = t => {
    const l = [];
    t.ledger.hears('test', e => l.push(e));
    return l;
  },
  TOWN = 'vale:bridgeend',
  CITY = set.nodes.find(n => n.kind === 'city').id;

test('whoever wants to hear of a kind of deed is told of that and nothing else, once', () => {
  const l = new Ledger(),
    heard = [];
  l.on(['maimed'], e => heard.push(e.to));
  l.on(['maimed'], e => heard.push(e.to));
  l.note('maimed', 1, 0, 0, { to: 'a' });
  l.note('fed', 1, 0, 0, { to: 'b' });
  assert.deepEqual(heard, ['a']);
});
test('a fever goes from town to town with those who travel, takes some of them, and ends', () => {
  const t = begun(4, 80),
    l = tells(t),
    folk = t.s.nodes[CITY].folk;
  t.s.sick = {};
  Object.assign((t.s.sick[CITY] = {}), { n: 0.02, had: 0, day: t.day });
  t.advance(110);
  assert.ok(l.some(e => e.kind === 'sickness' && e.to === CITY));
  assert.ok(l.some(e => e.kind === 'sickness' && e.to !== CITY && e.from), 'and somebody has brought it to another place');
  assert.ok(t.s.nodes[CITY].folk < folk);
  t.advance(200);
  assert.ok(t.sickness.of(CITY) < 0.05, `${t.sickness.of(CITY)}`);
  assert.ok(l.filter(e => e.kind === 'sickness' && e.to === CITY).length < 3, 'whoever has had it does not take it again');
});
test('where many lie ill less is made, the streets are quiet, and carts stay away', () => {
  const t = begun(5, 30);
  t.s.sick = { [CITY]: { n: 0.4, had: 0.2, day: 30 } };
  const l = tells(t);
  t.advance(33);
  assert.ok(t.quiet(CITY) > 0.3);
  assert.ok(t.sickness.hands(CITY) < 0.85);
  assert.ok(l.some(e => e.kind === 'kept away' && e.to === CITY));
});
test('many graves are noticed whoever dug them: by the court, by those who are left, and in the streets', () => {
  const t = begun(6, 30),
    N = t.s.nodes[CITY],
    S = t.s.sides[N.side],
    was = { up: S.uproar, trust: t.courts[N.side].c.trust },
    l = tells(t);
  N.folk -= 120;
  t.advance(31.2);
  assert.ok(l.some(e => e.kind === 'many died' && e.to === CITY && e.n > 100));
  assert.ok(S.uproar > was.up && t.courts[N.side].c.trust < was.trust);
  t.advance(32.1);
  assert.ok(t.quiet(CITY) > 0.6);
});
test('without a wood there is no firewood, and without deer less to eat', () => {
  const lives = land => {
      const t = begun(7, 60);
      if (land) t.land = land;
      const l = tells(t);
      t.advance(100);
      return { t, l };
    },
    a = lives(),
    b = lives({ woods: () => 0, game: () => 0 });
  assert.ok(b.t.s.nodes[TOWN].cold > 0.25 || b.l.some(e => e.kind === 'cold'));
  assert.ok(!a.l.some(e => e.kind === 'cold'));
  for (const kind of ['no game', 'wood gone']) assert.equal(b.l.filter(e => e.kind === kind && e.to === TOWN).length, 1, 'said once');
});
test('a war is felt by those who stay at home', () => {
  const t = begun(3, 30);
  t.s.war || t.declare(...t.sides);
  t.advance(32);
  assert.ok(t.s.nodes[CITY].hush);
  assert.ok(t.quiet(CITY) > 0.2);
});
const street = o => {
  const n = { run: 0, hide: 0, stare: 0, 'step in': 0 };
  for (let i = 0; i < 1000; i++) n[onlooker({ bold: hash(i, 1, 5), kind: hash(i, 2, 5), age: 17 + 50 * hash(i, 3, 5), d: 2 + 16 * hash(i, 4, 5), ...o })]++;
  return n;
};
test('one blow is between two people; whoever goes on hitting somebody who does not hit back has the street on them', () => {
  const once = street({ weak: 0.7 }),
    more = street({ weak: 1, hits: 5 }),
    pile = street({ weak: 1, hits: 5, others: 3 });
  assert.ok(once['step in'] < 60, `${once['step in']}`);
  assert.ok(more['step in'] > 200 && pile['step in'] > more['step in'] + 100, `${more['step in']}, ${pile['step in']}`);
  assert.ok(more.stare > 100, 'and some only look');
});
test('nearly everybody runs from a blade, but not from their own', () => {
  const a = street({ blade: true, dead: true, hits: 2 }),
    kin = street({ blade: true, tie: 1, weak: 1, hits: 2 });
  assert.ok(a['step in'] < 20 && a.run > 600, JSON.stringify(a));
  assert.ok(kin['step in'] > 500, JSON.stringify(kin));
  assert.ok(street({ blade: true, door: 5 }).hide > 300);
  assert.equal(street({ age: 9, hits: 6, others: 3, weak: 1 })['step in'], 0, 'no children');
});
