// Those who come back from it: who leads, who is given a medal, who commands in the end (base/honours.js); what work does to people (js/mishaps.js), and whoever
// is saved after everybody has given them up (base/wounds.js).
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.document ??= { getElementById: () => true }; // a page is never opened here
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { Wounds } = await import('base/wounds.js'),
  { YEAR } = await import('base/world.js'),
  { net } = await import('hinterland/js/roads.js'),
  { Surgeons } = await import('hinterland/js/surgeons.js'),
  { told } = await import('hinterland/js/told.js');
const copy = o => JSON.parse(JSON.stringify(o)),
  set = net(),
  world = seed => new Trade(set, new Ledger(), seed);

test('whoever led a band that won is known for it, loses a hand, and leads the next one all the same', () => {
  const t = world(3),
    seen = [];
  t.ledger.on(['maimed', 'led to victory', 'honoured'], e => seen.push(e));
  const [a, b] = t.sides,
    S = t.s.sides[a],
    node = t.node[set.sides[a].seat];
  S.men = 900;
  S.arms = 9000;
  for (let i = 0; i < 100; i++) {
    const p = t.fitOut(a, 9, 3, 'patrol', node, { to: node.id, goal: [node.x, node.z] }),
      q = { ...p, id: -1, side: b, men: Array.from({ length: 9 }, () => t.man(1, { hp: 0 })) };
    p.men.forEach((m, k) => (m.hp = k && i % 2 ? 1 : 0.1));
    t.honours.over(p, q, { x: node.x, z: node.z });
    t.drop(p);
    t.s.t += 96;
  }
  const won = seen.filter(e => e.kind === 'led to victory');
  assert.ok(won.length > 10 && won.length < 80, `${won.length} of a hundred are told`);
  assert.ok(won.some(e => e.n > 5), 'the same one again and again'); // prettier-ignore
  assert.ok(seen.some(e => e.kind === 'maimed') && seen.some(e => e.kind === 'honoured'));
  const after = won.find(e => e.what);
  assert.ok(after, 'somebody led again after losing something');
  assert.ok(after.why.every(id => seen.find(e => e.id === id)?.kind === 'maimed'));
  for (const e of seen) assert.ok(!/undefined|null/.test(told(e, id => t.node[id]?.name ?? id)), told(e, id => id)); // prettier-ignore
  assert.ok(t.honours.roll(a).length <= 10);
  assert.deepEqual(copy(t.s), t.s, 'plain data');
});
test('one from the ranks may command the guard, brings along what is written of them, and goes to war themselves', () => {
  const t = world(4),
    [a] = t.sides,
    S = t.s.sides[a],
    C = t.court(a);
  S.roll = [{ id: 'man:77', n: 'Oswin', born: t.day - 40 * YEAR, won: 9, fought: 12, lost: [{ what: 'arm', side: 1, day: 1 }], medals: [{ day: 1 }], knows: 1 }]; // prettier-ignore
  t.lives.maimed('man:77', { what: 'arm', side: 1, how: 'a blade' });
  let p = null;
  for (let i = 0; i < 50 && !p; i++) p = t.honours.raises(C);
  assert.equal(p.name, 'Oswin');
  if (S.commander) C.dies(C.who(S.commander.id));
  C.appoint('guard', p.id, 'ranks');
  assert.equal(S.commander.ranks, 'man:77');
  assert.equal(t.lives.lost(C.mind(p))[0].what, 'arm');
  S.men = 100;
  S.arms = 200;
  const node = t.node[set.sides[a].seat],
    h = t.fitOut(a, 12, 3, 'host', node, { to: node.id, goal: [node.x, node.z] });
  assert.equal(h.men.find(m => m.chief)?.n, 'Oswin');
  assert.ok(t.honours.skill(h) > 1.1);
});
test('a saved world goes on as it would have', () => {
  const t = world(2);
  t.advance(150);
  const c = new Trade(set, new Ledger(copy(t.ledger.s)), 0, copy(t.s));
  t.advance(190);
  c.advance(190);
  assert.deepEqual(copy(c.s.sides), copy(t.s.sides));
});
test('of the hopeless a few are brought back, by good hands and not by a torn shirt', () => {
  const back = skill => {
    let alive = 0,
      wonders = 0;
    for (let i = 0; i < 300; i++) {
      const w = new Wounds(),
        s = {};
      w.keeps(s, p => p.id);
      w.add({ id: 'x' + i * 37 }, 'belly', 1, 'cut');
      w.day = 2;
      if (w.tends('x' + i * 37, skill).some(d => d.wonder)) wonders++;
      for (w.day = 4; w.day < 60; w.day += 4) w.passes();
      if (s.of['x' + i * 37] || w.day >= 60) alive += s.of['x' + i * 37]?.dead ? 0 : 1;
    }
    return { alive, wonders };
  };
  assert.equal(back(0.3).wonders, 0);
  const { wonders } = back(0.85);
  assert.ok(wonders > 5 && wonders < 110, `${wonders} of 300`);
});
test('the mill takes somebody now and then, the arm comes off, and they live on for forty years', () => {
  const t = world(5),
    people = Object.fromEntries(
      Array.from({ length: 40 }, (_, i) => [i, { id: i, name: 'M' + i, job: 'miller', seat: `m${i}/0`, spot: [100 * i, 0] }]), // prettier-ignore
    ),
    gone = [],
    g = { roads: { trade: t }, date: () => t.day, cities: [], st: { x: 0, z: 0 }, edge: { loners: { world: { s: { people } }, dies: s => ((Object.values(people).find(p => p.seat === s).dead = 1), gone.push(s)) } } }, // prettier-ignore
    s = new Surgeons(g),
    n = {};
  s.best = () => ({ skill: 0.8, name: 'Brand', learns() {} });
  t.ledger.hears('test', e => (n[e.kind] ??= []).push(e));
  for (let d = 0; d < 8 * YEAR; d += 0.5) {
    t.s.t = d * 96;
    s.goes(d);
  }
  assert.ok(n.accident.length > 8 && n.accident.length < 60, `${n.accident.length} in eight years at forty mills`); // prettier-ignore
  assert.ok(n.maimed?.length > 1, 'a limb came off');
  assert.ok(gone.length < n.accident.length / 2, `${gone.length} of ${n.accident.length} died`);
  for (const e of [...n.accident, ...n.maimed]) assert.ok(!/undefined|%/.test(told(e, id => id)), told(e, id => id)); // prettier-ignore
  const one = n.maimed.find(e => !gone.includes(e.mind.slice(6)));
  t.s.t += 40 * YEAR * 96;
  s.goes(Math.round(t.day * 2) / 2);
  assert.ok(s.book.of[one.mind].lost.length, 'and it is still to be seen on them');
  assert.ok(t.lives.lost(one.mind).length);
});
