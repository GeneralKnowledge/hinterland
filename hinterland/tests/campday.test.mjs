// The working day of a band in the wild (base/campday.js), without a picture: that it can be lived, and that something comes of it.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { plan, at, yardAt, loads, living } = await import('base/campday.js'),
  { way, dens, AT } = await import('base/camp.js'),
  { USES } = await import('base/uses.js'),
  { CLIPS } = await import('base/moves-data.js'),
  { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js');

const WAYS = {
    wolf: { sign: 'wolf', fours: 1, skins: 1, call: 1, ink: 'ash', drums: 1 },
    stag: { sign: 'stag', fours: 0, skins: 0.6, call: 0.4 },
    raven: { sign: 'raven', fours: 0, skins: 0.6, call: 0.3, ink: 'red' },
    none: { sign: null, fours: 0, skins: 0, call: 0 },
  },
  band = (n, ways, o) => ({ id: 'w1', men: Array.from({ length: n }, (_, i) => ({ i: 1000 + i * 7, n: 'x' + i, since: -99 })), young: [{ i: 90001, n: 'Pip', age: 7, since: 0 }, { i: 90002, n: 'Wren', age: 9, since: 0 }], racks: [{ kind: 'deer', since: 8 }], hides: 1, wood: 4, food: 30, ways, ...o }), // prettier-ignore
  all = f => {
    for (const [k, ways] of Object.entries(WAYS))
      for (const n of [1, 2, 3, 5, 9, 15])
        for (const got of ['deer', 'small', null])
          for (const day of [11, 12])
            for (const gathers of [true, false]) {
              const b = band(n, ways, { today: { day, got } }),
                o = { wake: gathers ? 0.05 : 0.15, gathers, land: { water: day % 2 ? [80, 30] : null } };
              f(plan(b, day, o), b, `${k} ${n} ${got} ${day} ${gathers}`, o);
            }
  };

test('nobody jumps, stands in the fire, or does what nobody can', () => {
  all((P, b, what) => {
    assert.equal(P.who.size, b.men.length + 2, what);
    for (const id of P.who.keys()) {
      let was;
      for (let u = 0; u < 0.66; u += 0.001) {
        const o = at(P, id, u);
        assert.ok(Number.isFinite(o.x + o.z + (o.yaw ?? 0)), `${what} ${id} ${u}`);
        if (was) assert.ok(Math.hypot(o.x - was.x, o.z - was.z) < 7.7 * 2.1, `${what} ${id} jumps at ${u}`);
        assert.ok(Math.hypot(o.x, o.z) > 1.7, `${what} ${id} is in the fire at ${u} (${o.act})`);
        if (o.act) assert.ok(USES[o.act] || CLIPS[o.act], `${what}: ${o.act}`);
        if (USES[o.act]?.seat || o.act === 'sitting-idle')
          assert.ok(o.seat, `${what}: ${o.act} without a seat`);
        was = o;
      }
      const end = at(P, id, 0.655);
      assert.ok(Math.hypot(end.x, end.z) < 9, `${what}: ${P.job.get(id)} is not back by the evening`);
    }
  });
});
test('a deer goes from the wood to the frame, its hide to the beam and then to a frame of its own', () => {
  const b = band(12, WAYS.wolf, { today: { day: 11, got: 'deer' } }),
    P = plan(b, 11, {}),
    { kill: K } = P,
    acts = u => [...P.who.keys()].map(id => at(P, id, u).act);
  assert.ok(K.u < K.up && K.up < P.home && P.home < K.hung && K.hung < K.skinned && K.skinned < K.gone);
  assert.ok(P.beam[0] >= K.skinned - 0.002 && P.framed > P.beam[1]);
  const mid = (K.up + P.home) / 2;
  assert.ok(acts(mid).includes('slung') && acts(mid).includes('under'));
  const [f, s] = ['slung', 'under'].map(a =>
    [...P.who.keys()].map(id => at(P, id, mid)).find(o => o.act === a),
  );
  assert.ok(Math.abs(Math.hypot(f.x - s.x, f.z - s.z) - 2.1) < 0.3, 'both ends of the pole');
  assert.equal(yardAt(P, b, K.hung - 0.01).kill, null);
  assert.equal(yardAt(P, b, K.hung + 0.01).kill, 'whole');
  assert.equal(yardAt(P, b, K.skinned + 0.001).kill, 'skinned');
  assert.ok(
    acts((P.beam[0] + P.beam[1]) / 2).includes('scrape') && yardAt(P, b, (P.beam[0] + P.beam[1]) / 2).beam,
  );
  assert.equal(yardAt(P, b, 0.6).racks.length, b.racks.length + 1);
});
test('each sort of people has its own way of it, and wood is only fetched when there is need', () => {
  const day = (w, o) =>
      plan(band(12, WAYS[w], { today: { day: 11, got: 'deer' }, ...o }), 11, { land: { water: [60, 0] } }),
    does = P =>
      new Set([...P.who.values()].flatMap(t => t.legs.map(l => (l.more?.fours ? 'fours' : l.more?.act))));
  assert.ok(does(day('wolf')).has('fours') && does(day('wolf')).has('waterskins'));
  assert.ok(
    !does(day('none')).has('fours') && does(day('none')).has('buckets') && !does(day('none')).has('mask'),
  );
  for (const w of ['stag', 'raven']) assert.ok(!does(day(w)).has('slung') && living(WAYS[w]) !== 'hunt');
  assert.ok(day('wolf').logs.length >= 4);
  assert.equal(day('wolf', { wood: 9 }).logs.length, 0);
  assert.equal(loads({ wood: 9, men: [1, 2, 3] }), 0);
});
test('whoever is out has no work, and the same day is the same for everybody', () => {
  const b = band(9, WAYS.wolf),
    P = plan(b, 11, {}),
    [scout] = [...P.job].find(([, j]) => j === 'scout');
  b.men.find(m => m.i === scout).out = true;
  assert.equal(at(plan(b, 11, {}), scout, 0.3), null);
  const [p, q] = [0, 1].map(() => plan(band(9, WAYS.wolf), 11, {}));
  for (const id of p.who.keys()) assert.deepEqual(at(p, id, 0.234), at(q, id, 0.234));
});
test('the way through a camp goes round the fire and between the shelters', () => {
  for (const many of [3, 8, 15])
    for (let i = 0; i < 240; i++) {
      const site = i * 97;
      const a = i * 0.7,
        l = [[Math.sin(a) * 3.1, Math.cos(a) * 3.1], [Math.sin(a * 2.3) * 40, Math.cos(a * 2.3) * 40]]; // prettier-ignore
      const p = [l[0], ...way(...l, many, site), l[1]];
      for (let k = 1; k < p.length; k++)
        for (let q = 0; q <= 1; q += 0.05) {
          const x = p[k - 1][0] + (p[k][0] - p[k - 1][0]) * q,
            z = p[k - 1][1] + (p[k][1] - p[k - 1][1]) * q;
          assert.ok(Math.hypot(x, z) > 1.8, 'fire');
          for (const [X, Z] of dens(many, site))
            assert.ok(Math.hypot(x - X, z - Z) > 1, `shelter, ${many} ${i}`);
        }
    }
});
test('what they bring home is kept: hides are worked and worn, wood is burnt, and nobody runs out of either for good', () => {
  const t = new Trade(net(), new Ledger(), 4);
  let hides = 0,
    made = 0;
  for (let d = 1; d <= 60; d++) {
    t.advance(d);
    for (const b of t.bands.list) {
      assert.ok(
        b.racks.length <= AT.frames.length && b.hides >= 0 && b.hides <= 9 && b.wood >= 0 && b.wood <= 9,
      );
      if (b.today) assert.equal(b.today.day, Math.floor(t.day)); // not yet, on the day they come together
      hides += b.hides;
      made += b.men.filter(m => m.made !== undefined).length;
    }
  }
  assert.ok(hides > 0 && made > 0);
  const [b] = t.bands.list,
    n = b.men.length;
  assert.equal(t.bands.joins(b, { i: 77, n: 'Osric', from: 'x', why: 'banished' }), n < 15);
  const w = (b.wood = 3);
  t.bands.brought(b, 'wood', 2);
  assert.equal(b.wood, w + 2);
});
test('a deer goes down when they are on it and not before, and no two bands have the same hunt', () => {
  const hunt = o => plan(band(9, WAYS.wolf, { today: { day: 11, got: 'deer' }, ...o }), 11, {}),
    P = hunt({ x: 300, z: -700 }),
    { kill: K } = P,
    near = u => Math.min(...[...P.job].filter(e => e[1] === 'hunt').map(([id]) => at(P, id, u)).map(o => Math.hypot(o.x - K.x, o.z - K.z))); // prettier-ignore
  assert.ok(near(K.u) < 3.5, `${near(K.u)} m away when it falls`);
  assert.ok(near(K.u - 3 / 2100) > 8);
  const Q = hunt({ x: 1420, z: 260 }).kill;
  assert.ok(Math.hypot(Q.x - K.x, Q.z - K.z) > 5);
  // the one it all went by before is gone, and the hunt goes on where it was
  const b = band(9, WAYS.wolf, { today: { day: 11, got: 'deer' }, x: 300, z: -700 });
  b.men.shift();
  assert.equal(plan(b, 11, {}).kill.x, K.x);
});
