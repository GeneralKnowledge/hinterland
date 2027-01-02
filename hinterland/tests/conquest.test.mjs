// When those from the wood come for the crown (base/conquest.js), and the people they fetch to learn from (base/learning.js). None of it has to happen anywhere, so a horde is
// called here, and what must hold has to hold in every world; what may come of it is looked for over several.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copy } from './hooks.mjs';
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js'),
  { told } = await import('hinterland/js/told.js'),
  { CONQUERED } = await import('hinterland/js/conquered.js'),
  { roles, dies } = await import('base/roles.js'),
  { MINDS } = await import('base/learning.js'),
  { ASKS } = await import('base/folkways.js'),
  { Yoke } = await import('hinterland/js/yoke.js'),
  set = net(),
  START = 30;

const open = seed => {
  const ledger = new Ledger(),
    all = [],
    t = new Trade(set, ledger, seed);
  ledger.hears('test', e => all.push(e));
  t.advance(START);
  return { t, all };
};
const names = t => id => t.node[id]?.name ?? t.set.sides[id]?.name ?? t.s.names?.[id] ?? 'somebody';
// The strongest people there is calls; weak: the city has lost its army somewhere else; has: what they have learned, and whom they have.
const call = (t, { weak = true, clerk = false, heir = false } = {}) => {
  const q = t.conquest,
    b = t.bands.list.filter(b => b.men.length > 5 && !b.first && !b.raid && !b.away && !b.men.some(m => m.out)).sort((x, y) => y.folk.admire.force - x.folk.admire.force)[0]; // prettier-ignore
  if (!b) return null;
  const side = heir ? (t.sides.find(id => q.heirs(id).length) ?? t.sides[0]) : t.sides[1];
  q.calls(b, side);
  if (clerk) (b.lore ??= {}).clerk = 1;
  if (weak) t.s.sides[side].men = 8;
  const p = heir && q.heirs(side)[0];
  if (p) q.takesHeir(p);
  return { b, side, p };
};
const finite = (o, at = 's') => {
  if (typeof o === 'number') assert.ok(Number.isFinite(o), at);
  else if (o && typeof o === 'object') for (const k in o) finite(o[k], `${at}.${k}`);
};
const taken = [1, 2, 3, 4, 5].map(seed => {
  const w = open(seed),
    h = call(w.t, { clerk: seed % 2 === 1, heir: seed % 2 === 1 });
  // it is not left to chance here whether enough of them come
  if (h) {
    const H = w.t.s.horde;
    for (let i = 0; i < 24; i++) H.men.push({ ...w.t.man(2), gang: w.t.s.gangs[0]?.id });
    w.t.conquest.marches();
    w.t.advance(START + 70);
  }
  return { ...w, ...h, seed };
});

