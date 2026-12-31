// What befalls people who live in the wild (base/troubles.js), with nobody there to help them.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wrong, copy } from './hooks.mjs';
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js'),
  { told } = await import('hinterland/js/told.js');
const set = net(),
  begun = (seed, days = 0) => {
    const t = new Trade(set, new Ledger(), seed);
    t.advance(days);
    return t;
  },
  // A band with nothing on its mind, the largest that such a trouble can befall, and the trouble. Not every band has a house near enough, nor
  // every world such a band: then the next world is taken.
  given = (seed, kind, f) => {
    const t = begun(seed, 30),
      T = t.bands.troubles;
    for (const o of T.list) T.end(o, 'gone');
    for (const b of t.bands.list.toSorted((p, q) => q.men.length - p.men.length)) {
      b.food = b.men.length * 5;
      const o = f ? f(T, b) : T[kind](b);
      if (o) return { t, T, b, o };
    }
    return given(seed + 1, kind, f);
  },
  ends = [];

test('troubles come up, end by themselves, and most of them were nothing much', () => {
  const how = {};
  for (const seed of [1, 2, 3, 4]) {
    const t = begun(seed),
      T = t.bands.troubles;
    T.onEnd = o => {
      ends.push(o);
      how[`${o.kind} ${o.how}`] = (how[`${o.kind} ${o.how}`] ?? 0) + 1;
    };
    for (let d = 1; d <= 250; d++) {
      t.advance(d);
      for (const o of T.list)
        assert.ok(o.over || d - o.day < 14, `${o.kind} ${o.fact} has gone on for ${d - o.day} days`);
      for (const b of t.bands.list)
        for (const m of [...b.men, ...(b.young ?? [])])
          assert.ok(
            !m.out ||
              (m.out === 'war' && b.away) ||
              (m.out === 'raid' && b.raid) ||
              T.list.some(o => o.id === m.out && !o.over),
            `${m.n} is away for nothing`,
          );
    }
    assert.equal(wrong(t.s.bands), null);
  }
  assert.equal(new Set(ends.map(o => o.kind)).size, 6, JSON.stringify(how));
  const lost = ends.filter(o => o.kind === 'lost');
  assert.ok(lost.filter(o => o.fact === 'late').length > lost.length * 0.3, 'late, as a rule');
  assert.ok(how['lost dead'] > 0 && how['lost dead'] < lost.length * 0.3, JSON.stringify(how));
});
test('a saved world goes on with the same troubles', () => {
  const a = begun(3, 70),
    c = new Trade(set, new Ledger(copy(a.ledger.s)), 0, copy(a.s));
  a.advance(110);
  c.advance(110);
  assert.deepEqual(a.s.bands, c.s.bands);
});
test('whoever is held, hurt or gone is away from the fire, and one more or fewer afterwards', () => {
  const { T, b, o } = given(2, 'lost', (T, b) => T.miss(b, b.men[1], 'hurt')),
    n = b.men.length;
  assert.equal(b.men[1].out, o.id);
  T.back(o);
  assert.ok(!b.men[1].out && b.men.length === n && b.own >= 0.45);
  const p = T.miss(b, b.men[1], 'home', b.men[1].from),
    N = T.trade.s.nodes[p.node].folk;
  T.stays(p, 'you');
  assert.equal(b.men.length, n - 1);
  assert.equal(T.trade.s.nodes[p.node].folk, N + 1);
});
test('a band that is fed goes nowhere, one that is expected loses somebody, and one that is not eats', () => {
  const run = f => {
    const r = given(2, 'raid');
    f(r);
    const had = r.b.food;
    for (let d = 1; d < 4 && !r.o.over; d++) r.t.advance(30 + d);
    return { ...r, had };
  };
  assert.equal(run(({ b }) => (b.food = b.men.length * 7)).o.how, 'fed');
  const a = run(({ b, o }) => ((b.food = b.men.length * 0.9), (o.warned = 1)));
  assert.equal(a.o.how, 'caught');
  assert.ok(a.T.of(a.b)?.fact === 'held', 'and that is the next trouble');
  assert.equal(run(({ b, o }) => ((b.food = b.men.length * 0.9), (o.warned = 0))).o.how, 'took');
});
test('a child that strayed comes back, or stays, and a house that looked after it is left alone', () => {
  const { t, T, b, o } = given(2, 'child', (T, b) => {
    b.young = [{ i: 91234, n: 'Pip', age: 7, since: 1 }];
    return T.child(b, 'kept');
  });
  assert.equal(b.young[0].out, o.id);
  assert.ok(T.ask(o));
  T.friends(o, 'you');
  assert.ok(!b.young[0].out);
  b.food = 0;
  assert.equal(T.reasons(b).drive, 0);
  for (let i = 0; i < 5; i++) assert.notEqual(T.raid(b)?.node, o.node);
  const p = T.child(b, 'kept'),
    N = t.s.nodes[p.node].folk;
  T.keeps(p);
  assert.ok(!b.young.length && t.s.nodes[p.node].folk === N + 1);
});
test('two sides can come to terms, and then nothing is stolen for it', () => {
  const { t, T, b, o } = given(2, 'drive'),
    N = t.s.nodes[o.node];
  b.shuns[o.node] = 99;
  N.stock.food = 30;
  const had = b.food;
  T.peace(o, 'you');
  assert.ok(b.food > had && N.stock.food < 30 && !b.shuns[o.node]);
  assert.equal(T.ask(o)?.how ?? 'you', 'you');
});
test('everything that befalls them can be told', () => {
  const t = begun(4, 200);
  for (const e of t.ledger.s.deeds.filter(e =>
    [
      'held',
      'let go',
      'died out there',
      'hides stolen',
      'driven off',
      'stood',
      'terms',
      'child returned',
      'child fetched',
      'child kept',
      'friends',
    ].includes(e.kind),
  ))
    // prettier-ignore
    assert.ok(!told(e, id => id).toLowerCase().startsWith(e.kind + '.'), e.kind);
});
test('a band that found nowhere else to go has not moved', () => {
  const { T, b, o, t } = given(3, 'drive');
  b.moved = t.day + 0.5; // they looked, and there was no glade
  t.advance(Math.floor(t.day) + 1.1);
  assert.notEqual(o.how, 'moved');
});
