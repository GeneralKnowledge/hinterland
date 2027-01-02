// Ordinary days: everything somebody does has a reason that can be said, days differ, and what happened yesterday is in today (base/ordinary.js, street/ordinary.js, lives/ordinary.js, clerks.js).
import { copy } from './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { DOES, best, tells, says } = await import('base/ordinary.js'),
  { Street, YEAR } = await import('hinterland/js/street/rules.js'),
  { found } = await import('hinterland/js/village/found.js'),
  { Book } = await import('../../record/book.js'),
  { Lives } = await import('../../lives/days.js'),
  { net } = await import('hinterland/js/roads.js'),
  { sites } = await import('hinterland/js/steading.js'),
  { Farms } = await import('hinterland/js/homesteads/life.js'),
  { Days } = await import('hinterland/js/homesteads/days.js'),
  { Clerks } = await import('hinterland/js/clerks.js'),
  { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js');

const N = 24,
  homes = Array.from({ length: N }, (_, i) => ({ i, x: i % 2 ? 4.6 : -4.6, z: 6 + 6 * i, yaw: ((i % 2 ? -1 : 1) * Math.PI) / 2, s: 6 + 6 * i, side: i % 2 ? 4.6 : -4.6 })), // prettier-ignore
  along = { long: 6 + 6 * N, half: 5, at: (s, x, way) => (way ? [x, s, 0, 1] : [x, s]) },
  street = (seed, kept) => new Street({ homes, along, gate: [0, along.long + 20, 0, 1], store: [0, 0, 1], secs: 2100, names: [['Ser', 'Mar', 'Il', 'Tov', 'Ad'], ['ana', 'ek', 'is', 'a', 'un']], from: ['Birchholt'] }, { seed, day: 0, past: 96, kept }), // prettier-ignore
  village = seed => {
    const o = found({ seed, town: { at: [0, 0] }, village: { at: [900, 300] } }),
      L = new Lives(new Book(o.world), o.at);
    L.poor.begin?.();
    L.feasts.begin();
    L.ordinary.begin();
    return L;
  },
  // that what somebody is at is known, and both sentences are whole
  known = (x, where) => {
    const d = DOES[x.task];
    assert.ok(d, `${where}: ${x.task}`);
    assert.ok(!x.why || d.why?.[x.why], `${where}: ${x.task} because ${x.why}`);
    for (const s of [tells(x), says(x)]) assert.ok(s === null || (s && !/undefined|null|NaN|[{}]/.test(s)), `${where}: ${s}`); // prettier-ignore
  };

test('of all there is to do the most pressing that there is still time for is done', () => {
  const l = [{ task: 'rests', urge: 0.1, long: 0.01 }, { task: 'fetches', urge: 2, long: 0.2 }, { task: 'sweeps', urge: 1, long: 0.02 }]; // prettier-ignore
  assert.equal(best(l, 0.05).task, 'sweeps');
  assert.equal(best(l, 0.5).task, 'fetches');
});
test('whatever anybody of a street, a village or a farm is at, there is a reason for it that can be said', () => {
  const S = street(3);
  for (let d = 1; d < YEAR; d += 1) {
    S.advance(d + 0.001);
    for (const id in S.s.way) for (const w of S.s.way[id]) if (w[5]?.task) known(w[5], 'street');
  }
  const L = village(2);
  let n = 0;
  for (let d = 0; d < 40; d++) {
    L.step();
    for (const x of L.ordinary.s.plan) (known(x, 'village'), n++);
  }
  assert.ok(n > 200, `${n} things in forty days`);
  const t = new Trade(net(), new Ledger({}), 5, null, 200),
    f = new Farms(sites, () => t);
  t.advance(260);
  f.begin(5, 260);
  const days = new Days(f, 2100, 5);
  for (let d = 261; d < 261 + YEAR; d += 11) {
    t.advance(d);
    f.advance(d);
    for (const o of sites.slice(0, 4))
      for (const h of f.s.at[o.id].homes)
        for (const p of h.folk) for (const s of days.plan(o, h, p, d)) if (s.task) known(s, 'farm');
  }
});
test('no two days of a street are alike, and nobody is at one thing from morning to evening', () => {
  const S = street(4);
  let kinds = 0,
    days = 0,
    same = 0;
  const last = {};
  for (let d = 1; d <= 60; d++) {
    S.advance(d + 0.001);
    for (const p of Object.values(S.s.people)) {
      if (S.age(p) < 14 || p.ill > 0 || S.of(p).home === null) continue;
      const l = S.s.way[p.id].map(w => w[5]?.task).filter(Boolean);
      if (!l.length) continue;
      const sig = l.join();
      days++;
      kinds += new Set(l).size;
      same += last[p.id] === sig;
      last[p.id] = sig;
    }
  }
  assert.ok(kinds / days > 5, `${kinds / days} different things a day`);
  assert.ok(same / days < 0.15, `${same} of ${days} days as the one before`);
});
test('whoever has neither bread nor coin has no midday meal, and says why', () => {
  const meals = poor => {
    const n = { lunch: 0, fasts: 0 };
    for (const seed of [5, 6, 7]) {
      const S = street(seed);
      for (let d = 21; d < 27; d++) {
        if (poor) for (const h of Object.values(S.s.houses)) Object.assign(h, { bread: 0, coin: 0 });
        S.advance(d + 0.001);
        for (const id in S.s.way) for (const w of S.s.way[id]) if (w[5]?.task in n) n[w[5].task]++;
      }
    }
    return n.fasts / (n.lunch + n.fasts);
  };
  const [as, without] = [meals(false), meals(true)];
  assert.ok(
    without > 0.2 && without > 3 * as,
    `${as} of the meals are left out, ${without} when nobody has anything`,
  );
});
test('whoever has lost somebody goes to the grave in the weeks after it, and not for ever', () => {
  let soon = 0,
    others = 0,
    near = 0,
    far = 0;
  for (let seed = 1; seed <= 3; seed++) {
    const S = street(seed);
    for (let d = 1; d <= YEAR; d++) {
      S.advance(d + 0.001);
      for (const p of Object.values(S.s.people)) {
        if (S.age(p) < 14) continue;
        const went = S.s.way[p.id]?.some(w => w[5]?.task === 'grave');
        if (p.lost) (near++, (soon += went));
        else (far++, (others += went));
      }
    }
  }
  assert.ok(soon > 0, 'somebody goes');
  assert.ok(soon / near > 5 * (others / far), `${soon} of ${near}, ${others} of ${far}`);
});
test('a dirty house is swept, and a house that nobody can sweep gets dirty', () => {
  const S = street(6);
  let n = 0;
  for (let d = 1; d <= 30; d++) {
    S.advance(d + 0.001);
    for (const id in S.s.way) n += S.s.way[id].some(w => w[5]?.task === 'sweeps' && w[5].why === 'dirt');
  }
  assert.ok(n > 10, `${n} sweepings`);
});
test('a street that was saved in the middle of a day goes on with its ordinary days as if nothing had been', () => {
  const a = street(7);
  a.advance(33.4);
  const b = street(7, copy(a.s));
  a.advance(70.2);
  b.advance(70.2);
  assert.deepEqual(copy(a.s), copy(b.s));
});
test('the clerk writes down what is open, copies what was judged, and sorts papers when there is nothing', () => {
  const D = 12,
    made = (open, last, weekday = 2) => {
      const city = {
          secs: 2100,
          offices: {
            door: () => ({ yaw: 0 }),
            front: () => [0, 0],
            rules: {
              weekday,
              on: true,
              local: id => id,
              street: {
                s: { people: { p: { h: 1 } } },
                of: () => ({ home: 0 }),
                home: [{}],
                front: () => [3, 3],
                face: () => 0,
              },
              cases: { s: { open, last }, trade: { day: D }, is: id => (id ? { name: id === 'p' ? 'Marek' : 'Ilana' } : null), record: () => [1] }, // prettier-ignore
            },
          },
        },
        l = new Clerks(city).day(D);
      for (const s of l) known(s, 'clerk');
      return l.map(s => s.task);
    },
    quiet = made([], []),
    busy = made([{ id: 1, brought: 11, to: 'o', thinks: 'p' }], [{ id: 2, done: 10, thinks: 'p' }]),
    court = made([{ id: 1, brought: 11, to: 'o', thinks: 'p' }], [], 6);
  assert.ok(!quiet.includes('petitions') && quiet.includes('sorts'));
  for (const t of ['petitions', 'copies', 'looksup', 'summons']) assert.ok(busy.includes(t), t);
  assert.ok(court.includes('attends') && !court.includes('summons'));
});
