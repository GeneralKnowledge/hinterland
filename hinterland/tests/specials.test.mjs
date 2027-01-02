// The meetings there is only one of (base/specials.js), in the land and as the traveller has them, without a picture. What they need is put into the land, where
// it is not so by itself.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { set, world, bad, game } = await import('./somebody.mjs'),
  { ROAD } = await import('base/encounters.js'),
  { SPECIAL } = await import('base/specials.js'),
  { told } = await import('hinterland/js/told.js'),
  { ROADS } = await import('hinterland/js/roadwords.js'),
  KINDS = Object.keys(SPECIAL);

const name = t => id => t.node[id]?.name ?? t.set.sides[id]?.name ?? 'somewhere',
  // the land has had what each of them comes of. by: who has done something on the road that somebody else may tell of
  cause = (t, n, by) => {
    const H = t.happens,
      [far, other] = H.near(n).filter(id => id !== n.id && H.people(id).length > 2),
      [a, b] = Object.keys(t.s.sides),
      L = t.node[far];
    t.s.war = null;
    t.note('overthrown', t.node[t.set.sides[a].seat], {
      by: t.s.sides[a].ruler?.name ?? 'Berna',
      name: 'Oldric',
      to: a,
    });
    const e = t.note('peace', L, { by: a, to: b });
    (t.ledger.get(e?.id ?? e) ?? t.ledger.s.deeds.at(-1)).day -= 9;
    t.note('trader killed', n, { name: 'Wendic', to: far });
    const w = H.people(other ?? n.id).at(-1);
    t.note('helped themselves', L, { node: far, to: n.id, by: w.id, name: w.name, what: 'fish', n: 4 });
    t.note('on the road', n, { node: n.id, what: 'spill', did: 'halves', by: by.id, name: by.name, of: 'Alda', second: 'Bern', good: 'fish' }); // prettier-ignore
  },
  says = p => {
    for (const s of [p.name, ...[].concat(p.text), ...p.replies.map(r => r[0])]) assert.ok(typeof s === 'string' && !bad(s), String(s)); // prettier-ignore
  },
  meets = (kind, fits = () => true) => {
    for (let seed = 1; seed <= 30; seed++) {
      const g = game(seed, 30 + seed);
      Object.assign(g.st, { x: g.n.x + 300, z: g.n.z });
      cause(g.roads.trade, g.n, { id: 'you', name: 'you' });
      for (let i = 0; i < 4; i++) if (g.e.go(kind) && fits(g.e.now)) return Object.assign(g, { m: g.e.now });
    }
    return null;
  },
  coins = (t, bag) => Math.round(t.purses.all) + (bag?.coin ?? 0);

