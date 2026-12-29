// How a city buries its great ones (base/dear.js, base/funeral.js, base/backlash.js, the common cloth in base/clothes.js): what the day is like follows from how
// loved they were and how they died, nobody jumps, and no two walk alike.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js'),
  { Funeral } = await import('base/funeral.js'),
  { Backlash } = await import('base/backlash.js'),
  { outfit, inOne, KIT } = await import('base/clothes.js'),
  set = net(),
  city = (seed = 5, day = 40) => {
    const t = new Trade(set, new Ledger(), seed);
    t.advance(day);
    return { t, C: t.court('free'), D: t.court('free').dear };
  },
  lead = D => {
    const s = D.s;
    s.lead ??= { id: 'l99', name: 'Odo', born: -4000, since: 0, just: 0.8, bold: 0.8, greed: 0.1, skill: 0.8, dear: 0.3, quarrel: 0 }; // prettier-ignore
    return s.lead;
  };

test('the more loved, the more people come, and hardly anybody for whoever nobody liked', () => {
  const turn = dear => {
    const { C, D } = city();
    C.c.trust = dear;
    return D.dies(C.ruler);
  };
  const [bad, fair, good] = [0.05, 0.45, 0.9].map(turn);
  assert.ok(bad.turn < fair.turn && fair.turn < good.turn, `${bad.turn} ${fair.turn} ${good.turn}`);
  assert.ok(bad.plain < good.plain);
  assert.equal(good.kind, 'coffin');
  const n = R => Array.from({ length: 1000 }, (_, i) => i).filter(i => city.d.comes(R, i, 0)).length;
  city.d = city().D;
  assert.ok(n(good) > 2 * n(bad), `${n(bad)} ${n(good)}`);
});

test('a preacher whom people loved and the judge condemned: a fire on the market, one cloth, and then the judge’s house or the seat', () => {
  const { C, D } = city(),
    L = lead(D);
  L.dear = 0.8;
  const R = D.dies(L, 'condemned', C.holder('judge')?.name ?? 'Ketta');
  assert.equal(R.kind, 'pyre');
  assert.ok(R.plain > 0.7);
  assert.ok(R.level >= 1 && ['judge', 'seat'].includes(R.at), JSON.stringify(R));
  // one whom nobody knew, and who died in bed: nothing is thrown
  const E = city().D;
  lead(E).dear = 0.1;
  assert.equal(E.dies(E.lead).level, 0);
});

const flat = () => 0,
  way = [[0, 0], [0, 40], [30, 60], [30, 110]], // prettier-ignore
  ids = (from, n) => Array.from({ length: n }, (_, i) => from + i),
  funeral = kind =>
    new Funeral({ id: 3, way: kind === 'pyre' ? way.slice(0, 3) : way, up: flat, wide: () => 3, kind, halt: 76, says: 60, dais: { x: 34, z: 58, yaw: 1, high: 0.7, y: 0 }, bearers: ids(1, 6), front: ids(10, 12), back: ids(30, 8), kin: ids(50, 4), court: ids(60, 4), speaker: 70, watch: ids(100, 60).map((id, i) => ({ id, x: i % 2 ? 3 : -3, z: 3 + i / 2, yaw: 0, s: 3 + i / 2, joins: i % 3 === 0, fond: 0.5 })), armed: kind !== 'pyre', burns: 120 }); // prettier-ignore

test('nobody in the procession jumps, and it comes to an end', () => {
  for (const kind of ['coffin', 'bier', 'pyre']) {
    const f = funeral(kind),
      dt = 0.25;
    assert.ok(f.long > 100 && f.long < 2000);
    for (const id of f.who.keys()) {
      let was = null;
      for (let t = 0; t < f.long; t += dt) {
        const o = f.at(id, t);
        if (o) {
          assert.ok(Number.isFinite(o.x + o.y + o.z + o.yaw), `${kind} ${id} ${t}`);
          if (was) assert.ok(Math.hypot(o.x - was.x, o.z - was.z) < 5 * dt, `${kind}: ${id} jumps at ${t}: ${Math.hypot(o.x - was.x, o.z - was.z)}`); // prettier-ignore
        }
        was = o;
      }
    }
    const B = f.body(f.T.halt + 10);
    assert.equal(B.on, kind === 'pyre' ? 'pyre' : 'stand');
    assert.equal(f.body(f.T.halt / 2).on, 'shoulders');
  }
});