test('a horde that is strong enough takes a city, and whoever leads it has it', () => {
  const l = taken.filter(w => w.all.some(e => e.kind === 'took the city'));
  assert.ok(l.length > 1, `${l.length} of ${taken.length}`);
  for (const { t, side, all } of l) {
    const Y = t.s.sides[side].yoke,
      c = t.courts[side];
    assert.equal(t.s.horde, null);
    if (!Y) {
      assert.ok(all.some(e => e.kind === 'the yoke is broken'));
      continue;
    }
    assert.ok(c.who(Y.chief), 'somebody leads them');
    if (Y.puppet) {
      assert.equal(c.ruler.id, Y.puppet);
      assert.equal(c.regent.id, Y.chief);
    } else assert.equal(c.ruler.house, Y.house);
    assert.ok(!t.bands.of(Y.band), 'the fire in the wood is out');
    for (const o of Y.laws) assert.ok(ASKS[o.q]?.[o.is] && o.says, `${o.q} ${o.is}`);
    assert.ok(Y.laws.length, 'they live by what they have brought');
    assert.ok(Y.men <= t.s.sides[side].men + 1e-9);
  }
});
test('the king’s own child can wear the crown for them', () => {
  const l = taken.filter(w => w.all.some(e => e.kind === 'a puppet on the seat'));
  assert.ok(l.length, 'in none of them');
  for (const { all, p } of l) assert.equal(all.find(e => e.kind === 'a puppet on the seat').of, p.name);
});
test('all of it can be told, names what was before it, and says who was what', () => {
  const kinds = new Set();
  for (const { t, all } of taken)
    for (const e of all) {
      if (!CONQUERED[e.kind]) continue;
      kinds.add(e.kind);
      const s = told(e, names(t));
      assert.ok(!/undefined|null|NaN|\[object/.test(s), `${e.kind}: ${s}`);
      for (const id of e.why ?? []) assert.ok(id < e.id, e.kind);
      assert.ok(Object.keys(roles(e)).length, e.kind);
    }
  assert.ok(kinds.size > 9, [...kinds].join());
});
test('nobody who is not grown is ever killed or judged by it', () => {
  for (const { t, all, side } of taken) {
    if (!side) continue;
    for (const e of all) if (e.kind === 'killed with their house' || e.kind === 'judged their way') assert.ok(!t.courts[side].folk.some(p => p.name === e.name && t.courts[side].age(p) < 18 && dies(e))); // prettier-ignore
    for (const e of all) if (e.kind === 'took the heir') assert.ok(e.n >= 6);
  }
});
test('a world with a yoke on it is saved, opened, and goes on just as it would have; and every number in it is one', () => {
  const w = taken.find(w => w.side && w.t.s.sides[w.side].yoke) ?? taken[0],
    l = copy(w.t.ledger.s),
    s = copy(w.t.s),
    o = new Trade(set, new Ledger(l), w.seed, s);
  for (const t of [w.t, o]) t.advance(START + 82);
  finite(w.t.s);
  assert.deepEqual(copy(o.s), copy(w.t.s));
});
test('a horde on its way is saved and opened too', () => {
  const { t } = open(6),
    h = call(t, { weak: false });
  assert.ok(h);
  t.advance(START + 6);
  const o = new Trade(set, new Ledger(copy(t.ledger.s)), 6, copy(t.s));
  for (const x of [t, o]) x.advance(START + 24);
  assert.deepEqual(copy(o.s), copy(t.s));
});
test('whoever is fetched teaches, is one of them in the end, and what they know is used', () => {
  const { t, all } = open(7),
    b = t.bands.list
      .filter(b => b.men.length > 4 && !b.first)
      .sort((x, y) => y.folk.admire.force - x.folk.admire.force)[0],
    L = t.bands.learning;
  for (let i = 0; i < 40 && !b.folk.kept.some(m => m.knows); i++) L.fetch(b);
  const m = b.folk.kept.find(m => m.knows);
  assert.ok(m, 'nobody came with them in forty nights');
  assert.ok(MINDS[m.knows]);
  assert.equal(L.can(b, m.knows), false);
  for (let d = START; d < START + 150; d++) L.day(b, d);
  assert.ok(L.can(b, m.knows), `${L.much(b, m.knows)}`);
  const e = all.find(e => e.kind === 'learned it' && e.by === b.id);
  assert.ok(told(e, names(t)).includes(m.n));
});
test('in the streets they say what it is like, and nobody says anything that is not so', () => {
  for (const { t, side } of taken) {
    const Y = side && t.s.sides[side].yoke;
    if (!Y) continue;
    const city = { trade: t, side, now: t.day, books: t.s.sides[side], hall: { has: () => null } },
      y = new Yoke(city),
      l = [],
      guards = Array.from({ length: 130 }, (_, i) => ({ i, job: 'guard', p: { id: i + 1 } }));
    y.lines(l, { i: 400 });
    assert.ok(l.length > 2 && !/undefined|null|NaN/.test(l.join()), l.join('\n'));
    for (const m of [{ i: 999, role: 'ruler', p: { id: 1000 } }, ...guards])
      for (let n = 0; n < 3; n++) assert.ok(!/undefined|null|NaN/.test(y.says(m, n) ?? ''), y.says(m, n));
    const some = guards.filter(m => y.theirs(m));
    assert.ok(some.length > 0 && some.length <= 130);
    for (const m of some) assert.equal(y.looks(m).fit.length >= 4, true);
  }
});
