// Messenger birds (base/pigeons.js), with nobody watching.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js');

const set = net(),
  all = (t, side) => {
    const seat = t.lofts[side].node;
    return [
      ...t.lofts[side].s.birds,
      ...t.lofts[side].s.air.map(e => e.bird),
      ...Object.values(t.s.nodes).flatMap(n => n.birds ?? []),
      ...t.s.parties.flatMap(p => p.birds ?? []),
    ].filter(b => b.to === seat);
  };

test('two years: birds are carried out, come home with news, some are lost, none is in two places', () => {
  let flown = 0,
    lost = 0,
    early = 0;
  for (const seed of [1, 2, 3]) {
    const t = new Trade(set, new Ledger(), seed);
    t.onBird = e => (e.lost === undefined ? flown++ : lost++, (early += e.there - e.out < 0.4));
    for (let d = 1; d <= 192; d++) {
      t.advance(d);
      for (const side of t.sides) {
        const l = all(t, side).map(b => b.id);
        assert.equal(new Set(l).size, l.length);
        assert.ok(t.lofts[side].s.birds.length <= 24);
      }
    }
    assert.ok(
      Object.values(t.s.nodes).some(n => n.birds?.length),
      'some wait in the towns',
    );
  }
  if (process.env.TELL) console.log({ flown, lost, early });
  assert.ok(flown > 5 && lost > 0 && lost < flown, `${flown} came, ${lost} were lost`);
  assert.equal(early, flown + lost);
});

test('a cart is robbed: with a bird the city knows within the hour, and not if somebody shoots it', () => {
  for (const shoots of [false, true]) {
    const t = new Trade(set, new Ledger(), 5);
    t.advance(3);
    const L = t.lofts.throne,
      p = t.cart('throne', 900, 900);
    p.men[0].hp = 1;
    p.birds = [L.s.birds.pop()];
    L.r = () => 0.99; // nothing goes wrong
    assert.equal(t.heat('throne'), 0);
    t.crime('throne', 'you', p.x, p.z, 1, p);
    assert.ok(!p.news?.length, 'nobody needs to bring it');
    const e = L.s.air[0];
    assert.equal(t.heat('throne'), 0, 'not yet');
    if (shoots) {
      L.shot(e);
      assert.equal(p.news.length, 1, 'now they have to');
    }
    t.advance(e.there + 0.1);
    assert.equal(t.heat('throne') > 0, !shoots);
    assert.ok(L.s.log.some(l => l.what === (shoots ? 'lost' : 'news') && l.bird === e.bird.name));
  }
});

test('an army is seen from a place that has a bird: they stand ready', () => {
  const t = new Trade(set, new Ledger(), 5);
  t.advance(3);
  const L = t.lofts.throne,
    n = set.nodes.find(n => n.kind === 'town' && t.s.nodes[n.id].side === 'throne'),
    N = t.s.nodes[n.id];
  N.birds = [L.s.birds.pop()];
  L.r = () => 0.99;
  t.s.parties.push({ id: 9e5, kind: 'host', side: 'free', to: n.id, x: n.x + 100, z: n.z, men: [] });
  L.step();
  t.s.parties.pop();
  assert.equal(N.birds.length, 0);
  t.advance(L.s.air[0].there + 0.05);
  // they are told at once where no bird knows the way there, and by letter where one does
  const { post } = L;
  assert.ok(
    t.day - N.warned < 0.2 || [...post.s.desk, ...post.s.log].some(l => l.kind === 'watch' && l.to === n.id),
  );
  assert.ok(L.s.log.some(l => l.what === 'host'));
});
