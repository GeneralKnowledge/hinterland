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
  // in some years nobody dies who is missed
  for (let seed = 1; seed <= 20 && (seed < 4 || near < 300); seed++) {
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
  assert.ok(soon / near > 5 * (others / (far || 1)), `${soon} of ${near}, ${others} of ${far}`);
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
test('whoever had the lantern sleeps in the morning, stands at the gate later, and is out again after the bell', () => {
  let nights = 0,
    slept = 0,
    stood = 0,
    both = 0;
  for (let seed = 1; seed <= 3; seed++) {
    const S = street(seed);
    for (let d = 1; d <= 40; d++) {
      const was = S.s.watch ?? [];
      S.advance(d + 0.001);
      if (d > 1)
        // the street only begins on the first day
        for (const id of was) {
          const p = S.s.people[id];
          if (!p || p.ill > 0 || S.of(p).trade !== 'guard') continue;
          const l = S.s.way[id].map(w => w[5]?.task);
          nights++;
          slept += l.includes('sleeps');
          stood += l.includes('guards') || l.includes('patrols');
          both += l[0] === 'watches';
        }
      for (const id of S.s.watch) assert.equal(S.s.way[id].at(-1)[5].task, 'watches');
      for (const id in S.s.way) S.s.way[id].reduce((a, w) => (assert.ok(w[0] >= a[1] - 1e-4 && w[1] >= w[0], `${id}: ${a} then ${w}`), w)); // prettier-ignore
    }
  }
  assert.ok(nights > 60, `${nights} nights`);
  assert.ok(both > 0.98 * nights, `${both} of ${nights} began the day with the lantern`);
  assert.ok(slept > 0.85 * nights && stood > 0.7 * nights, `${slept} slept and ${stood} stood, of ${nights}`);
});
test('where something has been stolen a guard comes and asks, once', () => {
  let asked = 0,
    of = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const S = street(seed);
    S.advance(20.5);
    const guard = S.houses.find(h => h.trade === 'guard' && h.home !== null && h.folk.length),
      h = S.houses.find(h => h.home !== null && h !== guard && h.trade !== 'guard');
    if (!guard || !h) continue;
    of++;
    const by = S.head(h);
    S.tell('something is missing', { by: by.id, what: 'bread', n: 1, w: 1 });
    let n = 0;
    for (let d = 21; d < 26; d++) {
      S.advance(d + 0.001);
      for (const q of S.fit(guard))
        n += S.s.way[q.id].filter(w => w[5]?.task === 'inquires' && w[5].of === by.name).length;
    }
    assert.ok(n <= 1, `${n} times`);
    asked += n;
  }
  assert.ok(of > 2 && asked > of / 2, `${asked} of ${of}`);
});
test('whoever has houses to let collects on rent day and only then, and what is broken is mended by those who are kind', () => {
  const n = { on: 0, off: 0 },
    mended = { kind: 0, not: 0 };
  for (let seed = 1; seed <= 4; seed++) {
    const S = street(seed);
    for (let d = 1; d <= YEAR; d++) {
      S.advance(d + 0.001);
      for (const id in S.s.way)
        for (const w of S.s.way[id]) {
          const x = w[5];
          if (x?.task === 'collects' && x.why === 'rent') n[d % 8 === S.RENTDAY ? 'on' : 'off']++;
        }
      const l = S.s.todo.filter(t => t[1] === 'did' && t[3] === 'looksat').map(([u, , id, , x]) => ({ u, p: S.s.people[id], q: S.s.houses[x.slice(1)] })); // prettier-ignore
      for (const { u, p, q } of l) {
        const had = q.due.broke;
        S.advance(d + u + 0.0001);
        if (had && !q.due.broke) mended[p.kind > 0.45 ? 'kind' : 'not']++;
      }
    }
  }
  assert.ok(n.on > 40 && n.off === 0, `${n.on} and ${n.off}`);
  assert.ok(mended.kind > 0, 'somebody has it mended');
  assert.ok(mended.kind > 3 * mended.not, `${mended.kind} and ${mended.not}`);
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
test('where somebody of a farm lies ill, one of the neighbours does their work in the morning', () => {
  let nights = 0,
    helped = 0;
  const t = new Trade(net(), new Ledger({}), 5, null, 200),
    farms = new Farms(sites, () => t);
  t.advance(260);
  farms.begin(5, 260);
  for (const o of sites) {
    const homes = farms.s.at[o.id].homes.filter(
      h => h.built >= 1 && h.folk.filter(p => farms.age(p) > 18).length > 1,
    );
    if (homes.length < 3) continue;
    const days = new Days(farms, 2100, 5),
      bad = homes[0].folk.find(p => farms.age(p) > 18);
    days.sick = who => (who.id === bad.id ? { needs: true, lame: true } : null);
    for (let d = 261; d < 273; d++) {
      const who = homes.slice(1).flatMap(h => h.folk.filter(p => days.plan(o, h, p, d)?.some(s => s.task === 'helps' && s.of === bad.name))); // prettier-ignore
      assert.ok(who.length < 2, 'two of them come');
      nights++;
      helped += who.length;
    }
    if (nights > 40) break;
  }
  assert.ok(nights && helped > nights / 2, `${helped} of ${nights}`);
});
test('the record house, the scribe, the hall and the post have a day out of what has come in', () => {
  const D = 12,
    made = (kind, { box = [], log = [], last = [], died = [], matter = null, weekday = 2 } = {}) => {
      const rules = {
          weekday,
          on: true,
          local: id => id,
          s: { matter },
          street: { s: { d: D, people: { p: { h: 1 } }, log: died }, of: () => ({ home: 0 }), home: [{}], front: () => [3, 3], face: () => 0 }, // prettier-ignore
          cases: { s: { open: [], last }, is: id => (id ? { name: 'Marek' } : null), record: () => [], trade: { day: D, s: { seed: 3 }, mail: { box: () => box, log: () => log } } }, // prettier-ignore
        },
        l = new Clerks({ name: 'hartholm', secs: 2100, offices: { door: () => ({ yaw: 0 }), front: () => [0, 0], rules } }).desk(kind, D); // prettier-ignore
      for (const s of l) known(s, kind);
      assert.equal(l[0].task, 'opens');
      assert.equal(l.at(-1).task, 'closes');
      for (const s of l) assert.ok(s.stay > 0 || s.until > 0, `${s.task} has no end`);
      return l.map(s => s.task);
    },
    letter = { name: 'Orsa', other: 'Ilana', by: 'o', whom: 'p', kind: 'asks', day: 5, there: 11.5 };
  for (const kind of ['records', 'scribe', 'hall', 'post']) made(kind);
  assert.ok(made('records', { last: [{ id: 2, done: 10, thinks: 'p' }] }).includes('files'));
  assert.ok(made('records', { died: [{ kind: 'died', name: 'Orsa', day: 11 }] }).includes('files'));
  assert.ok(
    !made('scribe').includes('writesfor') &&
      made('scribe', { box: [{ ...letter, day: 11 }] }).includes('writesfor'),
  );
  const post = made('post', { box: [letter], log: [letter] });
  for (const t of ['sortsletters', 'takesletter', 'looksfor']) assert.ok(post.includes(t), t);
  assert.ok(!made('post').includes('takesletter'));
  assert.ok(made('hall', { matter: { what: 'rent' } }).includes('announces'));
  assert.ok(made('hall', { matter: { what: 'rent' }, weekday: 1 }).includes('benches'));
});
test('the towns have such days too: each thing has its reason, kin and the ill and the newly dead are in it, and it costs nothing where nobody is', async () => {
  const { World } = await import('base/world.js'),
    { houseOf } = await import('base/people.js'),
    { realm } = await import('ashlar/js/realm.js'),
    { today } = await import('hinterland/js/towndays.js'),
    did = {};
  let same = 0,
    days = 0;
  for (const seed of [2, 5]) {
    const world = new World(realm(0, 1).set, seed),
      was = new Map();
    for (let d = 75; d < 130; d++) {
      world.advance(d);
      const saved = JSON.stringify(world.s);
      for (const id in world.s.places) {
        const q = world.s.places[id],
          l = world.at(id).filter(p => !p.away && p.health > 0.6);
        if (!q.folk || l.length < 8) continue;
        const v = { h: { id, world, plots: [], store: { x: 1, z: 1 }, graves: { x: 2, z: 2 } }, K: id.length, n: q.houses, home: p => houseOf(p, q.houses), age: p => world.age(p) }, // prettier-ignore
          plan = today(v, d, l);
        assert.deepEqual(today(v, d, l), plan, 'whoever asks again is told the same');
        for (const x of plan) {
          did[x.task] = (did[x.task] ?? 0) + 1;
          assert.ok(DOES[x.task]?.why[x.why], `${x.task}: ${x.why}`);
          assert.ok(!/undefined|[{}]/.test(tells(x) + says(x)), tells(x));
          assert.ok(l.some(p => `p${p.id}` === x.p), 'who is ill or away does nothing of it'); // prettier-ignore
          if (x.task === 'tends') assert.ok(world.s.people[x.with.slice(1)].health <= 0.6);
          const other = x.with && plan.find(o => o.p === x.with && o.from === x.from);
          if (['hosts', 'listens'].includes(x.task)) assert.equal(other.with, x.p);
          assert.ok(!plan.some(o => o !== x && o.p === x.p && o.from < x.to && o.to > x.from), 'one thing at a time'); // prettier-ignore
        }
        const now = plan.map(x => `${x.p}${x.task}${x.from}`).join();
        days++;
        same += was.get(id) === now;
        was.set(id, now);
      }
      assert.equal(JSON.stringify(world.s), saved, 'nothing of it is kept');
    }
  }
  for (const k of ['sweeps', 'washes', 'mends', 'visits', 'hosts', 'minds', 'dice', 'quarrels', 'makesup', 'stores', 'looksin', 'tends', 'splits']) assert.ok(did[k] > 0, `nobody ever ${k}`); // prettier-ignore
  assert.ok(same < days * 0.03, `${same} of ${days} days are like the one before`);
});
test('whoever stands guard has their dinner beside them until noon: it can be forgotten, and is mostly brought after them, or taken, and then they go without', () => {
  const n = { packed: 0, forgot: 0, brings: 0, fasts: 0 };
  for (let seed = 1; seed <= 6; seed++) {
    const S = street(seed);
    for (let d = 1; d <= 90; d++) {
      S.advance(d + 0.001);
      const ways = Object.values(S.s.way);
      for (const l of ways)
        for (const w of l) {
          const { task, why, of } = w[5] ?? {};
          if (task === 'packed') n[why === 'forgot' ? 'forgot' : 'packed']++;
          if (task === 'fasts' && why === 'forgot') n.fasts++;
          if (task !== 'brings') continue;
          n.brings++;
          const g = S.s.way[Object.keys(S.s.people).find(i => S.s.people[i].name === of && S.s.way[i]?.some(q => q[5]?.task === 'packed'))]; // prettier-ignore
          const eats = g.find(q => q[5]?.why === 'forgot');
          assert.ok(Math.hypot(eats[2] - w[2], eats[3] - w[3]) < 2, 'it is brought to where they stand');
          assert.ok(Math.abs(eats[0] - w[1]) < 0.02, `brought at ${w[1]}, eaten at ${eats[0]}`);
        }
    }
  }
  assert.ok(n.packed > 100 && n.brings >= 3, JSON.stringify(n));
  assert.ok(n.brings <= n.forgot && n.forgot + n.fasts < 0.15 * n.packed, JSON.stringify(n));
  // and somebody comes by who takes it
  const S = street(2);
  let id;
  for (let d = 20; d < 60 && !id; d++) {
    S.advance(d + 0.35);
    id = Object.keys(S.s.people).find(i => S.daily.lunch(i));
  }
  assert.ok(id && S.daily.robs(id) && !S.daily.lunch(id) && !S.daily.robs(id));
  const w = S.s.way[id].find(w => w[5]?.why === 'gone');
  assert.match(tells(w[5]), /taken/);
});
