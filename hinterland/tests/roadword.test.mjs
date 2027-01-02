// What each town says of the roads (base/roadword.js): nobody knows more than they saw or were told.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
await import('hinterland/js/lands.js');
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { SURE } = await import('base/roadword.js'),
  { net } = await import('hinterland/js/roads.js'),
  begun = seed => new Trade(net(), new Ledger({}), seed, null, 300);

test('what happened on a road is known near by, goes along with the carts, and is less with every telling', () => {
  const t = begun(7),
    [a, b, c, far] = t.set.nodes.filter(n => n.kind !== 'farm' && t.s.nodes[n.id].folk > 5),
    W = t.roadword,
    way = 3;
  for (const N of Object.values(t.s.nodes)) delete N.bad;
  const cart = { from: b.id };
  W.happened(way, a, { id: 77 }, cart);
  assert.ok(W.bad(a.id, way) > 0.3);
  assert.equal(W.bad(b.id, way), 0, 'they are not home yet');
  W.arrives(cart, b.id);
  assert.ok(W.bad(b.id, way) > 0.3);
  assert.equal(W.why(b.id, way), 77);
  const next = { from: b.id };
  W.sets(next);
  W.arrives(next, c.id);
  assert.ok(W.bad(c.id, way) > 0 && W.bad(c.id, way) < W.bad(b.id, way));
  assert.equal(W.bad(far.id, way), 0);
  const was = W.bad(c.id, way);
  W.arrives(next, c.id);
  assert.equal(W.bad(c.id, way), was, 'told twice is not worse');
  for (let i = 0; i < 100; i++) W.dawn();
  assert.equal(t.s.nodes[a.id].bad, undefined);
});

test('each sets out as it is thought there, and a driver of many years thinks little of it', () => {
  const t = begun(7),
    W = t.roadword,
    l = t.set.nodes.filter(n => n.kind !== 'farm');
  for (const N of Object.values(t.s.nodes)) delete N.bad;
  // somewhere there are two ways
  let turned = 0;
  for (const a of l)
    for (const b of l) {
      const r = a !== b && t.route(a.id, b.id);
      if (!r || turned) continue;
      t.s.nodes[a.id].bad = Object.fromEntries(r.map(([i]) => [i, [1.5, 5]]));
      t.known.clear();
      if (t.route(a.id, b.id).map(String).join() !== r.map(String).join()) {
        turned++;
        const back = t
          .route(b.id, a.id)
          .map(([i]) => i)
          .sort();
        assert.deepEqual(back, r.map(([i]) => i).sort(), 'where nobody has told them, they go as ever');
        const young = W.fears(a.id, r, { trips: 0 }),
          old = W.fears(a.id, r, { trips: 20 });
        assert.equal(young.own, young.said);
        assert.ok(Math.abs(young.own - old.own - 20 * SURE) < 1e-9);
      }
      delete t.s.nodes[a.id].bad;
    }
  assert.equal(turned, 1);
});

test('over some years a road is given up in one place and not in another, and some drive all the same', () => {
  const n = {};
  let differs = 0;
  for (let seed = 1; seed <= 16 && !(n['road given up'] && n['drove all the same'] && differs); seed++) {
    const t = begun(seed);
    t.ledger.hears('test', e => (n[e.kind] = (n[e.kind] ?? 0) + 1));
    for (let d = 1; d <= 200; d++) {
      t.advance(300 + d);
      const l = Object.values(t.s.nodes)
        .map(N => N.bad)
        .filter(Boolean);
      if (l.length && l.length < t.set.nodes.length) differs++;
    }
  }
  assert.ok(
    n['road given up'] && n['drove all the same'] && differs,
    JSON.stringify([n['road given up'], n['drove all the same'], differs]),
  );
});
