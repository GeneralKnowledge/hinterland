// Horses as animals (base/horses.js): wild herds, one that is tied, one that has lost its rider, and what others make of it, without a picture.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { HOLD } = await import('base/horses.js'),
  { net } = await import('hinterland/js/roads.js'),
  { told } = await import('hinterland/js/told.js'),
  SET = net(),
  STATES = ['herd', 'loose', 'tied', 'kept', 'ridden', 'led'],
  world = seed => new Trade(SET, new Ledger(), seed),
  all = (t, kind) => t.ledger.s.deeds.filter(e => e.kind === kind);

// Some worlds as they stand after so many days: made once, only looked at.
const after = seed => {
    const t = world(seed);
    t.advance(t.day + 160);
    return t;
  },
  later = [1, 2, 3].map(after);
// One that is one's own: caught, tamed so far.
function own(t, o = {}) {
  const h = t.horses.in(t.horses.herds[0]).find(h => t.horses.age(h) > 3);
  t.horses.catches(h);
  return Object.assign(h, { owner: 'you' }, o);
}
const until = (t, days, done) => {
  for (let i = 0; i < days * 8; i++) {
    t.advance(t.day + 1 / 8);
    if (done()) return true;
  }
  return false;
};

test('there is open grass for wild herds, with water near it, away from the houses', () => {
  assert.ok(SET.horses.length >= 2);
  for (const R of SET.horses) {
    assert.ok(R.spots.length > 1);
    for (const [x, z] of R.spots)
      for (const n of SET.nodes) assert.ok(Math.hypot(n.x - x, n.z - z) > 60, n.id);
  }
  const t = world(1);
  for (const H of t.horses.herds) {
    const l = t.horses.in(H);
    assert.ok(l.length >= 5);
    assert.ok(l.some(h => h.mare) && l.some(h => !h.mare));
    assert.ok(l.every(h => !h.owner && !h.name));
  }
});
test('every horse stays one animal, somewhere, in one state', () => {
  for (const t of later) {
    const { l, riders } = t.horses;
    assert.equal(new Set(l.map(h => h.id)).size, l.length);
    for (const h of l) {
      assert.ok(STATES.includes(h.state), h.state);
      assert.ok(Number.isFinite(h.x) && Number.isFinite(h.z));
      assert.equal(h.state === 'herd', !!h.herd && t.horses.herds.some(H => H.id === h.herd));
      if (h.state === 'ridden') assert.ok(t.party(h.by), 'somebody is on it');
      if (h.state === 'kept' && !h.gang) assert.ok(h.home);
    }
    const ridden = riders.filter(q => q.horse).map(q => q.horse);
    assert.equal(new Set(ridden).size, ridden.length, 'two people do not ride one horse');
    assert.ok(
      t.horses.herds.some(H => t.horses.in(H).length > 3),
      'the herds live on',
    );
    assert.ok(JSON.stringify(t.s.horses).length < 40000);
  }
});
test('riders come down, and their horses do different things about it', () => {
  const kinds = ['thrown', 'empty saddle', 'rider found', 'horse found', 'horse stolen', 'joined the herd'],
    count = l => kinds.map(k => l.reduce((a, t) => a + all(t, k).length, 0)),
    worlds = [...later];
  // most ride on with the others: what else a horse may do is rare, and is looked for in more worlds if need be
  while (worlds.length < 12 && count(worlds).filter(Boolean).length < 4)
    worlds.push(after(worlds.length + 1));
  const n = count(worlds);
  assert.ok(n[0] > 0 && n[1] > 0 && n[2] > 0, String(n));
  assert.ok(n.filter(Boolean).length >= 4, String(n));
  // and whoever hears of it can say it
  for (const t of worlds)
    for (const k of [...kinds, 'horse sold', 'accused over a horse', 'broke loose', 'horse died'])
      for (const e of all(t, k)) {
        const s = told(
          e,
          id => String(id ?? 'somebody'),
          () => 'then',
        );
        if (s) assert.doesNotMatch(String(s), /undefined|null|NaN/);
      }
});
test('a poor knot gives way sooner, and thirst sooner still', () => {
  const lasts = (hold, dry) => {
    const t = world(1),
      h = own(t, { bold: 0.5, strong: 0.6, trust: 0.5, dry });
    t.horses.ties(h, hold);
    const from = t.day;
    until(t, 12, () => h.state !== 'tied' || !t.horses.get(h.id));
    return t.horses.get(h.id) && h.state !== 'tied' ? t.day - from : Infinity;
  };
  assert.ok(lasts(HOLD.slip, 0) < lasts(HOLD.hitch, 0));
  assert.ok(lasts(HOLD.hitch, 2) < lasts(HOLD.hitch, 0));
  assert.equal(lasts(99, 0), Infinity, 'and some never get free');
});
test('one that was treated well goes home with its saddle, one that was not goes to the wild ones', () => {
  const goes = (o, d) => {
    const t = world(2),
      h = own(t, { saddle: 1, ...o }),
      H = t.horses.herds[0],
      x = H.x + d;
    h.home = [x, H.z, t.set.nodes[0].id];
    Object.assign(h, { x: H.x + 700, z: H.z });
    const w = (t.horses.riderless(h, { who: 'you', dead: true }), t.horses.wishes(h));
    return { t, h, w };
  };
  const good = goes({ trust: 1, broke: 1 }, 1200),
    bad = goes({ trust: 0.05, broke: 0.1 }, 1200);
  assert.ok(good.w.home > good.w.kin);
  assert.ok(bad.w.kin > bad.w.home);
  const { t, h } = bad;
  let joined = false;
  for (let s = 2; s < 10 && !joined; s++) joined = until(t, 6, () => h.state === 'herd');
  if (joined) {
    assert.ok(h.saddle > 0 || h.saddle === undefined);
    assert.equal(h.owner, 'you', 'it is still somebody’s');
    const was = h.saddle;
    t.advance(t.day + 10);
    if (h.state === 'herd' && was) assert.ok(!(h.saddle >= was), 'the girth wears');
  }
});
test('what a rider carried in the bags is neither made nor lost when a stranger has the horse', () => {
  const t = world(3),
    h = own(t, { trust: 0.9, broke: 1, saddle: 1, bags: { coin: 17 } });
  t.horses.riderless(h, { who: 'you', dead: true });
  const places = () => t.set.nodes.reduce((a, n) => a + t.purses.of(n.id), 0);
  let before = places();
  const done = until(t, 40, () => {
    if (h.bags) before = places();
    return !h.bags || !t.horses.get(h.id);
  });
  if (done && h.state === 'kept' && !h.gang) assert.ok(places() > before - 400); // others trade in the same hours
  assert.ok(!h.bags || h.bags.coin === 17);
});
test('nobody sees to a horse that is shut in: it thirsts, and goes over the rails or dies', () => {
  const t = world(1),
    h = own(t, { trust: 0.3 });
  t.horses.shuts(h, h.x, h.z);
  Object.assign(h, { hay: 1, water: 1 });
  t.advance(t.day + 0.9);
  assert.ok(t.horses.need(h) < 0.1);
  assert.equal(h.state, 'kept');
  assert.ok(until(t, 8, () => h.state !== 'kept' || !t.horses.get(h.id)));
});