test('those who carry it are under it, and those who march do not step alike', () => {
  const f = funeral('coffin'),
    B = f.body(60);
  for (let id = 1; id < 7; id++) {
    const o = f.at(id, 60);
    assert.ok(Math.hypot(o.x - B.x, o.z - B.z) < 1.6, `${id}`);
  }
  const l = ids(10, 12).map(id => {
    const [a, b] = [f.at(id, 40), f.at(id, 90)];
    return Math.hypot(b.x - a.x, b.z - a.z).toFixed(3);
  });
  assert.ok(new Set(l).size > 3, l.join());
});

test('a crowd before a house: they stand only where there is room, throw, and are gone in the end', () => {
  const wall = (x, z) => !(z > 66 && x > 32),
    who = ids(1, 60).map((id, i) => ({ id, x: (i % 8) - 4, z: Math.floor(i / 8) - 3, yaw: 0 })),
    b = new Backlash({ id: 2, way: way.slice(0, 3), up: flat, who, guard: ids(200, 6), at: { x: 30, z: 72, yaw: Math.PI, wide: 8, deep: 6 }, level: 2, held: false, free: wall }); // prettier-ignore
  let thrown = 0;
  for (let t = b.there + 5; t < b.turns; t += 0.5) thrown = Math.max(thrown, b.thrown(t).length);
  assert.ok(thrown > 0);
  assert.ok(b.fire(b.lit + 60) > 0.5 && b.fire(b.lit - 5) === 0);
  const there = who.map(w => b.at(w.id, b.lit)).filter(Boolean);
  assert.ok(there.length > 50);
  assert.ok(there.filter(o => !wall(o.x, o.z) && !o.go).length < 4);
  assert.ok(who.every(w => !b.at(w.id, b.long + 1)));
});

test('one cloth for all of them, and still everybody’s own', () => {
  const l = ids(1, 40).map(id => [id, outfit(id, { trade: 'farmer', age: 35 }).fit]),
    in1 = l.map(([id, fit]) => inOne(id, fit, 0x1b191e));
  assert.ok(in1.every(f => f[0] & KIT.gown && !(f[0] & KIT.apron)));
  assert.ok(new Set(in1.map(f => f[1])).size > 10, 'not one pot');
  for (const f of in1) for (const s of [16, 8, 0]) assert.ok(((f[1] >> s) & 255) < 60, 'dark');
  assert.equal(inOne(1, l[0][1], 0x1b191e), in1[0], 'kept, not made again in each frame');
});
test('the coffin lies on the shoulders of those who carry it, and beside their heads', async () => {
  const { TOP, Touch } = await import('base/touch.js'),
    { Moves, Mover, PARTS } = await import('base/moves.js'),
    { AtWork, shoulder } = await import('base/atwork.js'),
    tall = [1.05, 1.03, 1.01, 1, 0.97, 0.96],
    ids = [3, 14, 15, 92, 65, 35],
    f = new Funeral({ way: [[0, 0], [0, -60]], up: (x, z) => z * 0.05, halt: 50, bearers: ids, tall: i => tall[ids.indexOf(i)] }), // prettier-ignore
    t = f.T.out + 12,
    M = new Moves();
  ids.forEach((id, i) => {
    const m = new Mover(id),
      work = new AtWork(id),
      touch = new Touch();
    let at, sh;
    for (let u = t - 1.5; u < t; u += 1 / 30) {
      const p = { id, tall: tall[i], gear: -1, ...f.at(id, u) };
      m.hands = (M, a, dt) => {
        touch.pose(M, a, dt, p.touch, p, p.tall, work.arm);
        sh = shoulder(a, p.touch.load.x > p.x ? 1 : 0).map(v => v * p.tall);
      };
      m.show(M, p, 0.75, 1 / 30, u, new Float32Array(PARTS * 8), 0);
      at = p;
    }
    const { load } = at.touch,
      side = Math.hypot(load.x - at.x, load.z - at.z),
      over = load.y - load.r - (at.y + sh[1] + (TOP - 1.42) * at.tall);
    assert.ok(Math.abs(over) < 0.035, `${id}: the pole is ${(over * 100).toFixed(1)} cm over the shoulder`);
    assert.ok(side > 0.11 && side < 0.19, `${id}: ${side.toFixed(2)} from the middle of them`);
    assert.ok(touch.w.some(w => w > 0.95), `${id}: no hand on it`); // prettier-ignore
  });
});