test('in the land each comes once at most, and never for the traveller out of the same thing', () => {
  let n = 0;
  for (const seed of [1, 2, 3, 4]) {
    const t = world(seed, 1),
      seen = {};
    t.ledger.hears('test', e => {
      if (e.kind !== 'on the road' || !SPECIAL[e.what]) return;
      const s = told(e, name(t), '');
      assert.ok(typeof s === 'string' && !bad(s), `${e.what} ${e.did}: ${s}`);
      (seen[e.what] ??= new Set()).add(e.did);
    });
    t.advance(193);
    const { once = {} } = t.happens.s;
    n += Object.keys(once).length;
    for (const k in seen) assert.ok(once[k], k);
    assert.equal(new Set(Object.values(once)).size, Object.keys(once).length);
  }
  assert.ok(n > 3 && n <= 4 * KINDS.length, String(n));
  const g = meets('faithful'),
    { H } = g.h,
    { key } = g.m;
  assert.equal(H.mine.once.faithful, key);
  H.s.once = {};
  for (const p of H.people(g.n.id)) assert.notEqual(H.comes(p, g.n, 'faithful')?.key, key);
  H.choose(g.m, 'leave');
  assert.equal(H.yours(g.n, 'faithful'), null);
});
test('every way of every one can be gone by somebody of the land, is told, and comes to an end', () => {
  for (const kind of KINDS)
    for (const way of Object.keys(SPECIAL[kind].ways)) {
      let h = null,
        t;
      for (let seed = 1; seed <= 12 && !h; seed++) {
        t = world(seed, 30 + seed);
        const H = t.happens;
        H.s.once = {};
        for (const n of set.nodes.filter(n => H.people(n.id).length > 3).slice(0, 8)) {
          const p = H.people(n.id).find(p => p.bread >= 2 && p.coin >= 8);
          if (!p || H.near(n).filter(id => id !== n.id && H.people(id).length > 2).length < 1) continue;
          cause(t, n, p);
          if ((h = H.comes(p, n, kind))) break;
        }
      }
      assert.ok(h, kind);
      const H = t.happens;
      if (SPECIAL[kind].ways.ask && way !== 'ask') H.choose(h, 'ask');
      if (way === 'turn') H.choose(h, 'a');
      const was = coins(t);
      assert.ok(H.ways(h).includes(way), `${kind} ${way}: ${H.ways(h)}`);
      H.choose(h, way);
      if (kind === 'riddler' && 'abc'.includes(way)) for (let i = 0; i < 2; i++) H.choose(h, way);
      assert.equal(coins(t), was, `${kind} ${way}: no coin is made or lost`);
      assert.ok(
        SPECIAL[kind].ways[way].stays && kind !== 'riddler' ? h.asked && !h.did : h.did,
        `${kind} ${way}`,
      );
      for (const e of t.ledger.deeds({ kind: 'on the road' }, 30).filter(e => e.what === kind)) assert.ok(!bad(told(e, name(t), '')), `${kind} ${way} ${e.did} ${told(e, name(t), '')}`); // prettier-ignore
      t.advance(t.day + 12);
      assert.ok(h.over, `${kind} ${way} is over`);
      assert.ok(h.who !== 'you' && !bad(String(h.how)));
    }
});
test('the traveller hears of them, speaks to them, and every answer has words', () => {
  for (const kind of KINDS)
    for (const way of Object.keys(SPECIAL[kind].ways)) {
      const g = meets(kind);
      assert.ok(g, kind);
      const { m, e, st } = g,
        adopted = [];
      st.bag.coin = 60;
      g.yard.adopt = o => adopted.push(o);
      const walk = s => {
        for (let i = 0; i < s * 10; i++) e.step(0.1);
      };
      walk(0.1);
      if (SPECIAL[kind].call.waits) Object.assign(st, { x: m.at.x, z: m.at.z });
      walk(60);
      e.update(1);
      assert.ok(m.called && !m.over, `${kind} is heard of`);
      const seen = [];
      e.figures((w, p, o) => (assert.ok(p.name && !bad(p.name) && Number.isFinite(o.x)), seen.push(p.name)));
      assert.ok(seen.length, kind);
      e.props(st).forEach(o => assert.ok(o.thing && Number.isFinite(o.x)));
      assert.equal(e.beasts().length, kind === 'faithful' ? 1 : 0);
      const [hand] = e.hands(st);
      assert.ok(hand, `${kind} can be spoken to`);
      hand.act();
      says(g.page());
      const press = k => {
        const r = g.page().replies[g.h.H.ways(m).indexOf(k)];
        assert.ok(r, `${kind} ${k}`);
        for (const s of [].concat(r[1]())) assert.ok(!bad(s), s);
        says(g.page());
      };
      if (way !== 'ask' && SPECIAL[kind].ways.ask) press('ask');
      if (way === 'turn') press('a');
      press(way);
      for (let i = 0; i < 2 && kind === 'riddler' && 'abc'.includes(way); i++) press(way);
      for (const s of e.notes()) assert.ok(!bad(s), s);
      walk(5);
      e.figures(() => {});
      if (kind === 'rope' && m.how === 'hanged')
        (assert.equal(e.still.length, 1), assert.ok(!g.h.H.lives(m.target)));
      if (m.how === 'follows') assert.equal(adopted[0].kind, 'dog');
      if (m.left === 'carries') {
        const to = g.roads.trade.node[m.to];
        assert.equal(e.beasts().length, 1);
        Object.assign(st, { x: to.x, z: to.z });
        e.update(1);
        says(g.page());
        assert.equal(m.how, 'brought');
      }
    }
});
test('whoever knows the land knows the three answers', () => {
  const g = meets('riddler'),
    { m, st } = g,
    { H } = g.h,
    was = st.bag.coin;
  for (const q of m.qs) {
    assert.equal(new Set(q.l).size, 3);
    H.choose(m, 'abc'[q.right]);
  }
  assert.equal(m.did, 'right');
  assert.ok(m.sum > 0 && st.bag.coin === was + m.sum);
});
test('what is done to somebody goes on: a neck that was saved, a name that was lent, a ruler who is talked of', () => {
  const s = meets('rope', h => !h.true);
  s.h.H.choose(s.m, 'ask');
  s.h.H.choose(s.m, 'speak');
  assert.equal(s.m.how, 'shown');
  assert.ok(s.h.H.lives(s.m.target));
  const d = meets('double');
  d.h.H.choose(d.m, 'let');
  d.roads.trade.advance(d.roads.trade.day + 9);
  assert.ok(['well named', 'ill named', 'let be'].includes(d.m.how), d.m.how);
  const r = meets('rags'),
    S = r.roads.trade.s.sides[r.m.side],
    was = S.uproar ?? 0;
  r.h.H.choose(r.m, 'ask');
  r.h.H.choose(r.m, 'call');
  assert.ok(S.uproar > was);
  assert.deepEqual(KINDS.filter(k => !ROADS[k] || ROAD[k] !== SPECIAL[k]), []); // prettier-ignore
});
