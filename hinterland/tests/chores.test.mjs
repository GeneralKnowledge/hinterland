// Household work on the homesteads (js/homesteads/chores.js, dairy.js): washing days, milk and the cheese that is made of it.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { net } = await import('hinterland/js/roads.js'),
  { sites, turn } = await import('hinterland/js/steading.js'),
  { sample, water } = await import('hinterland/js/map.js'),
  { Farms } = await import('hinterland/js/homesteads/life.js'),
  { Days } = await import('hinterland/js/homesteads/days.js'),
  { spots } = await import('hinterland/js/homesteads/spots.js'),
  { seen, brook, linen, milkhouse } = await import('hinterland/js/homesteads/chores.js'),
  { milk, ripe, take, RIPE } = await import('hinterland/js/homesteads/dairy.js'),
  { YEAR } = await import('base/season.js'),
  { AT } = await import('base/housework.js'),
  { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js');
const SECS = 2100,
  farms = () => {
    const t = new Trade(net(), new Ledger({}), 5, null, 200),
      f = new Farms(sites, () => t);
    t.advance(260);
    f.begin(5, 260);
    return f;
  },
  f = farms(),
  days = new Days(f, SECS),
  homes = o => f.s.at[o.id].homes,
  each = sites.flatMap(o => homes(o).map(h => ({ o, h })));

test('most places have room to wash, for a line and for a dairy, and some have running water near', () => {
  const l = sites.map(spots);
  for (const k of ['washing', 'linen', 'dairy']) assert.ok(l.filter(s => s[k]).length >= sites.length * 0.75, k); // prettier-ignore
  const b = sites.map(brook).filter(Boolean);
  assert.ok(b.length >= 2, `${b.length}`);
  for (const { at, l } of b) {
    assert.ok(l.every(p => water(...p) < sample(...p)), 'nobody wades'); // prettier-ignore
    const [x, z] = turn({ x: at[0], z: at[1], yaw: at[2] }, 0, -1.4);
    assert.ok(water(x, z) > sample(x, z) - 0.1, 'the water is before them');
  }
});
test('milk is for the warm half of the year, and only for whoever has animals that give it', () => {
  const give = d => each.reduce((n, { o, h }) => n + milk(o, h, 3 * YEAR + d), 0);
  assert.equal(give(YEAR * 0.9), 0);
  assert.ok(give(YEAR * 0.3) > 20);
  assert.ok(each.some(({ o, h }) => !milk(o, h, 3 * YEAR + 30)));
});
test('cheese is made in summer, is ripe in autumn, is eaten and sold in winter, and never comes from nowhere', () => {
  const g = farms(),
    count = () => sites.reduce((n, o) => n + g.s.at[o.id].homes.reduce((m, h) => m + h.cheese.length, 0), 0);
  let sold = 0;
  g.onCheese = (to, n) => (sold += n);
  g.advance(4 * YEAR + 70);
  const autumn = count();
  g.advance(5 * YEAR + 2);
  const spring = count();
  assert.ok(autumn > 25 && spring < autumn * 0.6, `${autumn} in autumn, ${spring} in spring`);
  assert.ok(sold > 10, `${sold} sold`);
  for (const o of sites)
    for (const h of g.s.at[o.id].homes)
      if (h.cheese.length) assert.ok(h.cheese.every((d, i, l) => !i || d > l[i - 1])); // prettier-ignore
  const h = { cheese: [10, 20] };
  assert.equal(ripe(h, 10 + RIPE), 1);
  assert.ok(take(h, 10 + RIPE) && !take(h, 10 + RIPE));
  assert.deepEqual(h.cheese, [20]);
});
test('on a washing day several come together, what hangs on the line was washed first, and is taken in by whoever hung it up', () => {
  const acts = new Set();
  let most = 0,
    met = 0;
  for (let d = 313; d < 325; d++) {
    f.advance(d);
    for (const o of sites) {
      const all = days.place(o, d),
        H = all.house;
      for (const { l } of all.values()) l.forEach(e => acts.add(e.act).add(e.carry));
      if (!H?.cloths.length) continue;
      const rubs = [...all.values()].flatMap(({ l }) => l.filter(e => e.act === 'rub').map(e => [e.from + e.long / e.speed / SECS, l[l.indexOf(e) + 1].from])); // prettier-ignore
      met += rubs.some((a, i) => rubs.some((b, j) => j > i && a[0] < b[1] && b[0] < a[1]));
      for (const c of H.cloths) assert.ok(c.up < c.down && c.up > 0.1, `${c.up} ${c.down}`);
      for (let p = 0; p < 1; p += 0.05) most = Math.max(most, seen(all, o, homes(o), d, p).cloths.length);
      assert.equal(seen(all, o, homes(o), d, 0.02).cloths.length, 0);
      assert.equal(seen(all, o, homes(o), d, 0.8).cloths.length, 0);
    }
  }
  for (const k of ['stir', 'rub', 'beat', 'wring', 'hang', 'washing', 'pour', 'ladle', 'press', 'salt', 'cheese', 'churn', 'spin']) assert.ok(acts.has(k), `nobody has ${k}`); // prettier-ignore
  assert.ok(most >= 7 && most <= AT.line.n + 7, `${most} on the line`);
  assert.ok(met > 3, `${met} times two at the trough`);
});
test('all of it can be drawn', () => {
  for (const o of sites) {
    const S = { ...seen(days.place(o, 324), o, homes(o), 324, 0.3), cloths: [0, 1, 2, 3, 4, 5, 6, 7, 9], vat: 2, press: true, wash: true }; // prettier-ignore
    for (const b of [linen(o, homes(o), S), spots(o).dairy && milkhouse(o, S)])
      if (b) assert.ok(b.p.length > 100 && b.p.every(Number.isFinite));
  }
});