const { Places, Comers } = await import('hinterland/js/comers.js');
test('soldiers along the way honour the dead as one, and lower their points only while it passes; whoever looks on does everything in their own time', () => {
  const lines = ids(300, 12).map((id, i) => ({ id, x: 2.6 * (i % 2 ? 1 : -1), z: 6 + i, yaw: 0 })),
    watch = ids(400, 160).map((id, i) => ({ id, x: 20 + (i % 13), z: 20 + Math.floor(i / 13), fond: 0.8 })),
    f = new Funeral({ id: 5, way, up: flat, wide: () => 6, halt: 40, honours: true, lines, watch, bearers: ids(1, 6), front: ids(20, 12), back: ids(40, 8) }); // prettier-ignore
  const t = f.T.halt + 9,
    all = [...f.who]
      .filter(([, q]) => ['front', 'back', 'lines'].includes(q.role))
      .map(([id]) => f.at(id, t));
  assert.ok(all.length > 30 && all.every(o => o.act === 'honours' && o.time === all[0].time));
  assert.ok(lines.some(o => f.at(o.id, 1).act === 'atrest'));
  let least = 1;
  for (let u = f.T.out; u < f.T.halt; u += 5) {
    const does = {};
    for (const { id } of watch) does[f.at(id, u).act] = (does[f.at(id, u).act] ?? 0) + 1;
    least = Math.min(least, 1 - Math.max(...Object.values(does)) / watch.length);
  }
  assert.ok(least > 0.35, `never more than two in three do the same: ${least}`);
  // and they do not all change at once
  let most = 0;
  for (let u = 40; u < 80; u += 0.5) most = Math.max(most, watch.filter(({ id }) => f.at(id, u).act !== f.at(id, u + 0.5).act).length); // prettier-ignore
  assert.ok(most < 14, `${most} change in the same half second`);
});
test('two carry somebody at two corners, and four at four', () => {
  for (const n of [2, 4]) {
    const f = new Funeral({ way, up: flat, halt: 40, bearers: ids(1, n) }),
      B = f.body(60),
      l = ids(1, n).map(id => f.at(id, 60));
    const [x, z] = ['x', 'z'].map(k => l.reduce((s, o) => s + o[k], 0) / n);
    assert.ok(Math.hypot(x - B.x, z - B.z) < 0.15, 'it is held up at its middle');
  }
});
test('places in a crowd: the nearest first, nobody on top of anybody, and none where nobody can stand', () => {
  const p = new Places([5, 5], x => x < 20),
    l = Array.from({ length: 1500 }, () => p.next());
  assert.ok(l.every(q => q && q[0] < 20));
  const far = (a, b) => l.slice(a, b).reduce((s, q) => s + Math.hypot(q[0] - 5, q[1] - 5), 0) / (b - a);
  assert.ok(far(0, 200) < far(600, 800) && far(600, 800) < far(1300, 1500));
  let least = 9;
  for (let i = 0; i < 400; i++) for (let j = 0; j < i; j++) least = Math.min(least, Math.hypot(l[i][0] - l[j][0], l[i][1] - l[j][1])); // prettier-ignore
  assert.ok(least > 0.4, `${least}`);
});
test('whoever comes in from the country walks to their place and home again, and never jumps', () => {
  const site = {
      gates: [{ at: (v, u) => [60 + v, u] }, { at: (v, u) => [u, -60 - v] }],
      net: { way: (a, b) => [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b] },
      place: () => ({ x: 0, z: 0 }),
    },
    town = { site, at: { x: 0, z: 0 }, up: flat, kind: { dyes: [1, 2], look: 3, def: { dye: 2 } }, folk: [{ p: { folk: 1 } }], funerals: { middle: [0, 0] } }, // prettier-ignore
    c = new Comers(town),
    l = c.come(40);
  assert.equal(new Set(l.map(m => m.p.id)).size, 40);
  assert.ok(l.every(m => m.p.id > 4000));
  l.forEach((m, i) => c.sets(m, (i % 8) - 4, Math.floor(i / 8) - 2));
  for (const m of l) {
    let was = null,
      there = 0;
    for (let t = -500; t < 1200; t += 0.5) {
      const o = {},
        on = c.on(m, t, o, 600);
      if (on === false) Object.assign(o, { x: m.trip.x, z: m.trip.z });
      if (on === null) was = null;
      else {
        if (was) assert.ok(Math.hypot(o.x - was.x, o.z - was.z) < 1.6, `${m.i} at ${t}`);
        was = o;
      }
      if (on === false) there++;
    }
    assert.ok(there > 1200 && was === null, 'they were there all the while, and are gone in the end');
    assert.equal(c.on(m, -10, {}, 600), false);
  }
});
