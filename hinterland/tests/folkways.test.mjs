// What becomes of people in the wild (base/folkways.js), the one who goes out at night (base/prowls.js) and what is told of something nobody has seen properly
// (base/legends.js, base/tales.js). Nothing here hangs on one world: what may happen is looked for in several, and what must hold has to hold in all of them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copy } from './hooks.mjs';
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js'),
  { told } = await import('hinterland/js/told.js'),
  { ASKS, BADGES } = await import('base/folkways.js'),
  { attired, clad, customs } = await import('base/camps.js'),
  { FINERY } = await import('base/looks.js'),
  { finery } = await import('base/finery.js'),
  { LOOKS, grown, named, said } = await import('base/legends.js'),
  { whys } = await import('base/ledger.js'),
  set = net(),
  DAYS = 150,
  worlds = [1, 2, 3, 4].map(seed => {
    const ledger = new Ledger(),
      all = [];
    ledger.hears('test', e => all.push(e));
    const t = new Trade(set, ledger, seed);
    t.advance(DAYS);
    return { t, all };
  }),
  name = t => id => t.node[id]?.name ?? t.s.names?.[id] ?? 'somebody';

test('hardly two bands have settled everything the same way, and all of it can be said', () => {
  const seen = new Set();
  let n = 0;
  for (const { t } of worlds)
    for (const b of t.bands.list) {
      const l = t.bands.folkways.tells(b);
      for (const [, s] of l) assert.ok(s && !/undefined|null|NaN/.test(s), s);
      for (const q in b.folk.says) assert.ok(ASKS[q]?.[b.folk.says[q].is], `${q} ${b.folk.says[q].is}`);
      if (l.length < 3) continue;
      seen.add(l.map(([, s]) => s).join());
      n++;
    }
  // two in different worlds may come to the same by themselves; among so many that is one now and then, and no more
  assert.ok(n > 5 && seen.size >= n - Math.floor(n / 15), `${seen.size} of ${n}`);
});
test('whatever is written down about them can be told, and names a deed that was there before', () => {
  for (const { t, all } of worlds)
    for (const e of all) {
      const s = told(e, name(t));
      assert.ok(!/undefined|NaN|\[object/.test(s), `${e.kind}: ${s}`);
      for (const id of whys(e)) assert.ok(id < e.id, e.kind);
    }
});
test('a world that is saved goes on just as it would have', () => {
  const { t } = worlds[1],
    c = new Trade(set, new Ledger(copy(t.ledger.s)), 0, copy(t.s));
  const o = new Trade(set, new Ledger(copy(t.ledger.s)), 0, copy(t.s));
  for (const w of [c, o]) w.advance(DAYS + 12);
  assert.deepEqual(copy(c.s.bands), copy(o.s.bands));
});

test('people go into the wood over all kinds of things, and hunger is only one of them', () => {
  const whys = worlds.flatMap(({ t }) => t.bands.list.map(b => b.men[0]?.why)).filter(Boolean);
  assert.ok(whys.filter(w => w === 'hungry').length < whys.length * 0.6, whys.join());
  assert.ok(new Set(whys).size >= 5, whys.join());
});
test('what a people is known by is worn by all of them, looks like something, and can be put into words', () => {
  const o = { P: [], N: [], S: [], I: [] };
  finery(() => {}, o, true);
  assert.ok(o.P.every(Number.isFinite) && o.N.every(Number.isFinite));
  const bones = new Set(o.S.filter((_, i) => i % 4 === 0));
  for (const what in BADGES) {
    assert.ok(BADGES[what]('iron').length > 8, what);
    const bits = [500, 501, 502].map(id => attired(clad('stakes', id), { wear: 'plain', band: 3, badge: what }, id).fit[5]); // prettier-ignore
    const all = bits.reduce((x, y) => x & y);
    assert.ok(all > 0, `${what}: not everybody has it`);
    for (const [k, bit] of Object.entries(FINERY))
      if (all & bit) assert.ok(bones.has(60 + Math.log2(bit)), k);
  }
  for (const { t } of worlds)
    for (const b of t.bands.list) {
      const s = t.bands.folkways.seen(b);
      if (s.badge) assert.ok(s.badge in BADGES, s.badge);
      if (s.rose) assert.equal(s.badge, 'collar');
      let n = 0;
      const see = (...v) => (v.flat(9).forEach(x => typeof x === 'number' && assert.ok(Number.isFinite(x), s.badge)), n++, m), // prettier-ignore
        m = { block: see, pillar: see, hex: see, round: see, loft: see };
      customs(m, s, () => 0);
      if (s.rose || s.fights || s.badge === 'pot') assert.ok(n > 10, 'nothing of it can be seen');
    }
});

// Somebody of a band puts on a claw, whatever they would have done otherwise.
function clawed(t) {
  const b = t.bands.list.reduce((a, o) => (o.men.length > a.men.length ? o : a));
  Object.assign(b.ways, { sign: 'wolf', fours: 0.9, skins: 0.9 });
  b.sure = 0.9;
  t.bands.prowls.starts(b, b.men[0], t.day);
  return b;
}
test('the one with the claw leaves wounds, and the places round about make something of it', () => {
  const { t } = worlds[2],
    b = clawed(t),
    n = t.set.nodes.find(n => n.kind === 'town' && t.s.nodes[n.id].folk > 12),
    folk = t.s.nodes[n.id].folk,
    P = t.bands.prowls;
  const e = P.strikes(b, n, 'throat');
  assert.equal(t.s.nodes[n.id].folk, folk - 1);
  assert.ok(e.looks.includes('claws') && e.by === undefined, 'nobody knows who it was');
  P.strikes(b, n, 'left');
  const f = t.tales.figure(n.id, 'thing');
  assert.ok(f?.called && f.looks.length > 1, 'the second time it has a name');
  assert.ok(said(f.looks).startsWith('It '));
  assert.ok(t.s.nodes[n.id].wakes > t.day, 'and they sit up for it');
  const m = P.of(b),
    end = P.caught(b, n);
  assert.equal(end.kind, 'it was a man');
  assert.equal(end.name, m.n);
  assert.ok(!b.men.includes(m));
});
test('a legend grows out of what was seen, and only out of that', () => {
  let l = ['fours', 'hair'];
  for (let i = 0; i < 20; i++) {
    const was = l;
    l = grown(l, (i * 0.37) % 1);
    for (const k of l) assert.ok(was.includes(k) || was.some(w => LOOKS[w].grows.includes(k)), k);
    assert.ok(l.length <= 5 && named(l, 'Blackwick', (i * 0.61) % 1));
  }
});

test('what is to be done to somebody has an hour, and somebody can stand in the way', () => {
  const { t } = worlds[3],
    F = t.bands.folkways,
    b = t.bands.list.find(b => b.men.length > 4) ?? t.bands.list[0];
  while (b.men.length < 5) b.men.push({ ...t.man(1, { n: 'Pell' }), from: b.from, why: 'hungry', since: 0 });
  delete b.due;
  const m = b.men[1],
    set = act => F.due(b, { act, whom: { i: m.i, n: m.n, from: m.from }, own: true, why: [] }, t.day);
  F.early = false;
  set('kills');
  assert.ok(b.due.at > 0.2 && b.due.at < 0.6 && b.men.includes(m), 'not before its hour');
  assert.equal(F.done(b, { spared: true, by: 'you' }).kind, 'let live');
  assert.ok(b.men.includes(m) && !b.due);
  set('kills');
  assert.equal(F.done(b, {}).kind, 'put to death');
  assert.ok(!b.men.includes(m));
});
