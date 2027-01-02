// A holding of one's own on a farm (js/homesteads/holding.js), lived through without a picture: somebody who does what the year asks for lives off it, somebody who does
// not goes short, and the farm goes on when they leave.
import { wrong } from './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { net } = await import('hinterland/js/roads.js'),
  { sites } = await import('hinterland/js/steading.js'),
  { Farms } = await import('hinterland/js/homesteads/life.js'),
  { todo, stroke, own, SEED, STROKES } = await import('hinterland/js/homesteads/holding.js'),
  { price } = await import('hinterland/js/life/goods.js'),
  { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { residents } = await import('hinterland/js/residents.js'),
  { YEAR } = await import('base/world.js');
const set = net(),
  START = 288;
// nth: which of the farms that would do
function world(seed, nth = 0) {
  const t = new Trade(set, new Ledger({}), seed, null, 228),
    f = new Farms(sites, () => t);
  t.advance(START);
  f.begin(seed, START);
  const o = sites.filter(o => !o.estate && t.s.nodes[o.id].folk > 6 && f.s.at[o.id].homes.some(h => h.built >= 1 && h.folk.length > 2 && own(o, h.i).length > 1))[nth], // prettier-ignore
    h = o && f.s.at[o.id].homes.find(h => h.built >= 1 && h.folk.length > 2 && own(o, h.i).length > 1);
  return { t, f, o, h };
}
const step = ({ t, f }, d) => (t.advance(d), f.advance(d));
// works: how much of what there is to do is done each day, in pieces of work. Sells in spring what is not needed for seed.
function lives(w, days, works) {
  const { t, f, o, h } = w,
    at = { sold: 0, cut: 0 };
  for (let d = START + 1; d <= START + days; d++) {
    step(w, d);
    if (!f.s.at[o.id].homes.includes(h)) return { ...at, gone: d };
    for (let i = 0; i < works; i++) {
      const q = todo(o, h, d)[0],
        r = q && stroke(o, h, q.s, d, 0.9, t.s.sky);
      at.cut += r?.got ?? 0;
      if (!r || r.short) break;
    }
    if (works && h.mine.wood < 4) h.mine.wood += 6;
    const spare = Math.floor(h.mine.grain - 8);
    if (spare > 0 && d % 10 === 0) {
      const n = set.nodes.find(n => n.id === o.node.to),
        N = t.s.nodes[n.id];
      let v = 0;
      for (let i = 0; i < spare; i++) v += price(n, N, 'food', i + 1);
      v = t.purses.take(n.id, 0.92 * v);
      h.mine.grain -= spare;
      N.stock.food += spare;
      at.sold += v;
    }
  }
  return at;
}
const other = world(4);

test('whoever digs, sows, weeds and cuts lives off two strips, and whoever does not goes without the coin', () => {
  let lived = 0,
    better = 0;
  // two farms in each of two worlds: how much coin there is for grain differs from one market to the next
  for (const [seed, nth] of [
    [1, 0],
    [1, 1],
    [2, 0],
    [2, 1],
  ]) {
    // prettier-ignore
    const a = world(seed, nth),
      b = world(seed, nth);
    if (!a.o) continue;
    for (const w of [a, b]) w.f.becomes(w.o, w.h);
    const was = a.t.s.nodes[a.o.id].folk,
      busy = lives(a, 2 * YEAR, 5),
      idle = lives(b, 2 * YEAR, 0);
    if (busy.gone || idle.gone) continue; // an army has been there
    assert.ok(was > 0);
    lived++;
    console.log(`world ${seed}, ${a.o.id}: cut ${busy.cut.toFixed(1)}, sold for ${busy.sold.toFixed(1)}, chest ${a.h.coin.toFixed(1)} and owes ${a.h.owes}; idle: chest ${b.h.coin.toFixed(1)}, thin ${b.h.thin.toFixed(2)}, owes ${b.h.owes}`); // prettier-ignore
    assert.ok(busy.cut > 2 * SEED * 2, `it brings more than it takes: ${busy.cut}`);
    better += a.h.coin + busy.sold - b.h.coin; // in some worlds the town has no coin to buy it with
    assert.equal(wrong(a.f.s), null);
  }
  assert.ok(lived > 0 && better > 10 * lived, `${better} coin on ${lived} farms`);
});
test('what is left undone is missing at the harvest', () => {
  const w = other,
    { f, o, h } = w;
  f.becomes(o, h);
  const [s] = own(o, h.i),
    cut = year => {
      // the next time that strip is ripe
      let n = 0;
      for (let d = year; d < year + 3 * YEAR; d++) {
        const q = todo(o, h, d).find(q => q.s.n === s.n && q.s.k === s.k);
        if (q?.work !== 'reap') {
          if (n) break;
          continue;
        }
        const r = stroke(o, h, s, d, 1, 1);
        n += r.got;
      }
      return n;
    },
    key = `${s.k}/${s.n}`;
  h.mine.strips[key] = { soil: 1, sown: 1, care: 1, cut: 0, key: null, n: 0 };
  const all = cut(START);
  h.mine.strips[key] = { soil: 0, sown: 0.5, care: 0, cut: 0, key: null, n: 0 };
  const poor = cut(START);
  assert.ok(all > 14 && poor < all * 0.4, `${all} and ${poor}`);
});
test('whoever leaves is followed by somebody of the house, and alone by nobody, and trade counts one less', () => {
  const w = other,
    { t, f, o, h } = w,
    { p } = h.mine ? { p: h.folk.find(q => q.id === h.mine.who) } : f.becomes(o, h),
    n = t.s.nodes[o.id].folk,
    next = f.leaves(o, h);
  assert.ok(next && h.folk[0] === next && !h.folk.includes(p) && !h.mine);
  assert.equal(t.s.nodes[o.id].folk, n - 1);
  for (let d = START + 1; d < START + 20; d++) step(w, d);
  assert.equal(t.s.nodes[o.id].slack, undefined);
  const o2 = sites.find(q => q !== o && f.freeAt(q)),
    got = f.settlesAt(o2, 'Anna Wold');
  assert.equal(got.h.line, 'Wold');
  assert.ok(got.h.mine.who === got.p.id);
  assert.equal(f.leaves(o2, got.h), null);
  assert.ok(!f.s.at[o2.id].homes.includes(got.h));
});
test('a farm that was given up is one again when somebody settles there, and does not empty under them', () => {
  const w = other,
    { t, f } = w,
    o = sites.find(o => !o.estate && t.s.nodes[o.id].folk > 2);
  t.s.nodes[o.id].folk = 0;
  for (let d = START + 20; d < START + 22; d++) step(w, d);
  if (f.s.at[o.id].homes.length) f.clears(o.id);
  const got = f.settlesAt(o, 'Anna Wold');
  assert.ok(got);
  let most = 0;
  for (let d = START + 22; d < START + 150; d++) {
    step(w, d);
    most = Math.max(most, t.s.nodes[o.id].folk);
    assert.ok(f.s.at[o.id].homes.includes(got.h) || t.s.nodes[o.id].burnt, 'still there');
  }
  assert.equal(got.h.built, 1);
  assert.ok(STROKES > 0);
});
test('soldiers say it once before they burn a farm somebody plays on, and then the house is gone', () => {
  const w = [1, 2, 3, 4, 5, 6].map(world).find(w => w.h),
    { t, f, o, h } = w,
    N = t.s.nodes[o.id],
    side = Object.keys(t.s.sides).find(a => a !== N.side),
    host = () => ({
      kind: 'host',
      side,
      x: o.node.x ?? o.x,
      z: o.node.z ?? o.z,
      load: {},
      stale: { foe: N.side },
    }),
    there = () => f.s.at[o.id].homes.includes(h);
  residents({ st: { bag: {} }, cities: [], farms: { life: f } }, t);
  f.becomes(o, h);
  step(w, START + 1);
  // as many times as it takes one who burns to come by
  for (let i = 0; i < 60 && !N.warned; i++) (delete N.foraged, t.forages(host()));
  assert.ok(N.warned && there(), 'they have said it, and the farm stands');
  assert.equal(N.foraged, N.warned);
  for (let i = 0; i < 60 && there(); i++) (delete N.foraged, t.forages(host()));
  assert.ok(!there(), 'and the next time they do it');
  assert.ok(f.freeAt(o), 'there is ground to begin again on');
});
