// What one meets on the road (base/encounters.js), and how the traveller does (js/encounters.js, js/roadwords.js), without a picture.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { set, world, bad, game } = await import('./somebody.mjs'),
  { KINDS } = await import('base/happens.js'),
  { ROAD: ALL } = await import('base/encounters.js'),
  { WAYSIDE } = await import('base/wayside.js'),
  ROAD = Object.fromEntries(Object.entries(ALL).filter(([k, K]) => !K.special && !K.many && !WAYSIDE[k])), // the others: wayside.test.mjs, specials.test.mjs
  { told } = await import('hinterland/js/told.js'),
  { ROADS } = await import('hinterland/js/roadwords.js'),
  { CRIES } = await import('hinterland/js/roadcries.js'),
  { residents } = await import('hinterland/js/residents.js');

const says = p => {
    for (const s of [p.name, ...[].concat(p.text), ...p.replies.map(r => r[0])]) assert.ok(typeof s === 'string' && !bad(s), String(s)); // prettier-ignore
  },
  // one that fits, in whichever world has it
  meets = (kind, fits = () => true) => {
    for (let seed = 1; seed <= 40; seed++) {
      const g = game(seed, 30 + seed);
      if (kind === 'after') g.h.H.begin(g.h.H.whose({ who: 'you', node: g.n.id }), 'found', { what: 'ring', of: 'Alda' }, g.n.id), g.h.H.choose(g.h.H.mine.live[0], 'keep'); // prettier-ignore
      for (const n of [g.n, ...set.nodes.filter(n => n.kind !== 'city')].slice(0, 12)) {
        Object.assign(g.st, { x: n.x + 300, z: n.z });
        if (!g.e.go(kind)) continue;
        if (fits(g.e.now)) return Object.assign(g, { m: g.e.now });
      }
    }
    return null;
  },
  walk = (g, s) => {
    for (let i = 0; i < s * 10; i++) g.e.step(0.1);
  };

