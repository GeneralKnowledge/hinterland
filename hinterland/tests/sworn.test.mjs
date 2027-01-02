// Sworn brothers (base/sworn.js): whether they come about, keep the road, and whether coin and goods that are left with them are where they say; and how they fight (base/team.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { set, world } from './somebody.mjs';
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { SWORN } = await import('base/sworn.js'),
  { Team } = await import('base/team.js'),
  { told } = await import('hinterland/js/told.js'),
  { roles } = await import('base/roles.js'),
  { hypot, abs } = Math;

// A world that has had such an order for years.
function old(seed, days = 12) {
  const t = world(seed, days),
    W = t.sworn,
    was = W.r;
  t.s.sworn = { list: [], letters: [] };
  let k = 0;
  W.r = () => (k++ ? 0.9 : 0);
  W.dawn();
  W.r = was;
  assert.equal(W.list.length, 1);
  return t;
}
const goods = t => {
    let n = t.s.nodes ? 0 : 1;
    for (const o of t.sworn.list) for (const h of o.houses) for (const k in h.store) n += h.store[k];
    return n;
  },
  finite = (v, at = '') => {
    if (typeof v === 'number') assert.ok(Number.isFinite(v), at);
    else if (v && typeof v === 'object') for (const k in v) finite(v[k], `${at}.${k}`);
  };

