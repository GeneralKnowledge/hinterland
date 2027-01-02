// The meetings of base/wayside.js, in the land and as the traveller has them, without a picture. What they come of is put into the land here, all of it at once,
// so that every one of them can be had in the same world.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { set, world, bad, game } = await import('./somebody.mjs'),
  { WAYSIDE } = await import('base/wayside.js'),
  { ROAD } = await import('base/encounters.js'),
  { told } = await import('hinterland/js/told.js'),
  { ROADS } = await import('hinterland/js/roadwords.js'),
  KINDS = Object.keys(WAYSIDE);

const name = t => id => t.node[id]?.name ?? t.set.sides[id]?.name ?? 'somewhere',
  troubled = (t, n) => {
    const H = t.happens,
      near = H.near(n).filter(id => id !== n.id && H.people(id).length > 2),
      far = near[0],
      [a, b] = Object.keys(t.s.sides),
      at = id => t.node[id],
      w = H.people(far).at(-1),
      // a band with enough in it, close by
      g = t.s.gangs.find(g => g.men.length > 3),
      list = t.s.bands?.list.find(b => b.men.length > 2 && b.name),
      mine = { side: t.s.nodes[n.id].side };
    if (!g || !list || !w) return false;
    Object.assign(g, { x: n.x + 900, z: n.z });
    t.s.war = null;
    t.note('chased out', at(far), { to: far, name: 'Wenin', what: 'quack' });
    t.note('fight', n, { by: a, to: b, dead: 2, names: ['Torow', 'Aldic'] });
    t.note('peace', n, { by: a, to: b });
    t.note('price set', n, { by: mine.side, to: g.id, name: g.boss, n: 11 });
    t.note('broken', n, { by: mine.side, to: 'g0', name: 'Ormud’s band' });
    t.note('burnt', at(far), { by: a, to: far, node: far });
    t.note('trader killed', n, { by: g.id, to: far, name: 'Neva' });
    t.note('crowned', n, { by: a, name: t.s.sides[a].ruler?.name ?? 'Joro', what: 'ruler' });
    t.note('foraged', at(far), { by: a, to: far, node: far, n: 14 });
    t.note('cheat caught', at(far), { to: far, name: 'Kettild', n: 1 });
    t.note('made a custom', n, { by: list.id, what: 'dead', how: 'buries', of: 'the battle', did: 'sang' });
    t.note('killed a bear', n, { by: list.id, name: list.men[0].n ?? 'Hildo', what: 'Aldeth' });
    t.note('blamed for it', at(far), { node: far, to: far, what: 'eggs', by: w.id, name: w.name, mind: H.people(far)[0].id, of: 'Corric' }); // prettier-ignore
    t.note('hoard found', at(far), { by: 'Isketh', to: far, name: 'Coren' });
    t.note('maimed', n, { mind: 'man:7', by: a, name: 'Lornric', what: 'hand', place: 'Birchholt' });
    t.note('clawed', at(far), { to: far, name: 'Hildow' });
    t.note('died waiting', at(far), { to: far, name: 'Hildan', of: 'Corild' });
    const was = t.sickness.of.bind(t.sickness);
    t.sickness.of = id => (near.includes(id) ? 0.3 : was(id));
    return true;
  },
  says = p => {
    for (const s of [p.name, ...[].concat(p.text), ...p.replies.map(r => r[0])]) assert.ok(typeof s === 'string' && !bad(s), String(s)); // prettier-ignore
  },
  // somebody is fetched home out of it each time
  full = t => {
    for (const g of t.s.gangs) for (let i = g.men.length; i < 5; i++) g.men.push({ i: t.s.next++, n: `Orrin${'abcdefgh'[i]}`, tier: 1, hp: 1 }); // prettier-ignore
  },
  // the first world that has somebody of everybody in it
  lands = () => {
    for (let seed = 1; seed <= 30; seed++) {
      const g = game(seed, 40);
      if (!troubled(g.roads.trade, g.n)) continue;
      Object.assign(g.st, { x: g.n.x + 300, z: g.n.z });
      return g;
    }
    return assert.fail('no world has them all');
  };

