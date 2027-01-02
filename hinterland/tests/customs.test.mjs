// What villagers do besides their work (js/customs.js): it can be looked up for any day, everybody is in one place at a time, and nobody stands in the tun.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const tag = () => ({
  style: {},
  append() {},
  setAttribute() {},
  addEventListener() {},
  replaceChildren() {},
});
globalThis.document = { createElement: tag, getElementById: () => null, head: tag(), body: tag() };
globalThis.addEventListener ??= () => {};
globalThis.matchMedia ??= () => ({ matches: false });
const { Customs } = await import('hinterland/js/customs.js'),
  { aleplace, brewday } = await import('base/alehouse.js'),
  { USES } = await import('base/uses.js'),
  { GESTURES } = await import('base/gestures.js'),
  CLIPS = { ...(await import('base/moves-data.js')).CLIPS, ...GESTURES },
  { pace } = await import('base/rounds.js'),
  roofs = await import('base/homes.js'),
  { layOut } = roofs,
  { hash } = await import('base/random.js'),
  { sample } = await import('hinterland/js/map.js');

const far = () => 50;
// Villages lie on ground that is levelled for them, so these stand on the most level there is thereabouts.
const LEVEL = [];
for (let i = 0; i < 900; i++) {
  const x = -3000 + 100 * (i % 30),
    z = 2400 + 100 * Math.floor(i / 30),
    l = [...Array(13).keys()].map(k => sample(x + (k && 36 * Math.cos(k)), z + (k && 36 * Math.sin(k))));
  LEVEL.push([Math.max(...l) - Math.min(...l), x, z]);
}
LEVEL.sort((a, b) => a[0] - b[0]);
function village(n) {
  const people = {},
    world = {
      set: null,
      s: { places: {}, people },
      age: p => p.years,
      at: id => Object.values(people).filter(p => p.home === id),
    },
    id = 'v' + n,
    h = {
      id,
      x: LEVEL[n][1],
      z: LEVEL[n][2],
      y: 0,
      side: 1,
      fields: [{ x: 26, z: 5, w: 5, d: 7, c: 1, s: 0 }],
      spots: [{ x: 0, z: 0, r: 6 }],
      world,
    };
  h.y = sample(h.x, h.z);
  if (n > 2) h.fields = [0, 1, 2].map(i => ({ x: 34 * Math.sin(i * 2.1 + n), z: 34 * Math.cos(i * 2.1 + n), w: 9, d: 13, c: Math.cos(i), s: Math.sin(i), used: true })); // prettier-ignore
  layOut(h, far, 9);
  world.s.places[id] = { folk: 'us', houses: h.plots.length };
  for (let i = 1; i <= 26; i++)
    people[n * 100 + i] = { id: n * 100 + i, name: i % 2 ? 'Osana' : 'Dudd', home: id, house: i % h.plots.length, parents: [], health: 1, job: i === 1 ? 'leader' : i < 4 ? 'guard' : 'farmer', years: i > 20 ? i - 17 : 18 + i }; // prettier-ignore
  return h;
}
const villages = [0, 1, 2, 3, 4, 5].map(n => village(n)),
  shown = new Map(),
  geese = [0, 1, 2].map(i => ({ id: '1.goose.' + i, kind: 'goose', house: 1 })),
  // in every village somebody has come by on the road (base/pedlars.js), two in the first
  rovers = ['quack', 'prophet', 'pedlar', 'tinker', 'grinder', 'quack', 'tinker'].map((kind, i) => ({ id: 900 + i, i: 900 + i, kind, name: 'Orrek', at: 'v' + (i % 6), came: 9.4 + i / 100, goes: 16, stock: 3, coin: 4, heard: [] })), // prettier-ignore
  book = {
    list: rovers,
    age: () => 34,
    at: (id, d) => rovers.filter(r => r.at === id && d > 9 && d < r.goes),
    here: (id, d) => rovers.filter(r => r.at === id && d >= r.came && d < r.goes),
  },
  g = {
    roads: { trade: { pedlars: book, set: { nodes: rovers.map(r => ({ id: r.at })) } } },
    edge: { road: far },
    hint() {},
    yard: { teams: [], at: id => (id === 'v2' ? geese : []) },
  },
  make = () => {
    const c = new Customs(g, { thing: (id, at, b) => shown.set(id, b), drop: id => shown.delete(id) }, () => villages); // prettier-ignore
    for (const h of villages) c.tend({ x: h.x, z: h.z }, 0, true);
    return c;
  },
  customs = make(),
  of = h => customs.known.get(h.id);