test('each of them comes of something that is so in the land, and the deed it came of is named', () => {
  let n = 0,
    from = 0;
  const kinds = new Set();
  for (const seed of [1, 2, 3, 4]) {
    const t = world(seed, 1),
      name = id => t.node[id]?.name ?? t.set.sides[id]?.name ?? 'somewhere';
    t.ledger.hears('test', e => {
      if (e.kind !== 'on the road') return;
      const s = told(e, name, '');
      assert.ok(typeof s === 'string' && !bad(s), `${e.what} ${e.did}: ${s}`);
      n++;
      from += !!e.why?.length;
      kinds.add(e.what);
    });
    t.advance(193);
  }
  assert.ok(n > 60 && n < 400, String(n));
  assert.ok(from > n * 0.45, `${from} of ${n}`);
  assert.ok(kinds.size >= 7, [...kinds].join());
});
test('every way of every kind can be gone, by somebody of the land, and the world is otherwise afterwards', () => {
  const gone = new Set(),
    all = Object.entries(ROAD).filter(([k]) => k !== 'after').flatMap(([k, K]) => Object.keys(K.ways).map(w => `${k} ${w}`)); // prettier-ignore
  for (let seed = 1; seed <= 12 && gone.size < all.length; seed++) {
    const t = world(seed, 30 + seed),
      H = t.happens;
    for (const kind of Object.keys(ROAD))
      for (const way of Object.keys(ROAD[kind].ways)) {
        if (gone.has(`${kind} ${way}`)) continue;
        for (const n of set.nodes) {
          const h = H.people(n.id).reduce((h, p) => h ?? H.comes(p, n, kind), null);
          if (!h) continue;
          if (!H.ways(h).includes(way) && ROAD[kind].ways.ask) H.choose(h, 'ask');
          if (!H.ways(h).includes(way) && ROAD[kind].ways.read) H.choose(h, 'read');
          if (!H.ways(h).includes(way)) {
            H.ends(h, 'test');
            continue;
          }
          H.choose(h, way);
          const { stays } = ROAD[kind].ways[way];
          assert.ok(stays ? h.asked && !h.did : h.did === way, `${kind} ${way}`);
          gone.add(`${kind} ${way}`);
          break;
        }
      }
    const until = t.day;
    t.advance(until + 20); // somebody who carries something to another town is on the road for longer than a week, and others have set out since
    assert.ok(!H.s.live.some(h => h.day <= until && KINDS[h.kind].road && h.did && !h.over && h.kind !== 'warned'), 'it comes to an end'); // prettier-ignore
  }
  assert.deepEqual(all.filter(k => !gone.has(k)), []); // prettier-ignore
});
test('whoever comes up to the traveller is met, says what they want, and every answer has words', () => {
  for (const kind of Object.keys(ROAD)) {
    for (const way of Object.keys(ROAD[kind].ways)) {
      const g = meets(kind, h => way !== 'know' || h.lies);
      assert.ok(g, kind);
      const { m, e, st } = g;
      st.bag.coin = 60;
      for (let i = 0; i < 3; i++) e.update(1);
      if (ROAD[kind].call.waits) Object.assign(st, { x: m.at.x, z: m.at.z });
      walk(g, 60);
      e.update(1);
      assert.ok(m.called && !m.over, `${kind} is heard of`);
      e.figures((w, p, o) => assert.ok(p.name && !bad(p.name) && Number.isFinite(o.x)));
      e.props(st).forEach(o => assert.ok(o.thing && Number.isFinite(o.x)));
      const [hand] = e.hands(st);
      assert.ok(hand, `${kind} can be spoken to`);
      hand.act();
      says(g.page());
      const press = k => {
        const l = g.h.H.ways(m),
          r = g.page().replies[l.indexOf(k)];
        if (!r) return false;
        for (const s of [].concat(r[1]())) assert.ok(!bad(s), s);
        says(g.page());
        return true;
      };
      if (!press(way)) {
        const clears = Object.keys(ROAD[kind].ways).find(k => ROAD[kind].ways[k].stays);
        if (clears) press(clears);
        if (!press(way) && !(kind === 'seeker' && m.why === 'missing')) assert.fail(`${kind} ${way}`);
      }
      for (const s of e.notes()) assert.ok(!bad(s), s);
      walk(g, 5);
    }
  }
});
test('a true plea ends with somebody carried home, and a false one with a fight that can be won, lost or run from', () => {
  const g = meets('plea', h => !h.lies);
  g.h.H.choose(g.m, 'go');
  walk(g, 2);
  Object.assign(g.st, { x: g.m.spot.x, z: g.m.spot.z });
  g.e.update(1);
  assert.equal(g.m.how, 'brought home');
  says(g.page());
  for (const [end, how] of [
    ['won', 'won'],
    ['away', 'away'],
    ['lost', 'robbed'],
  ]) {
    const g = meets('plea', h => h.lies),
      { m, e, st } = g,
      people = { list: [], fray: new Map(), id: (w, p) => p.id, rouse: (o, mode) => people.fray.set(o.id, { mode, x: o.x, z: o.z, yaw: 0 }) }; // prettier-ignore
    g.roads.people = people;
    st.bag.coin = 30;
    const draws = () => e.figures((w, p, o) => p.health && people.list.push({ id: p.id, p, ...o }));
    g.h.H.choose(m, 'go');
    walk(g, 2);
    Object.assign(st, { x: m.spot.x, z: m.spot.z });
    e.update(1);
    assert.ok(e.fight, 'it was a trap');
    draws();
    walk(g, 0.5);
    assert.ok([...people.fray.values()].some(f => f.mode === 'fight'));
    const had = g.roads.trade.gang(m.gang).coin ?? 0;
    if (end === 'lost') {
      assert.equal(typeof e.beaten(people.list[0]), 'string');
      assert.equal(st.bag.coin, 0);
      assert.equal(g.roads.trade.gang(m.gang).coin, had + 30);
    } else {
      for (const f of people.fray.values()) f.mode = end === 'won' ? 'down' : 'back';
      walk(g, 2);
      assert.equal(st.bag.coin, 30);
    }
    assert.equal(m.how, how);
    assert.equal(e.fight, null);
  }
});
test('a letter is carried to a door, and a side that wants its coin comes back for it', () => {
  const g = meets('letter'),
    { trade } = g.roads;
  g.h.H.choose(g.m, 'carry');
  assert.match(g.e.notes()[0], /letter/);
  Object.assign(g.st, { x: trade.node[g.m.to].x, z: trade.node[g.m.to].z });
  g.e.update(1);
  assert.equal(g.m.how, 'brought');
  says(g.page());
  const w = game(2);
  w.roads.trade.want('free', 'you', 5, w.n.x, w.n.z);
  Object.assign(w.st, { x: w.n.x + 300, z: w.n.z });
  assert.ok(w.e.go('warned'));
  const m = w.e.now;
  assert.equal(m.side, 'free');
  w.h.H.choose(m, 'promise');
  w.day += m.days + 1;
  w.roads.trade.advance(Math.floor(w.day));
  w.e.update(1);
  assert.ok(m.back, 'they are back');
  walk(w, 60);
  w.st.bag.coin = m.sum;
  w.e.hands(w.st)[0].act();
  const was = w.roads.trade.heat('free');
  says(w.page());
  w.page().replies[0][1]();
  assert.equal(m.how, 'paid');
  assert.equal(w.st.bag.coin, 0);
  assert.ok(w.roads.trade.heat('free') < was);
});
test('whoever is not spoken to gives up, and nothing is held against anybody', () => {
  const g = meets('oldfolk');
  walk(g, 60);
  g.e.update(1);
  g.st.x += 900;
  g.e.update(1);
  assert.equal(g.m.how, 'passed');
  assert.ok(!g.roads.trade.ledger.s.deeds.some(e => e.kind === 'on the road' && e.by === 'you'));
  assert.deepEqual(
    Object.keys(ROADS)
      .filter(k => k in ROAD || !(k in ALL))
      .sort(),
    Object.keys(ROAD).sort(),
  );
});

test('everybody calls out something of their own, and says something else when they go', () => {
  assert.deepEqual(
    Object.keys(CRIES).sort(),
    Object.keys(ALL)
      .filter(k => !ALL[k].many)
      .sort(),
  );
  const said = Object.values(CRIES).flatMap(c => Object.values(c).flat());
  assert.equal(new Set(said).size, said.length, 'nobody says what another says');
  for (const [kind, { hail, bye }] of Object.entries(CRIES)) {
    const { n = 1 } = ALL[kind].call;
    assert.deepEqual([hail.length, bye.length], [n, n], kind);
  }
  const g = meets('oldfolk'),
    heard = () => {
      const l = [];
      g.e.figures((w, p) => l.push(g.e.says({ p })));
      return l;
    };
  walk(g, 60);
  assert.deepEqual(heard(), CRIES.oldfolk.hail);
  g.e.H.choose(g.m, 'laugh');
  walk(g, 1);
  assert.deepEqual(heard(), CRIES.oldfolk.bye);
});
