// Being a fisherman (js/life/fish.js and seek.js), without a picture.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wrong } from './hooks.mjs';
const { KINDS, stocked, daily, full, shoals, bites, which, netted, worth, count } =
    await import('hinterland/js/life/fish.js'),
  { rng } = await import('base/random.js'),
  { net } = await import('hinterland/js/roads.js'),
  { seek } = await import('hinterland/js/life/seek.js');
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
test('a gang that is sent to a road meets the cart it was sent for, and leaves alone whom it was told to', async () => {
  const { Trade } = await import('base/trade.js'),
    { Ledger } = await import('base/ledger.js'),
    set = net();
  let sent = 0,
    met = 0,
    spared = 0;
  // about 45 in 100 meet it, whatever else goes on, so it takes more than a handful to see that
  for (let seed = 1; seed < 100 && sent < 16; seed++) {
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
  assert.ok(sent > 5 && spared > 0 && met > sent * 0.3, `${met} of ${sent}, ${spared} spared`);
});