test('everybody has one thing to do at a time, that people know how to do, near the house where it is done', () => {
  let n = 0;
  for (const h of villages)
    for (let date = 0; date < 40; date++)
      for (const [id, l] of customs.day(of(h), date)) {
        const p = h.world.s.people[id];
        assert.ok(p);
        l.sort((a, b) => a[0] - b[0]).forEach(([from, to, what], i) => {
          n++;
          assert.ok(from < to && from >= 0 && to <= 0.7, `${from} to ${to}`);
          assert.ok(!i || l[i - 1][1] <= from, 'two things at once');
          for (const q of [what, ...(what.turns ?? [])]) {
            assert.ok(!q.act || USES[q.act] || CLIPS[q.act], q.act);
            assert.ok(!q.carry || USES[q.carry]?.walks, q.carry);
          }
          assert.ok(Math.hypot(what.at[0] - h.x, what.at[1] - h.z) < 110);
          if (USES[what.act]?.seat) assert.ok(what.seat);
          if (what.turns) assert.ok(pace(what.turns, 0, 50), 'a round has to fit into the 54 seconds of a stretch: ' + what.says); // prettier-ignore
        });
      }
  assert.ok(n > 500, `only ${n}`);
});
test('a chore begins with one of the pieces base/people.js cuts a day into, on any day: otherwise they set out late, and are gone before they arrive', () => {
  let n = 0;
  for (const h of villages)
    for (const date of [1, 7, 130])
      for (const [id, l] of customs.day(of(h), date))
        for (const [from, to, what] of l.filter(q => q[2].task)) {
          const at = (date + from + hash(id, 1, 895) * 0.03) / 0.03;
          assert.ok(Math.abs(at - Math.round(at)) < 1e-3, `${what.task}: ${at}`);
          n += to - from > 0.05;
        }
  assert.ok(n > 30, `only ${n} of them last longer than the walk there`);
});
test('ale is brewed in every village, by one house after another, and whoever asks again is told the same', () => {
  const again = make();
  for (const h of villages) {
    const by = new Set();
    for (let date = 0; date < 60; date++) {
      const a = JSON.stringify([...customs.day(of(h), date)]);
      assert.equal(JSON.stringify([...again.day(again.known.get(h.id), date)]), a);
      const b = customs.all[0],
        s = b.stage(of(h), date + 0.3);
      if (s) by.add(b.house(of(h), s.no)?.i);
    }
    assert.ok(by.size >= 3, `${h.id}: only houses ${[...by]}`);
  }
});
test('there is room before every door, and nobody stands in anything', () => {
  for (let k = 0; k < 200; k++) {
    const p = { w: 5 + 1.6 * hash(k, 1, 1), d: 4 + 0.7 * hash(k, 2, 1), h: 2, seed: hash(k, 3, 1) },
      o = aleplace(p, k),
      apart = (a, b, d, what) => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > d, `${k}: ${what}`);
    apart(o.tun, o.fire, 1.2, 'the tun is in the fire');
    apart(o.stand, [o.door, -p.d / 2], 0.9, 'casks before the door');
    for (const q of o.benches) {
      apart([q.x, q.z], o.fire, 0.7, 'a bench in the fire');
      apart([q.x, q.z], o.tun, 0.7, 'a bench in the tun');
      apart([q.x, q.z], o.serve, 0.6, 'a bench where ale is served');
    }
    assert.ok(o.room.length >= 3, `${k}: room for ${o.room.length}`);
    for (const q of o.room) assert.ok(q[1] < -p.d / 2 - 0.4, `${k}: inside the wall`);
  }
});
test('what is drawn stays small', async () => {
  const { Mason } = await import('base/blocks.js');
  for (const at of ['mash', 'wait', 'ready']) {
    const b = new Mason(0.4);
    brewday(b, { w: 5.5, d: 4.2, h: 2, seed: 0.4 }, 3, at);
    assert.ok(b.p.length / 9 < 9000, `${at}: ${b.p.length / 9} triangles`);
  }
});
test('some roof is always due, strip by strip, and whoever is on it stands on the straw and not in it', () => {
  const { roofOf } = roofs,
    T = customs.all[1];
  let days = 0,
    on = 0;
  for (const h of villages) {
    const v = of(h);
    for (let date = 0; date < 96; date++) {
      const job = T.now(v, date);
      if (!job) continue;
      days++;
      assert.ok(date % 96 < 0.8 * 96, 'nobody thatches in winter');
      assert.notEqual(customs.all[0].at(v, date), job.i, 'they brew under the ladder');
      assert.ok(T.laid(job, date + 0.6) > T.laid(job, date), 'nothing gets done');
      assert.equal(T.laid(job, date + 0.9), T.laid(job, date + 1), 'straw laid at night');
      const roof = roofOf(job.p, job.i ? {} : { means: 0.8 });
      for (const [, l] of customs.day(v, date))
        for (const [, , what] of l)
          for (const q of what.turns ?? [])
            if (q.act === 'thatch') {
              on++;
              const y = v.ground(q.x, q.z) + q.up - h.y,
                low = roof.on(job.e, 0, 0)[1] - 0.6,
                top = roof.on(job.e, 0, 1)[1] + 0.6;
              assert.ok(y > low && y < top, `${y} is not between ${low} and ${top}`);
            }
    }
  }
  assert.ok(days > 40 && on > 100, `${days} days, ${on} times`);
});
test('children work and play: everybody in a game goes by the same clock, nobody jumps, and nobody plays in a house', () => {
  const seen = new Set(),
    C = customs.children;
  for (const h of villages.slice(1, 5)) {
    const v = of(h);
    for (let date = 0; date < 96; date += 5)
      for (const [id, l] of customs.day(v, date))
        for (const [from, to, what] of l) {
          if (!what.live) continue;
          const p = h.world.s.people[id];
          let was = null;
          for (let day = date + from + 0.001; day < date + to; day += 1 / 2100) {
            const q = what.live(day, 2100);
            assert.ok(Number.isFinite(q.x + q.z), what.says);
            assert.ok(Number.isFinite(q.yaw ?? 0));
            if (q.act) seen.add(q.act);
            assert.ok(!q.act || USES[q.act] || CLIPS[q.act], q.act);
            if (was) {
              const d = Math.hypot(q.x - was.x, q.z - was.z);
              assert.ok(d < 4.2, `${p.name} jumps ${d} m: ${what.says}`);
            }
            was = q;
          }
          assert.ok(Math.hypot(was.x - h.x, was.z - h.z) < 110, what.says);
        }
    assert.ok(C.note(v, 95));
  }
  for (const k of ['switch', 'clapper', 'hoop', 'horse', 'grope', 'plough'])
    assert.ok(seen.has(k), `never any ${k}`);
});
test('most of a village has its supper round a pot, those in the fields get their dinner brought, and in winter they stay in', () => {
  const meals = customs.all.at(-1);
  let people = 0,
    sup = 0,
    fed = 0,
    out = 0;
  for (const h of villages) {
    const v = of(h);
    for (let date = 0; date < 96; date += 7) {
      const all = [...customs.day(v, date).values()].flat(),
        eat = all.filter(q => ['munch', 'supground'].includes(q[2].act)),
        pots = meals.things(v, date + 0.65);
      if (!meals.warm(date)) {
        assert.equal(eat.length + pots.length, 0, 'they sit in the snow');
        continue;
      }
      people += Object.values(h.world.s.people).filter(p => p.home === h.id && p.job !== 'guard').length;
      const at = eat.filter(q => q[2].act === 'supground');
      sup += at.length;
      for (const [i, a] of at.entries())
        for (const b of at.slice(i + 1))
          assert.ok(Math.hypot(a[2].at[0] - b[2].at[0], a[2].at[1] - b[2].at[1]) > 0.6, 'on one another’s lap'); // prettier-ignore
      out += h.fields.length ? 1 : 0;
      fed += eat.some(q => q[2].carry === 'dinner') ? 1 : 0;
    }
  }
  assert.ok(sup > people * 0.6, `${sup} of ${people} have a supper`);
  assert.ok(fed > out * 0.7, `${fed} of ${out} fields are brought a dinner`);
});

