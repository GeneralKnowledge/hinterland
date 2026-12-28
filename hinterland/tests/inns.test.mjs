// The houses beside the road (base/inns.js), where roads meet far from any town (js/crossings.js), with nobody watching.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wrong, copy } from './hooks.mjs';
const { Trade } = await import('base/trade.js'),
  { BEDS, GUARDS } = await import('base/inns.js'),
  { Ledger } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js'),
  { sample, out, water } = await import('hinterland/js/map.js'),
  { swept, FLOORS } = await import('hinterland/js/crossings.js'),
  { YARD } = await import('base/innyard.js');

const set = net(),
  begun = (seed, days = 0) => {
    const t = new Trade(set, new Ledger(), seed);
    t.advance(days);
    return t;
  },
  first = t => [...t.inns.all.values()].find(e => e.at.first);

test('it stands where three roads meet, far from everybody, on level dry ground beside the road', () => {
  assert.ok(set.crossings.length > 0);
  for (const o of set.crossings) {
    assert.ok(new Set(set.roads.flatMap(r => (r.a === o.at ? [r.b] : r.b === o.at ? [r.a] : []))).size > 2);
    for (const n of set.nodes) assert.ok(Math.hypot(n.x - o.x, n.z - o.z) > 400, n.name);
    for (const r of set.roads)
      for (const [x, z] of r.way) assert.ok(Math.hypot(x - o.x, z - o.z) > 24, 'a road through the yard');
    const y = sample(o.x, o.z);
    for (let k = 0; k < 24; k++) {
      const r = k % 2 ? 12 : 23,
        x = o.x + r * Math.cos(k * 0.262),
        z = o.z + r * Math.sin(k * 0.262),
        h = sample(x, z);
      assert.ok(Math.abs(h - y) < 0.5, `${o.id}: ${h - y}`);
      assert.ok(water(x, z) < h - 0.2 && out.hue < 0.3 && swept(x, z));
    }
  }
});
test('two years: it lives off those who come by, and every number is still one', () => {
  for (const seed of [1, 2, 3]) {
    const t = begun(seed, 5),
      e = first(t);
    let guests = 0,
      stops = 0;
    const seen = new Set();
    for (let d = 5; d < 190; d += 0.25) {
      t.advance(d);
      const { w, inn } = e;
      for (const p of t.s.parties)
        if (p.inn && !seen.has(p.id + ' ' + Math.floor(d))) {
          seen.add(p.id + ' ' + Math.floor(d));
          stops++;
          assert.ok(Math.hypot(p.x - e.at.gate[0], p.z - e.at.gate[1]) < 130 || p.inn !== e.at.id);
        }
      if (d % 1 === 0.5) guests += inn.tavern.s.night?.who.length ?? 0;
      for (const k in w.store) assert.ok(w.store[k] >= 0, k);
      for (const k in BEDS) assert.ok(!w.beds || w.beds[k] <= BEDS[k].n);
      assert.equal(w.guards.length, GUARDS);
    }
    assert.equal(wrong(t.s), null);
    assert.ok(e.inn.open && e.w.store.coin > 60, `${e.w.store.coin} coin`);
    assert.ok(stops > 90, `${stops} stops`);
    assert.ok(guests > 500, `${guests} guests`);
    // what is saved goes on as if it had not been
    const a = new Trade(set, new Ledger(copy(t.ledger.s)), 0, copy(t.s));
    a.advance(200);
    t.advance(200);
    assert.equal(JSON.stringify(a.s), JSON.stringify(t.s));
  }
});
test('when nobody comes by any more, first the help goes, then the house, the guards last of all', () => {
  const t = begun(2, 20),
    { w, inn } = first(t);
  t.inns.pass = () => {};
  let alone = null;
  for (let d = 21; d < 320 && inn.open; d++) {
    t.advance(d);
    if (!w.help) alone ??= d;
    assert.equal(w.guards.length, GUARDS);
  }
  assert.equal(inn.open, false);
  assert.ok(alone && alone < w.shut && w.kept < 0.5, `${alone} ${w.shut} ${w.kept}`);
  assert.equal(inn.free('barn'), 0);
  assert.ok(t.ledger.deeds({ kind: 'inn shut' }, 9).length);
  // and when they come again, so does somebody who opens it
  delete t.inns.pass;
  t.advance(t.day + 200);
  assert.ok(first(t).inn.open);
});
test('others open where trade really crosses, and not beside one that is there', () => {
  let n = 0;
  for (const seed of [1, 2, 3, 4]) n += begun(seed, 200).inns.list.length - 1;
  assert.ok(n > 0);
  const t = begun(1);
  assert.equal(t.inns.list.length, 1);
  assert.equal(t.inns.near(0, 0), t.inns.list[0]);
});
test('a bed is paid for, and there are only so many; nobody is attacked in her yard', () => {
  const t = begun(3, 9.6),
    i = first(t).inn,
    purse = { coin: 13 };
  i.w.beds = null;
  const had = i.w.store.coin;
  assert.equal(i.bed('fine', purse), true);
  assert.equal(purse.coin, 3);
  assert.equal(i.w.store.coin, had + BEDS.fine.coin);
  assert.equal(i.bed('fine', { coin: 99 }), false);
  assert.equal(i.bed('bed', purse), false);
  assert.equal(i.bed('barn', purse), true);
  t.advance(60);
  for (const p of t.s.parties) assert.ok(!(p.inn && p.fight));
});
test('the ground is bare under every floor', () => {
  for (const k in YARD) {
    const {
        at: [x, z, a],
        P: { W, D },
      } = YARD[k],
      side = Math.abs(Math.sin(a)) > 0.5;
    assert.deepEqual(FLOORS[k], [x, z, (side ? D : W) / 2, (side ? W : D) / 2], k);
    for (const o of set.crossings) {
      const u = o.hand * x,
        c = Math.cos(o.yaw),
        s = Math.sin(o.yaw);
      sample(o.x + u * c + z * s, o.z - u * s + z * c);
      assert.ok(out.rock > 0.2, `${o.id} ${k}: ${out.rock}`);
    }
  }
});
