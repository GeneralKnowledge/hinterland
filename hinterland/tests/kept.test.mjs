// A few things in the wide land that stay the same thing (base/kept.js): every hand is kept with them, nobody knows their past from looking at them, and some are not for sale.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copy } from './hooks.mjs';
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js'),
  { told } = await import('hinterland/js/told.js'),
  { roles } = await import('base/roles.js'),
  set = net();
// two towns whose people are known, three to a house
function land(seed = 1) {
  const t = new Trade(set, new Ledger(), seed);
  t.advance(4);
  const [n, m] = t.set.nodes.filter(n => n.kind === 'town'),
    folk = new Map(Array.from({ length: 12 }, (_, i) => [`test:${i + 1}`, { name: `N${i + 1}`, node: i < 6 ? n.id : m.id, house: Math.floor(i / 3), coin: 9, bread: 5, care: 0.5, bold: 0.6 }])), // prettier-ignore
    at = node => [...folk.keys()].filter(id => folk.get(id).node === node),
    { from } = t.residents;
  t.residents.add('test', { at: node => (node === n.id || node === m.id ? at(node) : null), of: id => folk.get(id) ?? null, kin: id => [...folk.keys()].filter(q => folk.get(q).house === folk.get(id)?.house) }); // prettier-ignore
  t.residents.from = [t.residents.from.at(-1), ...from.filter(f => f !== t.residents.from.at(-1))];
  Object.assign(t.node[m.id], { x: t.node[n.id].x + 900, z: t.node[n.id].z });
  const p = i => ({ id: `test:${i}`, ...folk.get(`test:${i}`) }),
    deeds = [];
  t.ledger.hears('test', e => deeds.push(e));
  return { t, n, m, p, folk, deeds };
}
const days = (t, k) => {
  for (let i = 0; i < k; i++) ((t.s.t += 96), t.kept.dawn());
};

test('a present stays that present: kept, asked after, known again, and every deed says which thing it was', () => {
  const kinds = {};
  for (let seed = 1; seed <= 8; seed++) {
    const { t, p, deeds } = land(seed),
      had = t.purses?.all,
      o = t.kept.add({ what: 'bird', of: p(7), to: p(1), how: 'given', dear: 1 });
    days(t, 500);
    for (const e of deeds.filter(e => e.kept !== undefined)) {
      kinds[e.kind] = (kinds[e.kind] ?? 0) + 1;
      assert.equal(e.kept, o.id);
      const s = told(e, id => t.node[id]?.name ?? id);
      assert.ok(!/undefined|null|NaN/.test(s) && /wooden bird/.test(s), s);
      assert.ok(roles(e).actor.id, e.kind);
      // they ask whoever has it, and hear how it came to them and no more
      if (e.kind === 'knew it again') assert.ok(e.how === undefined || o.hands.some(h => h[4] === e.how));
    }
    assert.deepEqual(o.hands[0].slice(0, 2), ['test:7', 'N7'], 'the first is never forgotten');
    for (let i = 2; i < o.hands.length; i++)
      assert.ok(t.ledger.get(o.hands[i][5]), 'and it went on by a deed');
    assert.equal(t.purses?.all, had);
  }
  assert.ok(kinds['still has it'] > 3 && kinds['would not sell it'] > 0, JSON.stringify(kinds));
});
test('it is somebody else’s when they are dead: of their house, and it says whose it was', () => {
  const { t, p, folk, deeds } = land(3),
    o = t.kept.add({ what: 'cup', of: p(7), to: p(1), how: 'given', dear: 1 });
  t.owns.dawn();
  assert.equal(t.owns.whose(`kept:${o.id}`), 'test:1');
  folk.delete('test:1');
  t.owns.dawn();
  const e = deeds.find(e => e.kind === 'left to them');
  assert.ok(e && ['test:2', 'test:3'].includes(e.by) && e.of === 'N1');
  assert.equal(t.owns.whose(`kept:${o.id}`), e.by);
  t.owns.renamed(e.by, 'farm:9');
  assert.equal(t.owns.whose(`kept:${o.id}`), 'farm:9', 'it goes along under another name');
});
test('who has nothing in the house sells even that, and whoever buys it knows nothing of it', () => {
  let sold = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const { t, p, folk, deeds } = land(seed);
    const o = t.kept.add({ what: 'ring', of: p(7), to: p(1), how: 'given', dear: 1 });
    for (const q of folk.values()) Object.assign(q, { bread: 0, coin: 12 });
    const all = () => [...folk.values()].reduce((n, q) => n + q.coin, 0),
      had = all();
    days(t, 600);
    assert.equal(all(), had, 'no coin is made or lost');
    const e = deeds.find(e => e.kind === 'sold it on');
    if (!e) continue;
    sold++;
    assert.equal(e.dear, 'N7');
    assert.ok(o.hands.some(h => h[4] === 'sold' && h[5] === e.id));
  }
  assert.ok(sold > 1, `${sold} of 10`);
});
test('read back it goes on as it would have', () => {
  const { t, p } = land(2);
  t.kept.add({ what: 'comb', of: p(7), to: p(1), how: 'found' });
  assert.deepEqual(copy(t.s.mementos), t.s.mementos);
});