test('each of them is met, and every answer has words, and no coin is made by any but what a seat pays', () => {
  const g = lands(),
    { st, e } = g,
    t = g.roads.trade,
    { H } = g.h,
    met = [],
    all = () => Math.round(100 * (t.purses.all + st.bag.coin));
  for (const kind of KINDS)
    for (const way of Object.keys(WAYSIDE[kind].ways)) {
      Object.assign(st, { x: g.n.x + 300, z: g.n.z });
      Object.assign(st.bag, { coin: 60, food: 9 });
      H.mine.live = [];
      full(t);
      assert.ok(e.go(kind), `${kind} comes`);
      const m = e.now,
        walk = s => {
          for (let i = 0; i < s * 10; i++) e.step(0.1);
        },
        was = all();
      if (WAYSIDE[kind].call.waits) Object.assign(st, { x: m.at.x, z: m.at.z });
      walk(60);
      e.update(1);
      assert.ok(m.called && !m.over, `${kind} is heard of`);
      const seen = [];
      e.figures((w, p, o) => (assert.ok(p.name && !bad(p.name) && Number.isFinite(o.x)), seen.push(p)));
      const { call } = WAYSIDE[kind];
      assert.equal(seen.length, (call.n ?? 1) + (call.lies ? 1 : 0), kind);
      e.props(st).forEach(o => assert.ok(o.thing && Number.isFinite(o.x)));
      e.hands(st)[0].act();
      says(g.page());
      const press = k => {
        const r = g.page().replies[H.ways(m).indexOf(k)];
        assert.ok(r, `${kind} ${k}: ${H.ways(m)}`);
        for (const s of [].concat(r[1]())) assert.ok(typeof s === 'string' && !bad(s), `${kind} ${k}: ${s}`);
        says(g.page());
      };
      if (way !== 'ask') press('ask');
      press(way);
      for (const s of e.notes()) assert.ok(!bad(s), s);
      if (m.left === 'carries') {
        const to = t.node[m.to];
        Object.assign(st, { x: to.x, z: to.z });
        e.update(1);
        says(g.page());
      }
      if (way !== 'ask' && m.left !== 'bet') assert.ok(m.over, `${kind} ${way} comes to an end`);
      assert.ok(Math.abs(all() - was) < 2, `${kind} ${way}: ${was} and ${all()}`);
      if (way !== 'ask' && way !== 'pass' && m.left !== 'bet') {
        const d = t.ledger.deeds({ kind: 'on the road', by: 'you' }, 1)[0];
        assert.equal(d.what, kind);
        const s = told(d, name(t), '');
        assert.ok(typeof s === 'string' && !bad(s), `${kind} ${way}: ${s}`);
      }
      met.push(`${kind} ${way}`);
    }
  assert.ok(met.length > 100, String(met.length));
});
test('none of the written ones comes to the traveller twice, and when all have been only those go on that the world makes', () => {
  const g = lands(),
    { H } = g.h,
    had = [];
  for (let i = 0; i < 400; i++) {
    H.mine.live = [];
    const m = g.e.begin() ?? g.e.begin(undefined, true);
    if (m) had.push(m.kind);
  }
  const once = had.filter(k => !ROAD[k].many);
  assert.ok(once.length > 20, String(once.length));
  assert.equal(new Set(once).size, once.length, once.join());
  assert.ok(had.length > once.length);
  assert.ok(had.every(k => ROAD[k]));
});
test('in the land every way is gone by somebody, told, and ends; and somebody who asks for advice is given it in words', () => {
  const g = lands(),
    t = g.roads.trade,
    { H } = g.h,
    gone = new Set();
  for (const kind of KINDS)
    for (const way of Object.keys(WAYSIDE[kind].ways)) {
      let h = null;
      full(t);
      // whom it is about is chance, and not everybody has all of it: so they are asked more than once
      for (const p of [1, 2, 3, 4, 5].flatMap(() => H.people(g.n.id))) {
        Object.assign(p, { bread: 9, coin: max(p.coin, 20) });
        H.s.live = [];
        H.s.had = {};
        if ((h = H.comes(p, g.n, kind))) break;
      }
      assert.ok(h, kind);
      const w = g.h.words(h),
        W = ROADS[kind],
        line = f => [].concat(typeof f === 'function' ? f(w) : f);
      for (const s of [...line(W.asks), ...line(W.ways[way].tell), ...(W.ways[way].heard ? line(W.ways[way].heard) : [])]) assert.ok(typeof s === 'string' && !bad(s), `${kind} ${way}: ${s}`); // prettier-ignore
      if (way !== 'ask') H.choose(h, 'ask');
      assert.ok(H.ways(h).includes(way), `${kind} ${way}`);
      H.choose(h, way);
      if (kind === 'weather' && way === 'against') {
        h.since -= 3;
        WAYSIDE.weather.goes(H, h, H.whose(h));
      }
      assert.ok(way === 'ask' ? !h.did : h.over, `${kind} ${way}`);
      gone.add(h.how ?? way);
      const e = t.ledger.deeds({ kind: 'on the road' }, 1)[0];
      if (!['ask', 'pass'].includes(way)) assert.ok(!bad(told(e, name(t), '')), `${kind} ${way}`);
    }
  assert.ok(gone.size > 50, String(gone.size));
});
test('a robber who is sent socks comes home, and one who gives up is given a bed', () => {
  const g = lands(),
    { H } = g.h,
    t = g.roads.trade;
  assert.ok(g.e.go('socks'));
  const m = g.e.now,
    band = t.gang(m.tg),
    men = band.men.length,
    road = t.residents.road.length;
  H.choose(m, 'send');
  assert.equal(band.men.length, men - 1);
  assert.ok(!band.men.some(o => o.i === m.man));
  assert.equal(t.residents.road.length, road + 1);
  assert.ok(g.e.go('yields'));
  H.choose(g.e.now, 'take');
  assert.equal(t.residents.road.length, road + 2);
  t.advance(t.day + 9);
  assert.ok(set.nodes.length && world);
});
const { max } = Math;
