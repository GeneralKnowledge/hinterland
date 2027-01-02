// How a city comes by an army, how its orders reach it, and what it does until they come (base/musters.js); a dislike without a war, and those who count nobody
// (base/trade.js, base/bands.js).
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js');

const land = seed => {
  const t = new Trade(net(), new Ledger(), seed),
    heard = [];
  t.ledger.hears('test', e => heard.push(e));
  return { t, heard };
};
const [A, B] = land(1).t.sides;
// Goes on until it holds, an hour at a time; false if it does not within so many days.
const until = (t, days, is) => {
  for (const end = t.day + days; t.day < end;) {
    if (is()) return true;
    t.advance(t.day + 1 / 24);
  }
  return !!is();
};
// Wars in several lands, begun by hand, and what came of them.
const wars = [1, 2, 3, 4].map(seed => {
  const l = land(seed);
  l.t.advance(3);
  l.t.declare(A, B);
  l.began = l.t.day;
  const out = (l.out = []);
  for (let d = 0; d < 80 * 4 && l.t.s.war; d++) {
    l.t.advance(l.t.day + 0.25);
    for (const p of l.t.s.parties) if (!out.includes(p.kind)) out.push(p.kind);
  }
  return l;
});
const all = kind => wars.flatMap(l => l.heard.filter(e => e.kind === kind).map(e => ({ ...e, l })));

