// People who belong to a great house (base/bound.js): how a city comes to live off them, and how it ends.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { begun } = await import('./thousands.mjs'),
  { outfit } = await import('base/clothes.js'),
  { KIT } = await import('base/clothes.js'),
  { roles } = await import('base/roles.js'),
  { told } = await import('hinterland/js/told.js');
// A day in which only the courts and the households of the two cities live.
function lives(t, days) {
  const from = Math.floor(t.day);
  for (let d = from + 1; d <= from + days; d++) {
    t.s.t = d * 96;
    for (const s of t.sides) t.court(s).dawn();
    for (const k in t.folk) t.folk[k].goesOn(d);
  }
}
const city = (seed = 1) => {
  const t = begun(seed),
    c = t.court('throne'),
    B = c.bound;
  for (const s of t.sides) Object.assign(t.court(s).bound.s, { old: false });
  lives(t, 1);
  return { t, c, B, T: t.folk[c.seat] };
};
const all = T => Object.values(T.homes).filter(h => T.houses.lives(h) && h.k !== 'street'),
  grownIn = (T, h) => T.id(T.houses.grown(h)[0]);

test('where it was always so, about four in five belong to somebody, and each of them to a house there is', () => {
  const { t, c, B, T } = city();
  Object.assign(B.s, { old: true, law: { by: null, name: null, since: 0 } });
  lives(t, 20);
  assert.ok(B.strict);
  assert.ok(B.share > 0.7 && B.share < 0.9, `${B.share}`);
  const l = all(T);
  for (const h of l) if (h.lord) assert.ok(c.c.houses[h.lord]);
  // one list: what is counted is what is written with the households
  const n = l.filter(h => h.lord).reduce((n, h) => n + h.f.length, 0);
  assert.equal(n, B.s.n.bound);
  // the great houses own most of the land as well
  assert.ok(Object.keys(B.s.land).length > 4);
});

test('no coin is made or lost by it', () => {
  const { t, B } = city();
  Object.assign(B.s, { old: true, law: { by: null, name: null, since: 0 } });
  t.s.sides.throne.court.trust = 0.5;
  const before = t.purses.all;
  B.goes(t.folk[t.court('throne').seat], Math.floor(t.day));
  for (let i = 0; i < 30; i++) B.dawn();
  assert.ok(Math.abs(t.purses.all - before) < 1e-6);
});

test('somebody is bound, bought free, and runs; and everybody they live with', () => {
  const { t, c, B, T } = city(),
    h = all(T).find(h => h.k === 'family' && !h.lord && !T.guards(h) && h.f.length > 1),
    id = grownIn(T, h),
    o = c.houses[0];
  assert.equal(B.lord(id), null);
  assert.ok(B.binds(id, o.id, 'debt'));
  for (const p of h.f) assert.equal(B.lord(T.id(p)), o);
  assert.equal(B.rank(id), 'bound');
  const coin = o.coin,
    price = B.price(h);
  assert.equal(B.buys(id, 'you', price - 1), null);
  assert.ok(B.buys(id, 'you', price));
  assert.equal(o.coin, coin + price);
  assert.equal(B.lord(id), null);
  assert.ok(!B.binds(id, 'nobody'));
  assert.ok(!B.binds('elsewhere:3', o.id));
  // whose house is gone belongs to whoever has the most
  B.binds(id, o.id);
  delete c.c.houses[o.id];
  assert.ok(B.lord(id) && B.lord(id) !== o);
});

test('the one who rules can have it cried, and can end it', () => {
  const { t, B, T } = city(),
    kinds = [];
  t.ledger.hears('test', e => kinds.push(e));
  assert.ok(B.seizes(t.court('throne').houses[0].id, 0.7) > 200);
  assert.ok(!B.strict);
  B.decrees();
  assert.ok(B.strict);
  assert.equal(B.decrees(), null);
  B.ends();
  assert.equal(B.share, 0);
  assert.ok(all(T).every(h => !h.lord && !h.hands));
  for (const k of ['taken for it', 'born to it', 'unbound'])
    assert.ok(
      kinds.some(e => e.kind === k),
      k,
    );
});