test('no coin comes from nowhere or goes there, and every number is one, for a year', () => {
  for (const seed of [3, 8]) {
    const t = old(seed),
      c = t.purses.all,
      from = t.day;
    for (let d = 1; d <= 96; d++) t.advance(from + d);
    assert.ok(abs(t.purses.all - c) < 6, `${seed}: ${t.purses.all - c}`);
    finite(t.s.sworn, 'sworn');
    for (const o of t.sworn.list)
      for (const h of o.houses) assert.ok(h.coin > -1e-6 && Object.values(h.store).every(v => v > -1e-6));
    // a man is in one place only
    const ids = t.sworn.list.flatMap(o => t.sworn.all(o)).map(m => m.i);
    assert.equal(new Set(ids).size, ids.length);
  }
});
test('a game that was saved goes on as if it had not been', () => {
  const a = old(5);
  a.advance(a.day + 15);
  const copy = v => JSON.parse(JSON.stringify(v)),
    b = new Trade(set, new Ledger(copy(a.ledger.s)), 5, copy(a.save())),
    from = Math.floor(a.day);
  for (let d = 1; d <= 20; d++) for (const t of [a, b]) t.advance(from + d);
  assert.deepEqual(JSON.parse(JSON.stringify(b.s.sworn)), JSON.parse(JSON.stringify(a.s.sworn)));
});
test('what is left at one house is had at another, less their part; and nothing of it has been on the road', () => {
  const t = old(4),
    [o] = t.sworn.list,
    [a, b] = o.houses,
    c = t.purses.all;
  b.coin += 200;
  const l = t.sworn.leaves(a.node, 'you', 100);
  assert.ok(l.cut >= 100 * SWORN.cut[0] - 1 && l.cut <= 100 * SWORN.cut[1] + 1, l.cut);
  const due = 100 - l.cut,
    parties = t.s.parties.length;
  assert.equal(t.sworn.pays(l, b.node), due);
  assert.equal(t.sworn.letters.length, 0);
  assert.equal(t.s.parties.length, parties);
  assert.ok(abs(t.purses.all - (c + 200 + 100 - due)) < 1e-6);
  // whoever asks for it where they left it has all of it back
  const back = t.sworn.leaves(a.node, 'you', 40);
  assert.equal(t.sworn.pays(back, a.node), 40);
  // where there is not enough, the rest stays on the letter
  const big = t.sworn.leaves(a.node, 'you', 1000);
  b.coin = 30;
  assert.equal(t.sworn.pays(big, b.node), 30);
  assert.equal(t.sworn.letters[0].n, 970);
  // goods in the same way
  b.store.food = 50;
  const f = t.sworn.leaves(a.node, 'you', 20, { what: 'food' });
  assert.equal(t.sworn.pays(f, b.node), 20 - f.cut);
});
test('what one city has and the other wants goes from hand to hand, and no cart sets out', () => {
  const t = old(4),
    [o] = t.sworn.list,
    [a, b] = o.houses;
  a.coin = 200;
  b.store.wood = 20;
  a.store.wood = 0;
  t.s.nodes[a.node].stock.wood = 60;
  t.s.nodes[b.node].stock.wood = 2;
  const all = () => t.s.nodes[a.node].stock.wood + t.s.nodes[b.node].stock.wood + goods(t),
    was = all(),
    c = t.purses.all,
    own = a.coin + b.coin,
    n = t.sworn.swaps(a.node, b.node, 'wood', 12);
  assert.ok(n > 5);
  assert.ok(abs(all() - was) < 1e-6 && abs(t.purses.all - c) < 1e-6);
  assert.ok(a.coin + b.coin > own, 'they live on the difference');
  assert.ok(a.store.wood >= n - 1e-6 && t.s.nodes[b.node].stock.wood > 7);
});
test('they ride with carts, and what they do is written down', { timeout: 200000 }, () => {
  let some = 0,
    rode = 0;
  for (const seed of [21, 22, 23]) {
    const t = old(seed),
      was = t.sworn.joins.bind(t.sworn);
    t.sworn.joins = (...q) => {
      const n = was(...q);
      if (n) rode++;
      return n;
    };
    t.ledger.hears('test', e => {
      if (e.by === t.sworn.list[0]?.id) some++;
    });
    const from = t.day;
    for (let d = 1; d <= 70; d++) t.advance(from + d);
  }
  assert.ok(rode > 2, `rode with ${rode}`);
  assert.ok(some > 0);
});
test('every deed of theirs can be told, and says who was what', () => {
  const n = { id: 'hartholm' },
    o = 'o1',
    name = id => ({ o1: 'the Brothers of the Sun', hartholm: 'Hartholm', meridian: 'Meridian', free: 'Hartholm' })[id] ?? 'Aldan',
    all = [
      { kind: 'took a vow', by: n.id, to: o, name: 'Ada', what: name(o), n: 4, god: 'sun' },
      { kind: 'joined the order', by: n.id, to: o, name: 'Ada', what: name(o), n: 4 },
      { kind: 'was given the cloak', by: n.id, to: o, name: 'Ada', what: name(o) },
      { kind: 'leads the order now', by: o, name: name(o), head: 'Ada', soul: 7 },
      { kind: 'opened a house', by: o, name: name(o), node: n.id },
      { kind: 'carried the coin', by: o, name: name(o), node: n.id, to: 'meridian', n: 50, k: 4 },
      { kind: 'sold without a cart', by: o, name: name(o), node: n.id, from: 'meridian', goods: ['wood'], n: 9 },
      { kind: 'left coin with them', by: o, name: name(o), of: 'you', node: n.id, what: 'coin', n: 9 },
      { kind: 'paid on a letter', by: o, name: name(o), of: 'you', node: n.id, from: 'meridian', what: 'coin', n: 9 },
      { kind: 'paid on a letter', by: o, name: name(o), of: 'meridian', node: n.id, from: n.id, n: 9, lost: true },
      { kind: 'lent to the crown', by: o, name: name(o), to: 'free', who: 'Edda', node: n.id, n: 80 },
      { kind: 'the crown paid them back', by: o, name: name(o), to: 'free', who: 'Edda', node: n.id },
      { kind: 'the order was seized', by: 'free', to: o, name: 'Edda', what: name(o), node: n.id, n: 80 },
      { kind: 'the order is no more', by: o, to: o, name: name(o) },
      { kind: 'a letter is worth nothing', by: o, name: name(o), of: 'you', n: 80 },
      { kind: 'took to the road they had kept', by: 'g1', name: 'Ada', of: name(o), n: 4 },
    ]; // prettier-ignore
  for (const e of all) {
    const s = told({ id: 1, day: 3, ...e }, name);
    assert.ok(
      !/undefined|null|NaN|\[object/.test(s) && s.length > 20 && !s.startsWith(e.kind),
      `${e.kind}: ${s}`,
    );
    const r = roles(e);
    assert.ok(r.actor || r.hit, e.kind);
  }
});

// ---- the way they fight: where each wants to be, without anything that is drawn
function fight(us, them) {
  const fray = new Map(),
    T = new Team({ fray });
  us.forEach(([x, z], i) => fray.set(i, { x, z, mode: 'fight', foe: 10 + (i % them.length) }));
  them.forEach(([x, z], i) => fray.set(10 + i, { x, z, mode: 'fight', foe: i % us.length }));
  for (let i = 0; i < us.length; i++) T.joins(fray.get(i), 'o1');
  const step = n => {
    for (let k = 0; k < n; k++)
      for (let i = 0; i < us.length; i++) {
        const f = fray.get(i);
        if (f.mode !== 'fight') continue;
        const to = f.lead(f, null, fray.get(f.foe));
        f.free = !to;
        if (!to) continue;
        const l = hypot(to.x - f.x, to.z - f.z) || 1,
          v = Math.min(to.v, l * 30) / 30;
        ((f.x += ((to.x - f.x) / l) * v), (f.z += ((to.z - f.z) / l) * v));
      }
  };
  return { fray, step, us: us.map((_, i) => fray.get(i)) };
}
test('scattered brothers come together in one line with their shields up, and walk at the others', () => {
  const F = fight([[-9, 0], [-3, 3], [1, -2], [5, 2], [9, 0]], [[0, 30], [3, 30], [-3, 30]]); // prettier-ignore
  F.step(150);
  const z = F.us.map(f => f.z),
    x = F.us.map(f => f.x).sort((a, b) => a - b);
  assert.ok(Math.max(...z) - Math.min(...z) < 0.9, `one line: ${z}`);
  for (let i = 1; i < 5; i++)
    assert.ok(x[i] - x[i - 1] > 0.6 && x[i] - x[i - 1] < 1.5, `shoulder to shoulder: ${x}`);
  assert.ok(F.us.every(f => f.ward?.shield));
  const was = z[0];
  F.step(60);
  assert.ok(F.us[0].z > was + 0.8, 'they go forward');
});
test('two go for the same one, nobody runs after somebody far away, and whoever is down is not alone', () => {
  const F = fight([[-0.5, 0], [0.5, 0], [1.5, 0]], [[0, 2], [14, 3]]); // prettier-ignore
  F.step(1);
  assert.deepEqual(F.us.slice(0, 2).map(f => f.foe), [10, 10]); // prettier-ignore
  F.step(90);
  assert.ok(
    F.us.every(f => f.x < 6),
    'none has left the others',
  );
  const G = fight([[0, 0], [4, 0], [5, 0]], [[0, 9], [3, 12]]); // prettier-ignore
  G.us[0].mode = 'down';
  G.step(60);
  assert.ok(
    G.us.slice(1).some(f => hypot(f.x - G.us[0].x, f.z - G.us[0].z) < 1.3),
    'somebody stands over him',
  );
});