test('nobody marches on the day of the war: they are made ready or called together, and that takes days', () => {
  const l = all('marched');
  assert.ok(l.length >= 3, `${l.length}`);
  for (const e of l) {
    const from = e.l.heard.find(o => e.why?.includes(o.id));
    assert.ok(from, 'an army that came of nothing');
    assert.ok(['made ready', 'called the towns'].includes(from.kind), from.kind);
    assert.ok(e.day - from.day >= 1, `${e.day - from.day}`);
  }
});
test('peasants are fetched town by town, and are missed there', () => {
  let was = null,
    t;
  for (let seed = 1; seed < 12 && !was; seed++) {
    t = land(seed).t;
    t.advance(2);
    for (const S of [t.s.sides[A]]) S.men = Math.min(S.men, 20);
    t.declare(A, B);
    if (until(t, 9, () => t.s.parties.some(p => p.kind === 'muster'))) was = t.s.parties.find(p => p.kind === 'muster'); // prettier-ignore
  }
  assert.ok(was, 'nobody was ever called');
  const n = was.men.length;
  assert.ok(n <= 5);
  assert.ok(
    until(t, 5, () => was.men.some(m => m.levy)),
    'nobody came',
  );
  // not all of them have anything to hold yet: whoever comes by now finds them like that
  assert.ok(was.men.filter(m => m.levy).some(m => m.tier < 2));
  // told that it is over, they go home, as many as came
  const from = { ...was.took },
    folk = Object.fromEntries(Object.keys(from).map(k => [k, t.s.nodes[k].folk]));
  t.musters.disbands(was);
  const home = t.s.parties.filter(p => p.kind === 'levy' && p.homeward);
  const back = k =>
    home.filter(p => p.to === k).reduce((a, p) => a + p.men.length, 0) + t.s.nodes[k].folk - folk[k];
  for (const k in from)
    assert.ok(Math.abs(back(k) - from[k]) < 1e-6, `${back(k)} of ${from[k]} are back in ${k}`);
});
test('orders come by somebody on the road, and an army goes on only when they have', () => {
  const sent = all('sent word'),
    on = all('marched on').filter(e => e.why?.length);
  assert.ok(sent.length > 1 && on.length > 0, `${sent.length} ${on.length}`);
  for (const e of on) {
    const why = e.l.heard.find(o => e.why.includes(o.id));
    assert.ok(['sent word', 'marched', 'taken', 'marched on'].includes(why?.kind), why?.kind);
  }
  assert.ok(wars.some(l => l.out.includes('rider')) && wars.some(l => l.out.includes('fetchers')));
});
// An army far from home that stands and waits.
const waiting = () => {
  for (let seed = 1; seed < 20; seed++) {
    const l = land(seed),
      { t } = l;
    t.advance(2);
    t.s.sides[A].men = 60;
    t.s.sides[A].arms = 80;
    t.declare(A, B);
    const to = t.set.nodes.find(n => n.kind === 'town' && t.s.nodes[n.id].side === B && t.route(t.set.sides[A].seat, n.id)), // prettier-ignore
      p = to && t.fitOut(A, 24, 3, 'host', t.node[t.set.sides[A].seat], { to: to.id });
    if (!p) continue;
    Object.assign(p, { x: to.x + 60, z: to.z, px: to.x + 60, pz: to.z, at: to.id });
    t.musters.holds(p, 'waits');
    return { ...l, p, to };
  }
};
test('an army that nobody has told goes on with a war that is over', () => {
  const { t, p, heard } = waiting();
  assert.ok(t.s.parties.some(q => q.kind === 'rider' && q.word?.host === p.id));
  t.s.war = null;
  t.musters.peace(A, B, null, null);
  assert.ok(t.musters.believes(p, B));
  assert.ok(t.s.parties.some(q => q.kind === 'rider' && q.order?.what === 'peace'));
  const until9 = until(t, 12, () => heard.some(e => e.kind === 'heard of the peace') || !t.party(p.id));
  assert.ok(until9);
  if (t.party(p.id)) assert.ok(!t.musters.believes(p, B));
});
test('nobody gets up and goes: those who are out for water are waited for, but not for ever', () => {
  const { t, p, heard } = waiting(),
    two = p.men.splice(-2);
  p.count -= 2;
  const f = t.out('fetchers', A, { id: p.from, x: p.x, z: p.z }, { men: two, host: p.id, goal: [p.x + 9000, p.z], dark: true }); // prettier-ignore
  const r = t.musters.sends(A, p, { what: 'march', to: t.set.sides[B].seat }, p.at);
  Object.assign(r, { x: p.x + 5, z: p.z, px: p.x, pz: p.z, legs: null, goal: [p.x, p.z] });
  t.advance(t.day + 2 / 96);
  assert.ok(p.breaks > t.day, 'gone at once');
  const packed = p.breaks;
  assert.ok(until(t, 2, () => p.breaks === undefined));
  assert.ok(t.day >= packed + 0.3, 'they did not wait');
  assert.ok(heard.some(e => e.kind === 'left behind' && e.n === 2) && t.party(f.id));
});
test('two who dislike each other enough may go for each other without a war; neighbours who get on do not', () => {
  const count = v => {
    let n = 0;
    for (let seed = 1; seed < 7; seed++) {
      const { t, heard } = land(seed);
      t.advance(2);
      for (let k = 0; k < 6; k++) {
        t.s.sides[A].regard[B] = t.s.sides[B].regard[A] = v;
        t.s.parted = 0; // as if some weeks had gone by
        const to = t.set.nodes.find(n => n.kind === 'town' && t.route(t.set.sides[A].seat, n.id)).id,
          x = t.out('patrol', A, t.node[to], { to: t.set.sides[A].seat, men: Array.from({ length: 9 }, () => t.man(3)) }), // prettier-ignore
          y = t.out('patrol', B, t.node[to], { to: t.set.sides[A].seat, men: Array.from({ length: 4 }, () => t.man(3)) }); // prettier-ignore
        t.advance(t.day + 3 / 96);
        for (const p of [x, y]) if (t.party(p.id) && !p.fight) t.drop(p);
        t.advance(t.day + 0.5);
      }
      n += heard.filter(e => e.kind === 'fell upon').length;
    }
    return n;
  };
  assert.ok(count(-0.95) > 3);
  assert.equal(count(0.1), 0);
});
test('those who live wild and have eaten their dead run at an army that is far too many for them, and none of them turns round', () => {
  let charged = 0;
  for (let seed = 1; seed < 40 && charged < 2; seed++) {
    const { t, heard } = land(seed);
    t.advance(1);
    const b = t.bands.list.find(b => b.men.length >= 5);
    if (!b) continue;
    b.ways.ate = 1;
    for (const m of b.men) m.hp = 1;
    const men = b.men.slice(0, 5);
    men.forEach(m => (m.out = true));
    b.raid = { id: b.id, name: b.name, boss: men[0].n, x: b.x, z: b.z, loot: 0, coin: 0, bold: 1, to: t.set.nodes[0].id, men: men.map(m => ({ i: m.i, n: m.n, tier: 2, hp: 1.1 })) }; // prettier-ignore
    const p = t.out('gang', 'gang', { id: null, x: b.x, z: b.z }, { gang: b.id, wild: b.id, men: b.raid.men, goal: [b.x + 5000, b.z] }), // prettier-ignore
      o = t.out('patrol', A, { id: t.set.sides[A].seat, x: b.x + 70, z: b.z }, { goal: [b.x + 90, b.z], men: Array.from({ length: 24 }, () => t.man(4)) }); // prettier-ignore
    until(t, 1.5, () => !t.party(p.id) || !t.party(o.id));
    const e = heard.find(e => e.kind === 'charged');
    if (!e) continue;
    charged++;
    assert.ok(e.k > 3 * e.n);
    assert.ok(!t.party(p.id), 'somebody ran away');
    t.advance(t.day + 3); // and the band goes on, or ends, without them
  }
  assert.ok(charged > 0);
});
test('a war goes on the same after it has been kept and opened again', () => {
  const { t } = land(2);
  t.advance(2);
  t.declare(A, B);
  t.advance(t.day + 9.3);
  const kept = JSON.parse(JSON.stringify([t.s, t.ledger.s])),
    ledger = new Ledger(kept[1]),
    u = new Trade(net(), ledger, 2, kept[0]);
  t.advance(t.day + 12);
  u.advance(t.day);
  const is = t =>
    JSON.stringify([t.s.parties.map(p => [p.id, p.kind, p.men.length, Math.round(p.x)]), t.s.musters]);
  assert.equal(is(u), is(t));
});
test('those of a band who go with an army are never on its list, and are home when it turns, whoever else of them is out on a raid', () => {
  const { t } = land(1);
  t.advance(2);
  const seat = t.set.sides[A].seat,
    b = t.bands.list.find(b => b.men.length > 3);
  while (b.men.length < 9) b.men.push({ ...structuredClone(b.men[0]), ...t.man(1), i: t.s.next++ });
  for (const m of b.men) delete m.out;
  const p = t.fitOut(A, 10, 2, 'host', t.node[seat], { to: t.set.sides[B].seat }),
    went = b.men.slice(1, 5);
  for (const m of went) {
    m.out = 'war';
    p.men.push({ ...t.man(2), i: m.i, of: b.id });
  }
  b.away = { party: p.id, side: A, men: went.map(m => m.i), since: Math.floor(t.day) };
  p.men.find(m => m.i === went[0].i && m.of).hp = 0; // one of them falls
  // two more are out for food, and have come to nothing
  for (const m of b.men.slice(5, 7)) m.out = 'raid';
  b.raid = { id: b.id, name: b.name, men: b.men.slice(5, 7).map(m => ({ i: m.i, n: m.n, hp: 0 })), to: seat };
  const lost = b.men.slice(5, 7).map(m => m.i);
  t.back(p);
  assert.ok(!p.men.some(m => m.of), 'the army goes home without them');
  assert.equal(p.men.length, 10);
  t.advance(t.day + 1.5);
  const now = b.men.map(m => m.i);
  assert.ok(!b.away && !b.raid);
  assert.ok(!now.includes(went[0].i) && went.slice(1).every(m => now.includes(m.i)), 'who lived is back');
  assert.ok(!lost.some(i => now.includes(i)), 'and who fell on the raid is not');
  assert.ok(!b.men.some(m => m.out === 'war' || m.out === 'raid'));
});