test('they stand up: the guard strikes, or it will not and then it is over', () => {
  const ends = new Set();
  for (let seed = 1; seed < 30 && ends.size < 2; seed++) {
    const { t, c, B } = city(seed);
    if (!c.holder('guard')) continue;
    B.seizes(c.houses[0].id, 0.8, { law: true });
    B.s.sour = 1;
    c.c.riot = null;
    for (let i = 0; i < 400 && !B.s.rose; i++) B.dawn();
    if (!B.s.law) continue; // whoever rules has let them go before it came to that
    assert.ok(B.s.rose);
    assert.equal(c.c.riot.over, 'bonds');
    const how = c.soft.calms('guard');
    ends.add(how);
    if (how === 'refused') assert.equal(B.share, 0);
    else assert.ok(B.share > 0.5 && !B.s.rose);
  }
  assert.deepEqual([...ends].sort(), ['dead', 'refused']);
});

test('most cities never come to it, and some do', () => {
  // a greedy court and a just one, with the same people
  const share = (greed, just) => {
    let most = 0;
    for (const seed of [1, 2]) {
      const { t, c, B } = city(seed);
      for (let i = 0; i < 6; i++) {
        for (const p of c.folk) Object.assign(p, { greed, just });
        if (c.S.ruler) Object.assign(c.S.ruler, { greed, just });
        lives(t, 90);
      }
      most = Math.max(most, B.share);
    }
    return most;
  };
  const bad = share(0.95, 0.05),
    good = share(0.1, 0.9);
  assert.ok(good < 0.05, `${good}`);
  assert.ok(bad > 2 * good, `${bad} ${good}`);
});

test('what they have on: undyed, and the forearms in the colour of their house', () => {
  const red = 0x9c3a22;
  for (let id = 1; id < 60; id++) {
    const o = outfit(id, { trade: 'townsman', bound: red });
    assert.equal(o.trim, red);
    assert.equal(o.sleeves, 1);
    assert.ok(o.kit & KIT.rope && !(o.kit & KIT.cloak) && !o.hat);
  }
});

test('every deed can be told, and says who was what in it', () => {
  const { t, B } = city(),
    base = { id: 1, day: 3, to: 'throne', by: 'Bale', name: 'Mara', soul: 'meridian:3', of: 'Bale', n: 3, what: 'the bound', stay: 2, why: [], w: 1 }; // prettier-ignore
  for (const kind of [
    'gave their hands',
    'most are bound',
    'born to it',
    'taken for it',
    'land taken',
    'ran from their lord',
    'fetched back',
    'bought out',
    'unbound',
    'bonds broken',
  ]) {
    const s = told({ ...base, kind }, x => x, '');
    assert.ok(s && !/undefined|null|NaN/.test(s), `${kind}: ${s}`);
    assert.ok(roles({ ...base, kind }));
  }
  assert.ok(t && B);
});

test('they are a people of a kind: well kept for long most of them hold with it, then few run and some stay when they may go', async () => {
  const { WAYS, WORDS, believes, restless, stays, creed } = await import('base/bonds.js');
  assert.deepEqual(WORDS, ['breadfolk', 'the bound']);
  let good = 0.2,
    bad = 0.7;
  for (let d = 0; d < 2000; d++) {
    good = believes(good, { care: 0.8, years: d / 96 });
    bad = believes(bad, { care: 0.2, hungry: 0.5 });
  }
  assert.ok(good > 0.6 && bad < 0.1, `${good} ${bad}`);
  assert.ok(restless(good) < 0.8 && restless(bad) > 1.1);
  for (const w of WORDS) for (let i = 0; i < 1; i += 0.05) { assert.ok(WAYS[w].says.includes(creed(w, 1, i, i))); assert.ok(WAYS[w].doubts.includes(creed(w, 0, i, i))); } // prettier-ignore
  assert.ok(stays(0.9, 0.1) && !stays(0.3, 0.01));
  const { t, c, B, T } = city();
  Object.assign(B.s, { old: true, law: { by: null, name: null, since: 0 } });
  lives(t, 3);
  const n = B.s.n.bound;
  B.s.faith = 0.95;
  const e = B.ends(c.lord ?? { name: 'Bale' });
  assert.ok(e.stay > 0 && e.stay < n / 2, `${e.stay} of ${n}`);
  assert.equal(all(T).filter(h => h.lord).reduce((n, h) => n + h.f.length, 0), e.stay); // prettier-ignore
  assert.ok(!B.strict);
});
