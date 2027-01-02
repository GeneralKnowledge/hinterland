// Whoever lives out there alone, and what may come of it (base/hermits.js), and what stands at a camp for it (base/daymarks.js, base/services.js).
// What may happen is looked for in several worlds; nothing hangs on one of them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './hooks.mjs';
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js'),
  { told } = await import('hinterland/js/told.js'),
  { ASKS, SERVES } = await import('base/folkways.js'),
  { customs } = await import('base/camps.js'),
  { HABIT, plan, at } = await import('base/campday.js'),
  set = net(),
  live = seed => {
    const all = [],
      ledger = new Ledger();
    ledger.hears('test', e => all.push(e));
    const t = new Trade(set, ledger, seed),
      most = {};
    for (let d = 0; d <= 200; d += 5) {
      t.advance(d);
      for (const b of t.bands.list) if (b.first) most[b.id] = Math.max(most[b.id] ?? 0, b.men.length);
    }
    return { t, all, most };
  },
  worlds = [1, 2, 3].map(live),
  // one of them by themselves, as it can be found in any world
  alone = t => {
    const b = t.bands.list.reduce((a, o) => (o.men.some(m => m.out) || a.men.length <= o.men.length ? a : o));
    b.men = b.men.slice(0, 1);
    b.young = [];
    b.first = { i: b.men[0].i, n: b.men[0].n, since: 0 };
    return b;
  };

test('somebody can live out there alone, and it may stay so, end or grow', () => {
  // three worlds, and if one of the ways it can go is missing there, some more
  const both = () => {
    const l = worlds.flatMap(w => Object.values(w.most));
    return (
      l.some(n => n === 1) &&
      l.some(n => n > 2) &&
      worlds.some(w => w.t.bands.list.some(b => b.first && b.men.length === 1 && t0(b) > 40)) &&
      worlds.some(w => w.all.some(e => e.kind === 'lives with'))
    );
  };
  for (let seed = 4; seed <= 9 && !both(); seed++) worlds.push(live(seed));
  const grew = worlds.flatMap(w => Object.values(w.most)),
    now = worlds.flatMap(w => w.t.bands.list.filter(b => b.first));
  assert.ok(grew.length >= 6, 'hardly anybody ever went alone');
  assert.ok(grew.some(n => n === 1) && grew.some(n => n > 2), 'it always goes the same way');
  assert.ok(
    now.some(b => b.men.length === 1 && t0(b) > 40),
    'nobody lasts by themselves',
  );
  assert.ok(
    worlds.some(w => w.all.some(e => e.kind === 'lives with')),
    'nobody ever joins one of them',
  );
  function t0(b) {
    return worlds[0].t.day - b.since;
  }
});
test('one alone settles only what one can, and is not told of as many', () => {
  for (const { t, all } of worlds) {
    const name = id => t.node[id]?.name ?? t.s.names?.[id] ?? 'somebody';
    for (const b of t.bands.list.filter(b => b.first && b.men.length === 1 && t.day - b.since < 200))
      assert.ok(!/^the runaways/.test(b.name), b.name);
    for (const e of all) if (e.one) assert.ok(!/undefined|\[object/.test(told(e, name)), told(e, name));
  }
  const { t } = worlds[0],
    b = alone(t);
  b.folk.says = {};
  for (const q of ['lead', 'quarrel', 'work', 'beaten', 'days', 'strangers'])
    t.bands.folkways.asked(b, q, null, t.day, { thing: 'an owl', did: 'watched' });
  assert.deepEqual(Object.keys(b.folk.says).sort(), ['days', 'strangers']);
});
test('it is handed on to whoever lives with them, and the dead leave it behind', () => {
  const { t, all } = worlds[1],
    b = alone(t),
    [m] = b.men;
  b.folk.says = { days: { is: 'counts', of: 'an owl', did: 'watched', sure: 0.9, since: 0, n: 1 } };
  // a child who has grown up there is one of them, or goes; either way it is written down
  const c = { i: 91234, n: 'Test', age: 18, since: Math.floor(t.day) };
  t.bands.hermits.grown(b, c, { ...t.man(1, { n: 'Test' }), from: b.from, why: 'born', since: c.since }, t.day); // prettier-ignore
  assert.ok(
    all.some(e => ['grew up', 'fell out'].includes(e.kind) && (e.name === 'Test' || e.how === 'grown')),
  );
  if (b.men.length < 2) b.men.push({ ...t.man(1, { n: 'Test' }), from: b.from, why: 'born', since: 0 });
  t.bands.hermits.dies(b, m, 'age', t.day);
  assert.ok(b.first.dead !== undefined && t.bands.list.includes(b), 'it went on without them');
  assert.ok(b.folk.says.days, 'and what they did is still known');
  t.bands.hermits.dies(b, b.men[0], 'cold', t.day);
  assert.ok(!t.bands.list.includes(b), 'of the last one nothing is left');
  assert.equal(all.at(-1).kind, 'died alone');
});
test('nobody under eighteen is one of them', () => {
  for (const { t } of worlds)
    for (const b of t.bands.list)
      for (const c of b.young ?? []) assert.ok(c.age + (t.day - c.since) / 96 < 18.2, `${c.n} of ${b.name}`);
});
test('what they do every day can be seen: where it is done, and by whom', () => {
  const b = { id: 'w1', x: 0, z: 0, ways: {}, men: [{ i: 5, n: 'A' }], food: 5, wood: 5 },
    where = P => at(P, 5, (P.habit[0] + P.habit[1]) / 2);
  for (const habit of Object.keys(ASKS.days)) {
    const P = plan(b, 7, { habit }),
      o = P.habit && where(P);
    assert.ok(o && Number.isFinite(o.x + o.z + o.yaw), habit);
    if (!['walks', 'sits', 'piles'].includes(habit)) assert.ok(Math.hypot(o.x - HABIT[0], o.z - HABIT[1]) < 4, habit); // prettier-ignore
  }
  const drawn = s => {
    let n = 0;
    const see = (...v) => (v.flat(9).forEach(x => typeof x === 'number' && assert.ok(Number.isFinite(x), JSON.stringify(s))), n++, m), // prettier-ignore
      m = { block: see, pillar: see, hex: see, round: see, loft: see };
    customs(m, s, (x, z) => 0.05 * x - 0.03 * z);
    return n;
  };
  for (const days of Object.keys(ASKS.days))
    if (!['silent', 'sings'].includes(days)) assert.ok(drawn({ days, daysOf: 'a bell' }) > 3, days);
  for (const known of Object.keys(SERVES)) if (known !== 'spy') assert.ok(drawn({ known }) > 3, known);
});
