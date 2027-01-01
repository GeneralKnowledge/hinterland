// Work for a meal (js/hire.js), with a game that is only as large as they need.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js'),
  { Hire } = await import('hinterland/js/hire.js');

const trade = new Trade(net(), new Ledger(), 3),
  farm = trade.set.nodes.find(n => n.kind === 'farm');
function game() {
  const ledger = new Ledger(),
    said = [],
    kept = {},
    p = { id: 7, name: 'Oda', folk: 1, farm: farm.id },
    g = {
      st: { x: farm.x, z: farm.z, T: 0.2, hp: 0.4, bag: { food: 0 } },
      date: () => g.st.T,
      ledger,
      one: { act: null, play() {} },
      wants: { eats() {} },
      sound: {},
      roads: {
        trade,
        works: {},
        people: { list: [{ p, x: farm.x + 1, z: farm.z }] },
        opinion: () => 0,
        world: { s: { people: { 7: p } }, wrong() {} },
      },
    },
    hire = new Hire(g, { hint: l => said.push(l), all: { of: k => kept[k], put: (k, v) => (kept[k] = v) } });
  return { g, hire, said, ledger };
}
const go = (g, p) => Object.assign(g.st, { x: p.x, z: p.z });

test('a farmer takes a hand, the farm gets the corn and the hand gets a meal', () => {
  const { g, hire, said, ledger } = game();
  const ask = hire.hands(g.st);
  assert.equal(ask.length, 1);
  ask[0].act();
  assert.ok(hire.t);
  const had = trade.s.nodes[farm.id].stock.food ?? 0;
  go(g, hire.at(farm, 4, 0));
  for (let i = 0; i < 8; i++) {
    const cut = hire.hands(g.st).find(h => /row/.test(h.label));
    assert.ok(cut, 'row ' + i);
    cut.act();
  }
  assert.equal(trade.s.nodes[farm.id].stock.food, had + 2);
  assert.equal(ledger.deeds({ kind: 'worked', to: farm.id }).length, 1);
  assert.equal(hire.hands(g.st).length, 0, 'nothing left to cut');
  go(g, hire.pot(farm));
  hire.hands(g.st)[0].act();
  assert.equal(g.st.bag.food, 2);
  assert.equal(g.st.hp, 1);
  assert.equal(hire.t, null);
  assert.ok(said.length >= 3);
  // and not again on the same day
  go(g, farm);
  assert.equal(hire.hands(g.st).length, 0);
});
test('nobody is taken on late in the day, and the soup does not wait for ever', () => {
  const { g, hire } = game();
  g.st.T = 0.58;
  assert.equal(hire.hands(g.st).length, 0);
  g.st.T = 0.2;
  hire.hands(g.st)[0].act();
  hire.update();
  assert.ok(hire.t);
  g.st.T = 1.2;
  hire.update();
  assert.equal(hire.t, null);
});
