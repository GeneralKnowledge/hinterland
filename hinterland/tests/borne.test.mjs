// Whoever is hurt on the road is carried to where somebody looks after them (base/borne.js), with nobody watching.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copy } from './hooks.mjs';
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { lies } = await import('base/borne.js'),
  { net } = await import('hinterland/js/roads.js');

const set = net(),
  towns = set.nodes.filter(n => n.kind === 'town'),
  { hypot } = Math;
// One company on the road between two towns, and nothing else going on: no gangs, nobody else about.
function alone(kind, men, hurt, seed = 3) {
  const t = new Trade(set, new Ledger(), seed);
  t.advance(0.02);
  t.s.gangs = [];
  t.s.parties = [];
  t.s.abed = [];
  const a = towns.find(n => towns.some(q => q !== n && t.s.nodes[q.id].side === t.s.nodes[n.id].side && t.route(n.id, q.id))),
    to = towns.find(n => n !== a && t.s.nodes[n.id].side === t.s.nodes[a.id].side && t.route(a.id, n.id)),
    p = t.out(kind, t.s.nodes[a.id].side, a.id, { to: to.id, load: { food: 5 }, men: Array.from({ length: men }, () => t.man(1)) }); // prettier-ignore
  t.advance(0.1);
  for (const m of p.men.slice(0, hurt)) Object.assign(m, { hp: 0.05, down: t.day, bad: 0.2 });
  const notes = [],
    note = t.note.bind(t);
  t.note = (k, ...o) => (notes.push([k, ...o]), note(k, ...o));
  return { t, p, a, to, notes };
}
const over = (t, p, gang = 0) => {
  // robbers who are beaten, or who win
  const g = t.out('gang', 'gang', { id: null, x: p.x, z: p.z }, { men: [t.man(1), t.man(1)] }),
    f = t.fight(p, g);
  for (const m of (gang ? p : g).men) if (!lies(m)) m.hp = gang && m !== p.men.at(-1) ? 0 : gang ? 1.9 : 0;
  return { g, f };
};

test('guards who have won put their hurt on the cart, and he is nursed where they come to', () => {
  const { t, p, notes } = alone('cart', 4, 1),
    { f } = over(t, p),
    hurt = p.men[0];
  t.round(f);
  assert.equal(p.fight, null);
  assert.ok(p.wait >= 3, 'they stop for it');
  assert.equal(p.men.at(-1), hurt, 'whoever leads the cart is somebody who can walk');
  assert.deepEqual(t.borne.share(p).ride, [hurt]);
  assert.equal(t.borne.pace(p, 24), 24, 'a cart goes as fast as before');
  for (let d = t.day; d < 3 && !t.s.abed.length; d += 0.05) t.advance(d);
  assert.equal(t.s.abed[0]?.m, hurt);
  assert.ok(notes.some(n => n[0] === 'carried in' && n[2].name === hurt.n));
  assert.ok(!p.men.includes(hurt));
});
test('two carry somebody nearly as fast as they walk, and never slower than half of it for want of hands', () => {
  const { t, p } = alone('patrol', 7, 1),
    { borne } = t;
  const s = borne.share(p);
  assert.equal(s.carried.length, 1);
  assert.equal(new Set(s.carried[0]).size, 3);
  assert.ok(borne.pace(p, 29) > 0.9 * 29);
  p.men[1].down = p.men[2].down = t.day; // three of them, and four to carry
  assert.equal(borne.share(p).carried.length, 2);
  assert.equal(borne.share(p).rest.length, 1);
  assert.ok(borne.pace(p, 29) > 0.4 * 29);
  for (const m of p.men) assert.ok([...borne.share(p).carried.flat(), ...borne.share(p).rest].includes(m), 'nobody is forgotten'); // prettier-ignore
});
test('a patrol goes to the nearest place with him, and home from there', () => {
  const { t, p } = alone('patrol', 5, 1),
    { f } = over(t, p);
  t.round(f);
  const to = t.node[p.bears];
  assert.ok(to, 'they have somewhere to go');
  for (let d = t.day; d < 4 && t.s.parties.includes(p); d += 0.05) t.advance(d);
  assert.equal(t.s.abed[0]?.at, to.id);
  assert.ok(!t.s.parties.includes(p), 'and they came home');
});
test('whoever had to run comes back for those who lie there, once the robbers have gone', () => {
  const { t, p } = alone('cart', 4, 1),
    hurt = p.men[0],
    { g, f } = over(t, p, 1);
  g.men.push(t.man(4), t.man(4));
  t.round(f);
  const L = t.s.parties.find(q => q.kind === 'left');
  assert.deepEqual(L?.men, [hurt]);
  assert.ok(t.borne.minds(L.x, L.z, p.side), 'the cart is not yet anybody’s to take');
  t.drop(g);
  let back = 0;
  for (let d = t.day; d < 4 && !t.s.abed.length; d += 0.01) {
    t.advance(d);
    back ||= p.men.includes(hurt);
  }
  assert.ok(back, 'they took him with them');
  assert.equal(t.s.abed[0]?.m, hurt);
});
test('somebody who lies there with nobody left is fetched from the nearest place', () => {
  const { t, p } = alone('cart', 1, 1),
    L = t.borne.parts(p, null);
  t.drop(p);
  let two = null;
  for (let d = t.day; d < 3 && !t.s.abed.length; d += 0.02) {
    t.advance(d);
    two ??= t.s.parties.find(q => q.kind === 'helpers');
  }
  assert.equal(two?.count ?? 0, 2);
  assert.equal(t.s.abed[0]?.m.n, L ? t.s.abed[0].m.n : '');
  assert.ok(!t.s.parties.some(q => q.men.some(lies)));
});
test('a year of it: nobody is carried about for ever, most who were not robbers reach a bed, and a save goes on the same', () => {
  const t = new Trade(set, new Ledger(), 1),
    since = new Map();
  let own = 0,
    died = 0;
  t.onDown = p => (own += !p.gang);
  t.onDeath = (p, m) => (died += lies(m) && !p.gang && !p.band);
  for (let d = 0; d < 200; d += 0.1) {
    t.advance(d);
    for (const p of t.s.parties) for (const m of p.men) if (lies(m)) assert.ok(t.day - m.down < 5, `${p.kind} ${t.day - m.down}`); // prettier-ignore
  }
  assert.ok(own > 10, `${own} went down`);
  assert.ok(died < 0.3 * own, `${died} of ${own} died on the road`);
  const two = new Trade(set, new Ledger(copy(t.ledger.s)), 0, copy(t.s));
  t.advance(215);
  two.advance(215);
  assert.equal(JSON.stringify(t.s), JSON.stringify(two.s));
});
test('one with a name in the ranks who dies on the road does not lead the next patrol', () => {
  const t = new Trade(set, new Ledger(), 1);
  t.advance(10);
  Object.assign(t.s, { gangs: [], parties: [], scenes: [] });
  const side = t.sides[0],
    at = t.node[t.set.sides[side].seat],
    S = t.s.sides[side];
  S.roll = [{ id: 'man:1', n: 'Oldgrim', born: t.day - 30 * 96, won: 3, fought: 3, lost: [], medals: [], knows: 0.4 }]; // prettier-ignore
  const p = t.fitOut(side, 6, 3, 'patrol', at, { goal: [at.x + 3000, at.z] }),
    m = p.men.find(m => m.v === 'man:1');
  m.hp = -0.1;
  while (!t.borne.falls(p, m));
  t.advance(t.day + 2.5);
  assert.ok(!(m.hp > 0));
  assert.ok(!S.roll.some(v => v.id === 'man:1'));
});