test('whoever has come by on the road has a place of their own, and the village goes to look', () => {
  const S = customs.strangers;
  for (const h of villages) {
    const v = of(h);
    for (const r of book.at(h.id, 12)) {
      const p = S.place(v, r);
      assert.ok(p, `${r.kind} in ${h.id}`);
      for (const m of h.plots)
        assert.ok(Math.hypot(h.x + m.x - p.x, h.z + m.z - p.z) > m.r + 1.9, 'not in a house');
    }
    const [a, b] = book.at(h.id, 12).map(r => S.place(v, r));
    if (b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 12);
    for (const [, , , w] of S.plan(v, 12, h.world.at(h.id), () => true))
      assert.ok(Math.hypot(w.at[0] - h.x, w.at[1] - h.z) > 3.6, 'in the logs round the fire');
    let looks = 0;
    for (let d = 10; d < 16; d++) looks += S.plan(v, d, h.world.at(h.id), () => true).length;
    assert.ok(looks > 20, `${looks} looks in ${h.id}`);
    assert.ok(S.things(v, 12.3).length === book.at(h.id, 12).filter(r => r.kind !== 'quack').length);
    assert.equal(S.things(v, 12.8).length, 0);
    // and one of them, all day, never jumps further than a few steps, and does what people know how to do
    for (let t = 0; t < 1; t += 0.003) {
      const l = [],
        carts = [];
      g.edge.customs = { near: [v] };
      S.show(
        (r, o) => l.push([r, o]),
        carts,
        12 + t,
        (x, z) => sample(x, z),
      );
      delete g.edge.customs;
      for (const [r, o] of l) {
        const p = S.place(v, r);
        assert.ok(Math.hypot(o.x - p.x, o.z - p.z) < 4 && Number.isFinite(o.yaw));
        if (o.act) assert.ok(USES[o.act] || CLIPS[o.act], o.act);
      }
      assert.equal(l.length, t < 0.03 || t > 0.66 ? 0 : book.at(h.id, 12).length);
      assert.equal(carts.length, book.at(h.id, 12).filter(r => r.kind === 'quack').length);
    }
  }
  for (const r of rovers) {
    const st = { bag: { coin: 9, food: 0 }, kit: {}, hp: 0.9 },
      told = Array.from({ length: 6 }, (_, n) => { S.g.date = () => 12.2; S.g.st = { seed: 1 }; S.g.roads.name1 = id => id; r.from = 'v0'; r.why = 'debt'; S.g.roads.trade.ledger = { s: { deeds: [] } }; return S.says(r, n); }); // prettier-ignore
    assert.ok(
      told.every(s => s && !/undefined|null|NaN/.test(s)),
      told.join('|'),
    );
    book.earns = (q, n) => (q.coin += n);
    for (const o of S.offers(r, st)) o.act();
    assert.ok(st.bag.coin < 9);
  }
});
test('where there is a well the washing is carried there and back, and lies on the grass until it is taken in', () => {
  const c = make(),
    house = c.all.find(q => q.constructor.name === 'Household');
  let carried = 0,
    lay = 0;
  for (const h of villages) {
    h.well ??= { x: 3, z: 9 };
    for (let date = 0; date < 40; date++)
      for (const [, l] of c.day(c.known.get(h.id), date)) {
        const w = l.filter(q => q[2].task === 'washes').sort((a, b) => a[0] - b[0]);
        if (!w.some(q => q[2].carry)) continue;
        carried++;
        assert.deepEqual(w.slice(-2).map(q => [q[2].act, q[2].carry]), [['rub', 'washing'], ['pick-up', 'washing']]); // prettier-ignore
        assert.ok(
          w.every((q, i) => !i || Math.abs(q[0] - w[i - 1][1]) < 1e-5),
          'one thing after the other',
        );
        const at = (t, what) => house.things(c.known.get(h.id), date + t).filter(q => q.id.startsWith(what));
        assert.ok(at(w.at(-2)[1] - 0.01, 'washes').length, 'no tub at the well');
        const l2 = at(w.at(-1)[1] + 0.001, 'dries');
        assert.ok(l2.length, 'nothing on the grass');
        lay += l2[0].make().b.geometry ? 1 : 0;
        assert.equal(at(0.7, 'dries').length, 0, 'it is taken in before the night');
      }
  }
  assert.ok(carried > 10 && lay === carried, `${carried} times carried, ${lay} times spread`);
});
