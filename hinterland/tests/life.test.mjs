// Being a fisherman (js/life/fish.js and seek.js), without a picture.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wrong } from './hooks.mjs';
const { KINDS, stocked, daily, full, shoals, bites, which, netted, worth, count } =
    await import('hinterland/js/life/fish.js'),
  { rng } = await import('base/random.js'),
  { net } = await import('hinterland/js/roads.js'),
  { seek, Ahead } = await import('hinterland/js/life/seek.js');
const at = { x: -700, z: 4400, r: 104 };

test('a lake that is left alone, or fished by a neighbour, stays a lake with fish in it', () => {
  for (const others of [0, 1]) {
    const l = stocked();
    for (let d = 0; d < 400; d++) daily(l, others);
    assert.ok(full(l) > 0.6 && full(l) <= 1, `${others}: ${full(l)}`);
    assert.equal(wrong(l), null);
  }
});
test('it can be emptied, and comes back slowly', () => {
  const l = stocked();
  for (const k in l) l[k] *= 0.1;
  assert.ok(shoals(at, l, 3).length > 0);
  for (let d = 0; d < 5; d++) daily(l);
  assert.ok(full(l) < 0.3);
  for (let d = 0; d < 60; d++) daily(l);
  assert.ok(full(l) > 0.6);
});
test('beside a shoal in the morning something bites within half a minute, and far from one at noon it does not', () => {
  const l = stocked(),
    s = shoals(at, l, 5.08),
    q = s.find(e => e.kind === 'roach');
  assert.ok(bites(q.x, q.z, s, l, 5.08).rate > 1 / 20);
  assert.ok(bites(at.x + 500, at.z, s, l, 5.3).rate < 1 / 60);
  const u = rng(0.3),
    got = {};
  for (let i = 0; i < 400; i++) {
    const k = which(bites(q.x, q.z, [q], l, 5.08).of, u());
    got[k] = (got[k] ?? 0) + 1;
  }
  assert.ok(got.roach > 250);
});
test('nothing comes out of a net that was not in the water', () => {
  const l = stocked(),
    was = count(l),
    { got } = netted(at.x, at.z, 1, shoals(at, l, 5), l, rng(0.7));
  assert.ok(count(got) > 0);
  assert.ok(Math.abs(was - count(l) - count(got)) < 1e-9);
  assert.equal(count(netted(at.x, at.z, 0, [], l, rng(0.7)).got), 0);
});
test('more fish is worth more, hunger pays better, and a glut worse', () => {
  let last = 0;
  for (let n = 1; n < 24; n++) {
    const v = worth({ roach: n });
    assert.ok(v >= last);
    last = v;
  }
  const c = { perch: 8 };
  assert.ok(worth(c, 0.8) > worth(c) && worth(c, 0, 60) < worth(c));
  assert.equal(worth({}), 0);
  // the boat can be paid in the time there is, by whoever goes out every morning of it
  assert.ok(6 * worth({ roach: 5, perch: 3 }, 0, 14) > 36, 'six ordinary mornings');
  assert.ok(Object.keys(KINDS).length === 4);
});
test('of several worlds the best one is taken', async () => {
  let n = 0;
  const seen = [],
    got = await seek({
      set: net(),
      date: 62.09,
      seed: () => ++n,
      most: 4,
      score: (t, book) => {
        const v = book.s.deeds.length;
        seen.push(v);
        return v;
      },
      wait: async () => {},
    });
  assert.equal(got.score, Math.max(...seen));
  assert.equal(got.seed, seen.indexOf(got.score) + 1);
});
test('worlds lived through a little at a time, while somebody still reads, are the same worlds', async () => {
  const set = net(),
    score = (t, book) => book.s.deeds.length + t.s.parties.length / 100;
  let n = 0,
    m = 0;
  const o = { set, date: 62.09, wait: async () => {} },
    ahead = new Ahead({ ...o, seed: () => ++n, most: 3, long: 1e4, slice: 0, scores: { any: score } });
  await ahead.done;
  const { known } = await ahead.for('any'),
    all = [];
  await seek({ ...o, seed: () => ++m, most: 3, score: (...a) => (all.push(score(...a)), all.at(-1)) });
  assert.deepEqual(
    known.map(w => w.score),
    all,
  );
  const got = await seek({ ...o, seed: () => assert.fail('none more is needed'), most: 3, score, known });
  assert.equal(got.score, Math.max(...all));
  assert.equal(got.seen, 3);
});
test('a gang that is sent to a road meets the cart it was sent for, and leaves alone whom it was told to', async () => {
  const { Trade } = await import('base/trade.js'),
    { Ledger } = await import('base/ledger.js'),
    set = net();
  let sent = 0,
    met = 0,
    spared = 0;
  // about 41 in 100 meet it (30 of 72, measured), whatever else goes on, so sixteen were too few to tell that from 30
  for (let seed = 1; seed < 140 && sent < 26; seed++) {
    const t = new Trade(set, new Ledger(), seed, null, 200);
    t.advance(260.09);
    for (const g of t.s.gangs) {
      const [c] = t.passing(g);
      if (!c || g.men.length < 4 || t.s.parties.some(p => p.gang === g.id)) continue;
      const spare = seed % 3 === 0;
      if (spare) g.spares = [c.p.from, c.p.to];
      const p = t.raid(g, c.i, c.m);
      assert.ok(p && !t.raid(g, c.i, c.m));
      let hit = false;
      t.onFight = (f, a, b) => {
        if (a === p && b === c.p) hit = true;
      };
      t.advance(260.09 + (c.in + 60) / 96);
      if (spare) {
        spared++;
        assert.equal(hit, false);
      } else {
        sent++;
        if (hit) met++;
      }
      break;
    }
  }
  assert.ok(sent > 5 && spared > 0 && met > sent * 0.25, `${met} of ${sent}, ${spared} spared`);
});
test('a cartload is worth more where it is wanted, less when much of it comes, and never more than it cost in the same place', async () => {
  const { GOODS, buying, selling, spare } = await import('hinterland/js/life/goods.js'),
    { Trade } = await import('base/trade.js'),
    { Merchant } = await import('hinterland/js/life/merchant.js'),
    set = net();
  let stories = 0;
  // about one world in three has a story for a merchant; twelve were too few to tell that from luck
  for (let seed = 1; seed < 37; seed++) {
    const t = new Trade(set, null, seed, null, 200.09);
    t.advance(260.09);
    if (Merchant.score()(t) > 1) stories++;
    if (seed > 12) continue;
    for (const n of set.nodes)
      for (const k in GOODS) {
        const N = t.s.nodes[n.id],
          much = Math.min(16, spare(n, N, k));
        if (!much) continue;
        const paid = buying(n, N, k, much),
          after = { ...N, stock: { ...N.stock, [k]: N.stock[k] - much } };
        assert.ok(selling(n, after, k, much) <= paid, `${n.name} ${k}`);
        assert.ok(selling(n, N, k, 20) < 2 * selling(n, N, k, 10) + 2);
      }
  }
  assert.ok(stories >= 6, `${stories} of 36 worlds have something for a merchant`);
});
test("a cart of one's own is robbed like any other", async () => {
  const { Trade } = await import('base/trade.js'),
    set = net();
  let robbed = 0,
    tried = 0;
  for (let seed = 1; seed < 80 && tried < 16; seed++) {
    const t = new Trade(set, null, seed, null, 200);
    t.advance(230.1);
    const G = t.s.gangs.find(g => g.men.length > 3 && !t.s.parties.some(p => p.gang === g.id));
    if (!G) continue; // not every world has such a gang by then
    tried++;
    const p = t.cart(t.sides[0], G.x + 300, G.z);
    p.load.wood = 10;
    const q = t.raid(G, 0, 10);
    q.goal = [p.x, p.z];
    t.advance(230.12);
    assert.ok(t.party(p.id) && p.x === G.x + 300, 'it stands where it was put');
    t.advance(230.8);
    if (t.party(p.id)?.load.wood !== 10) robbed++;
  }
  // more often than not, and sixteen carts are not many
  assert.ok(tried > 2 && robbed > tried / 3, `${robbed} of ${tried}`);
});
