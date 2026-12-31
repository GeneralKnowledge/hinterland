// What a city gives for somebody, and what comes of it when it is told where they are (base/trade.js), without a picture.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { Trade, price } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js'),
  SET = net();

// A world in which some city wants some gang that is at home, a few weeks in.
function wanted(seed = 1) {
  for (let s = seed; s < seed + 30; s++) {
    const t = new Trade(SET, new Ledger(), s);
    for (let d = t.day + 1, n = 0; n < 60; n++, d++) {
      t.advance(d);
      for (const g of t.s.gangs) {
        const [p] = t.prices(g.id);
        if (p && g.men.length > 3 && !t.s.parties.some(q => q.gang === g.id)) return { t, g, ...p };
      }
    }
  }
}
test('nobody is wanted for nothing, and the price is there to be paid', () => {
  assert.equal(price(0.5), 0);
  assert.ok(price(3) > price(1));
  const { t, g, side, coin } = wanted();
  assert.ok(coin > 0 && coin <= t.purses.of(t.set.sides[side].seat));
  assert.ok(t.ledger.deeds({ kind: 'price set', by: side, to: g.id }, 1).length);
});
test('a city that is told where the fire is goes there', () => {
  const { t, g, side } = wanted(3),
    seen = [];
  t.onFound = (p, o, there) => seen.push([o?.id, there]);
  assert.ok(t.tip(side, g.id, g));
  for (let i = 0; i < 60 && !seen.length; i++) t.advance(t.day + 0.1);
  assert.equal(seen[0]?.[0], g.id);
});
test('and finds cold ashes, if somebody has warned them', () => {
  const { t, g, side } = wanted(5),
    at = { x: g.x, z: g.z },
    seen = [];
  t.onFound = (p, o, there) => seen.push(there);
  assert.ok(t.tip(side, g.id, at));
  assert.ok(t.shift(g));
  const men = g.men.length;
  for (let i = 0; i < 60 && !seen.length; i++) t.advance(t.day + 0.1);
  assert.equal(seen[0], false);
  assert.ok(g.men.length >= men - 1);
});
test('a gang without its boss finds another, or is none', () => {
  const { t, g } = wanted(7),
    boss = g.men.find(m => m.n === g.boss),
    n = g.men.length;
  assert.equal(t.loses(g, boss, 'you'), g);
  assert.equal(g.men.length, n - 1);
  assert.notEqual(g.boss, boss.n);
  assert.ok(t.rejoins(g, boss));
  assert.equal(g.boss, boss.n);
  let gone = null;
  t.onBroken = (o, by, paid) => (gone = { by, paid });
  while (t.gang(g.id)) t.loses(g, g.men[0], 'you');
  assert.equal(gone.by, 'you');
  assert.ok(gone.paid.length);
});
const { Bounties } = await import('hinterland/js/bounties.js');
test('an empty purse pays late, and forgets nothing', () => {
  const t = new Trade(SET, new Ledger(), 3);
  t.advance(1);
  const side = t.sides[0],
    at = t.node[t.set.sides[side].seat],
    st = { x: at.x, z: at.z, bag: { coin: 0, food: 0 }, book: {} };
  let said;
  const B = new Bounties({
      st,
      date: () => t.day,
      ledger: t.ledger,
      roads: { trade: t, world: { wrong() {} } },
      errands: { talk: f => (said = f()) },
    }),
    ask = purse => {
      t.s.nodes[at.id].coin = purse;
      B.board({ side, at }, '');
      said.replies.find(([line]) => /owe you/.test(line))?.[1]();
    };
  B.s.due[side] = 60;
  ask(20);
  const first = st.bag.coin;
  assert.ok(first > 0 && first < 60, `${first}`);
  assert.equal(B.s.due[side], 60 - first);
  ask(5000);
  assert.equal(st.bag.coin, 60);
  ask(5000);
  assert.equal(st.bag.coin, 60, 'and not twice');
});
