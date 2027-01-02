// Those who live on the road (base/pedlars.js), with nobody watching.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wrong, copy } from './hooks.mjs';
const { Trade } = await import('base/trade.js'),
  { KINDS } = await import('base/pedlars.js'),
  { Ledger } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js'),
  { told } = await import('hinterland/js/told.js');
const set = net(),
  say = (...a) => process.env.SAY && console.log(...a);

for (const seed of [1, 2, 3])
  test(`${seed === 1 ? 'two years' : 'a year'} on the road, seed ${seed}`, () => {
    const t = new Trade(set, new Ledger(), seed),
      seen = {},
      visits = {},
      names = new Set(),
      last = new Map(),
      most = { coin: 0 },
      end = seed === 1 ? 192 : 96;
    let days = 0,
      full = 0,
      inn = 0,
      news = 0,
      all = null;
    for (let d = 1; d < end; d += 0.25) {
      t.advance(d);
      const P = t.pedlars;
      for (const r of P.list) {
        names.add(r.id);
        assert.ok(KINDS[r.kind], r.kind);
        assert.ok(!!r.at !== !!r.party || !r.at, 'at a place or on the road');
        assert.ok(r.coin >= 0 && r.stock > -1e-6);
        if (d % 1 === 0.25) seen[r.kind] = (seen[r.kind] ?? 0) + 1;
        most.coin = Math.max(most.coin, r.coin);
        const p = t.party(r.party);
        if (p?.inn) inn++;
        if (r.at && last.get(r.id) !== r.at) visits[r.at] = (visits[r.at] ?? 0) + 1;
        last.set(r.id, r.at);
      }
      if (d % 1 === 0.25) {
        const towns = P.places;
        days += towns.length;
        for (const n of towns) {
          if (P.at(n.id, Math.floor(d)).length) full++;
          if (P.news(n.id)) news++;
        }
      }
      if (d === 3) all = t.purses.all;
    }
    const kinds = Object.keys(seen);
    say(seed, seen, 'visits', Object.values(visits).join(' '), 'a village has one', (full / days).toFixed(2), 'has news', (news / days).toFixed(2), 'at inns', inn, 'people', names.size, 'most coin', most.coin.toFixed(1)); // prettier-ignore
    say(t.pedlars.list.map(r => `${r.name} ${r.kind}${r.was ? ` (was ${r.was})` : ''} ${r.coin.toFixed(1)}c ${r.stock.toFixed(1)}w right ${r.right} wrong ${r.wrong} driven ${r.driven} robbed ${r.robbed} thin ${r.thin} age ${t.pedlars.age(r).toFixed(0)}`).join('\n')); // prettier-ignore
    const deeds = {};
    for (const e of t.ledger.s.deeds) deeds[e.kind] = (deeds[e.kind] ?? 0) + 1;
    say(deeds.stripped, deeds['chased out'], deeds['false cure'], deeds.foretold, 'coin', all, t.purses.all);
    assert.ok(kinds.length >= 4, kinds.join(' '));
    // in a hard year four or five of them are lost within a fortnight, and those who take their place are not all there yet
    assert.ok(t.pedlars.list.length >= 2, 'the road is not empty after two years');
    assert.ok(
      full / days > 0.1 && full / days < 0.6,
      `a village has one of them on ${full / days} of all days`,
    );
    assert.ok(Object.keys(visits).filter(id => t.node[id].kind === 'town').length > 9, 'they get about');
    assert.ok(news > 0 && inn > 0);
    assert.ok(Math.abs(t.purses.all / all - 1) < 0.35, 'coin is not made of nothing');
    assert.equal(wrong(t.s.pedlars), null);
    // and it goes on the same after a save
    const u = new Trade(set, new Ledger(copy(t.ledger.s)), seed, copy(t.s));
    t.advance(end + 6);
    u.advance(end + 6);
    assert.deepEqual(copy(u.s.pedlars), copy(t.s.pedlars));
  });

test('whoever is stopped on the road keeps their life, and whoever sold chalk is driven off when they come back', () => {
  const t = new Trade(set, new Ledger(), 5);
  t.advance(4);
  const P = t.pedlars,
    [r] = P.list,
    home = r.at ?? P.places[0].id;
  t.s.parties = t.s.parties.filter(p => p.id !== r.party);
  Object.assign(r, { kind: 'quack', at: undefined, party: null, coin: 0 });
  const p = t.out('walker', r.side, t.node[home], { to: P.places.find(n => n.id !== home).id, rover: r.id, men: [t.man(0, { i: r.i, n: r.name })], load: { wares: 2 }, coin: 0 }); // prettier-ignore
  r.party = p.id;
  r.had = 8;
  p.stripped = true;
  P.s.out[p.to] = { [r.id]: 3 };
  const { robbed = 0, driven = 0 } = r; // it may have happened to them before
  assert.ok(P.arrive(p));
  assert.equal(r.robbed, robbed + 1);
  assert.equal(r.driven, driven + 1);
  assert.equal(r.goes, Math.floor(t.day) + 1);
  assert.ok(r.shy[r.at] > t.day + 90, 'they know better now');
  assert.ok(t.lives.own(r.i).some(m => m.thing === 'robbers'));
  assert.ok(t.ledger.s.deeds.some(e => e.kind === 'chased out' && e.name === r.name));
  for (const kind of ['chased out', 'false cure', 'foretold', 'stripped']) assert.ok(told({ kind, name: 'Orrek', to: 'a', by: 'b', what: 'quack' }, id => id).includes('Orrek')); // prettier-ignore
  // who is killed is gone, and what they had stays there
  r.coin = 5;
  const had = t.purses.of(r.at);
  P.struck(r, true);
  assert.ok(!P.list.includes(r));
  assert.equal(t.purses.of(r.at), had + 5);
});
