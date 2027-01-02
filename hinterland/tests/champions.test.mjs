// Two armies that settle it with one fight (base/champions.js): who would, what it costs, and what becomes of those who looked on.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js');

// Two armies of so many that stand before each other on the first morning of a war.
const field = (seed, n, m, kind = 'host') => {
  const t = new Trade(net(), new Ledger(), seed),
    heard = [],
    [A, B] = t.sides,
    at = t.node[t.set.sides[A].seat];
  t.ledger.hears('test', e => heard.push(e));
  t.advance(1);
  t.declare(A, B);
  const army = (side, n, dx) => t.out(kind, side, { id: at.id, x: at.x + 900 + dx, z: at.z }, { men: Array.from({ length: n }, () => t.man(3, {})), to: at.id, goal: [at.x, at.z] }); // prettier-ignore
  return { t, heard, A, B, a: army(A, n, 0), b: army(B, m, 20) };
};
const agreed = (n, m, seeds = 90) => {
  let k = 0;
  for (let i = 1; i <= seeds; i++) {
    const { t, a, b } = field(i, n, m);
    if (t.fight(a, b).duel) k++;
  }
  return k / seeds;
};

test('armies that are alike agree to it now and then, far stronger ones hardly ever, but it happens', () => {
  const even = agreed(24, 24),
    most = agreed(40, 10);
  assert.ok(even > 0.12 && even < 0.65, `alike: ${even}`);
  assert.ok(most < even / 2, `four to one: ${most}`);
  // a just ruler of a tired city, with somebody nobody has beaten
  let would = 0;
  for (let i = 1; i <= 40; i++) {
    const { t, a, b } = field(i, 40, 10);
    if (t.champions.wants(a, b, 0.95, 0.4) > 0) would++;
  }
  assert.ok(would > 0, 'never');
});

test('one of them dies at most, the losers go home with what they carry, and the one who won is known', () => {
  let n = 0;
  for (let i = 1; n < 6 && i < 60; i++) {
    const { t, heard, a, b } = field(i, 20, 20),
      dead = t.s.dead,
      f = t.fight(a, b);
    if (!f.duel) continue;
    n++;
    f.duel.stake = 'day';
    t.champions.ends(f, a, true);
    const e = heard.find(e => e.kind === 'settled by two');
    assert.equal(t.s.dead - dead, 1);
    assert.equal(a.men.length + b.men.length, 39);
    assert.equal(e.by, a.side);
    assert.equal(e.dead, 1);
    if (heard.some(e => e.kind === 'would not abide by it')) continue;
    assert.ok(!t.s.fights.includes(f) && !a.fight && !b.fight);
    assert.equal(b.homeward, true);
    assert.ok(t.honours.roll(a.side).some(v => v.id === e.mind && v.stood === 1));
    for (let d = 0; d < 12; d++) t.advance(t.day + 0.25);
    assert.ok(!t.s.fights.some(o => o.a === b.id && o.b === a.id), 'they were let go, and set upon');
  }
  assert.ok(n >= 6, `${n}`);
});

test('a war both sides are tired of ends there', () => {
  let war = 0;
  for (let i = 1; war < 3 && i < 40; i++) {
    const { t, heard, a, b } = field(i, 20, 20);
    if (!(t.fight(a, b).duel ?? 0)) continue;
    const f = t.s.fights.at(-1);
    f.duel.stake = 'war';
    t.champions.ends(f, a, true);
    if (heard.some(e => e.kind === 'would not abide by it')) continue;
    war++;
    assert.equal(t.s.war, null);
    const e = heard.find(e => e.kind === 'peace');
    assert.equal(e.won, a.side);
    assert.ok(e.why.includes(heard.find(e => e.kind === 'settled by two').id));
  }
  assert.ok(war >= 3, `${war}`);
});

test('whoever could have won a battle may go back on it, is not believed again, and the battle comes', () => {
  let broke = null;
  for (let i = 1; !broke && i < 60; i++) {
    const { t, heard, a, b } = field(i, 10, 40),
      f = t.fight(a, b);
    f.duel = { a: a.men[0].i, b: b.men[0].i, asked: a.side, stake: 'day' };
    t.champions.ends(f, a, true);
    const e = heard.find(e => e.kind === 'would not abide by it');
    if (e) broke = { t, f, e, a, b };
  }
  assert.ok(broke, 'everybody keeps their word');
  const { t, f, e, b } = broke;
  assert.equal(e.by, b.side);
  assert.ok(t.s.fights.includes(f) && !f.duel);
});

test('who storms a city with fire does not stop to talk', () => {
  for (let i = 1; i < 30; i++) {
    const { t, a, b } = field(i, 24, 24);
    a.duel = false;
    assert.ok(!t.fight(a, b).duel);
  }
});
