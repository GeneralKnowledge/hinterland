// Whoever has died (js/fallen.js, base/laid.js): they stay where they fell, however many they are; somebody comes and drags them off, or nobody does; and what is kept
// of them does not grow for ever.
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
await import('hinterland/js/lands.js');
const { Fallen, plotAt, missed, robbed } = await import('hinterland/js/fallen.js'),
  { Laid, around, faded, joints, read, written } = await import('base/laid.js'),
  { Errands } = await import('base/errands.js'),
  { Moves, PART, PARTS } = await import('base/moves.js'),
  { GEAR, WEAR } = await import('base/crowd.js'),
  { skeleton } = await import('base/graves.js'),
  { Mason } = await import('base/blocks.js'),
  { moved } = await import('base/solid.js');

const M = new Moves(),
  N = PARTS * 8,
  // on their face, as the clip ends
  fallen = () => {
    const out = new Float32Array(N);
    M.write(M.sample('death-b', M.long('death-b')), out, 0);
    return out;
  },
  world = { tag: 1, age: () => 30, s: { people: {} } },
  body = (id, x, z, o = {}) => ({ how: { id, tall: 1, folk: 2, tone: 0.4, hood: 0, gear: GEAR.sword, wear: WEAR.helmet, world, p: { id, name: `N${id}`, folk: 'town' } }, x, z, yaw: 0.7, pose: fallen(), ...o }), // prettier-ignore
  // as much of People as laid.js looks at
  crowdless = () => {
    const people = { stage: { eye: { x: 0, y: 0, z: 0 } }, land: { up: () => 0 }, lying: [], fray: new Map(), list: [], hunted: 0 }; // prettier-ignore
    people.errands = new Errands(people);
    people.laid = new Laid(people);
    return people;
  },
  one = (id, x, z) => ({ id, x, z, y: 0, yaw: 0, world, p: { id, folk: 'town' } });

test('somebody comes, takes hold of them and drags them off, and goes back', () => {
  const P = crowdless(),
    l = body(100001, 10, 0),
    o = one(100002, 0, 0);
  let done = 0,
    drags = 0;
  P.lying.push(l);
  assert.ok(P.laid.fetch(o, l, { x: 10, z: 30 }, { done: () => done++ }));
  assert.ok(!P.laid.fetch(one(100003, 1, 1), l, { x: 0, z: 0 }), 'one is enough');
  let was = { ...o };
  for (let i = 0; i < 20 * 120 && P.errands.trips.size; i++) {
    const now = one(100002, 0, 0);
    P.errands.lead([now], 0.05);
    assert.ok(Math.hypot(now.x - was.x, now.z - was.z) < 0.09, 'nobody jumps');
    if (now.drags && P.errands.trips.get(100002)?.leg === 'drags') {
      drags++;
      // where laid.js says their hands are, there is something of whoever is dragged
      assert.ok(now.drags.grips.some(Boolean), 'in their hands');
      assert.ok(Math.hypot(l.x - now.x, l.z - now.z) < 2.4, 'and not left behind');
    }
    was = now;
  }
  assert.equal(done, 1);
  assert.ok(drags > 400);
  assert.ok(Math.hypot(l.x - 10, l.z - 30) < 2.6);
  assert.equal(P.fray.get(100002)?.mode, 'back');
  assert.ok(Math.hypot(was.x, was.z) < 0.5, 'where they would have been');
});

test('out of a narrow lane across which they lie, without going through its walls or wringing them', () => {
  const wall = (x, z) => Math.abs(z) > 1.6 && Math.abs(x) < 9;
  for (const [n, yaw] of [
    [1, 0.1],
    [2, 0],
    [1, 3],
    [2, 3.1],
  ]) {
    // prettier-ignore
    const P = crowdless(),
      l = body(100011 + n, 0, 0, { yaw });
    // the middle of them in the middle of the lane
    const mid = moved(l.pose, 0, PART.hips, [0, 0.95, 0]);
    l.x -= Math.cos(yaw) * mid[0] + Math.sin(yaw) * mid[2];
    l.z -= Math.cos(yaw) * mid[2] - Math.sin(yaw) * mid[0];
    P.stage.inWall = (x, y, z) => wall(x, z);
    P.lying.push(l);
    const ids = [100021, 100022].slice(0, n),
      all = () => ids.map((id, i) => one(id, -6, i - 0.5));
    let done = 0;
    assert.ok(P.laid.fetch(all(), l, { x: 14, z: 6 }, { done: () => done++ }), 'they find a way');
    const pose = new Float32Array(N);
    for (let i = 0; i < 20 * 90 && !done; i++) {
      const now = all();
      P.errands.lead(now, 0.05);
      for (const o of now)
        assert.ok(
          !(wall(o.x, o.z) && Math.abs(o.z) > 2 && Math.abs(o.x) < 8.4),
          `${n}: in the wall at ${o.x.toFixed(1)} ${o.z.toFixed(1)}`,
        );
      const limp = P.errands.teams[0]?.limp;
      if (!limp?.ready) continue;
      limp.write(pose, 0);
      const right = [PART.hips, PART.chest].map(p => moved(pose, 0, p, [1, 1, 0]).map((v, c) => v - moved(pose, 0, p, [0, 1, 0])[c])); // prettier-ignore
      assert.ok(right[0].reduce((s, v, c) => s + v * right[1][c], 0) > 0.8, 'wrung');
    }
    assert.equal(done, 1, `${n}: they arrive`);
    assert.ok(Math.hypot(l.x - 14, l.z - 6) < 3);
  }
});

test('whoever is struck at lets go, and the dead stay where they are', () => {
  const P = crowdless(),
    l = body(100001, 2, 0);
  let left = 0;
  P.lying.push(l);
  P.laid.fetch(one(100002, 0, 0), l, { x: 40, z: 0 }, { left: () => left++ });
  for (let i = 0; i < 200; i++) P.errands.lead([one(100002, 0, 0)], 0.05);
  const at = [l.x, l.z];
  P.fray.set(100002, {});
  P.errands.lead([one(100002, 0, 0)], 0.05);
  assert.equal(left, 1);
  assert.equal(P.errands.trips.size, 0);
  assert.equal(l.held, undefined);
  assert.deepEqual([l.x, l.z], at);
});

// A country with one city and one road, where nobody looks.
const land = () => {
  const g = { st: { x: 0, z: 0, T: 0 }, eye: { x: 9000, z: 9000, yaw: 0 }, date: () => g.st.T, cities: [], drawn: new Map() }; // prettier-ignore
  g.edge = { homes: { thing: (id, d, b) => g.drawn.set(id, b), drop: id => g.drawn.delete(id) }, outside: { test: () => false } }; // prettier-ignore
  g.fields = { s: { list: [] } };
  g.roads = { name: 'roads', people: crowdless() };
  g.town = { name: 'town', people: crowdless(), at: { x: 0, y: 0, z: 0 }, gates: [], up: () => 0, rampart: { within: (x, z) => Math.hypot(x, z) < 200 } }; // prettier-ignore
  g.cities = [g.town];
  g.peopled = [g.town, g.roads];
  g.fallen = new Fallen(g);
  g.fallen.grounds.town = { x: 300, z: 0, yaw: 0, n: 0, list: [] };
  g.go = days => {
    for (let i = 0; i < days * 100; i++) {
      g.st.T += 0.01;
      g.fallen.update(1);
    }
  };
  return g;
};

test('a city sees to all of its own, and never has more graves than there is room for', () => {
  const g = land();
  for (let i = 0; i < 70; i++) g.town.people.lying.push(body(100000 + i, i, 3));
  g.go(0.2);
  assert.equal(g.town.people.lying.length, 70, 'not at once');
  g.go(0.4);
  assert.equal(g.town.people.lying.length, 0);
  const { list } = g.fallen.grounds.town;
  assert.equal(list.length, 48);
  assert.equal(new Set(list.map(o => o.n % 48)).size, 48);
  assert.ok(list.every(o => /^N\d/.test(o.name)));
  g.town.rampart.within = (x, z) => Math.hypot(x, z) < 400;
  g.go(0.05);
  assert.equal(g.fallen.grounds.town, undefined, 'built over');
  for (let i = 0; i < 48; i++)
    for (let j = 0; j < i; j++) {
      const [a, b] = [plotAt(i), plotAt(j)];
      assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 1.1);
    }
});

test('on the road some are never missed: they are robbed, become bones, and in the end nothing', () => {
  const g = land(),
    L = g.roads.people.lying;
  for (let i = 0; i < 60; i++) {
    const l = body(100000 + i, 20000 + i, 3, { since: 0 });
    l.how.p.folk = 'gang';
    L.push(l);
  }
  g.go(2);
  const left = L.filter(l => l.left);
  assert.ok(left.length > 20 && left.length < 60, `${left.length} still lie there`);
  assert.ok(left.every(l => l.how.bare && l.how.gear === GEAR.none && !(l.how.wear & WEAR.helmet)));
  assert.ok(!left.some(l => l.bones));
  g.go(11);
  assert.ok(L.every(l => l.bones && l.j.length === 15));
  g.st.T += 4000;
  g.go(0.05);
  assert.equal(L.length, 0);
});

test('what is kept can be read again, and stays small', () => {
  const g = land(),
    L = g.roads.people.lying;
  for (let i = 0; i < 500; i++) L.push(body(100000 + i, 20000 + 3 * i, 3, { how: { ...body(1, 0, 0).how, id: 100000 + i, fit: [123456, 1193046, 6636321, 65535.5] } })); // prettier-ignore
  g.go(0.05);
  assert.ok(L.length <= 200, 'the oldest go first');
  const s = JSON.parse(JSON.stringify(g.fallen.save()));
  assert.ok(JSON.stringify(s).length < 60000, `${JSON.stringify(s).length} bytes`);
  const h = land();
  h.st.T = g.st.T;
  h.fallen.load(s);
  const [a, b] = [L[7], h.roads.people.lying[7]];
  assert.equal(h.roads.people.lying.length, L.length);
  assert.deepEqual([b.how.id, b.how.gear, b.how.wear, b.how.fit, b.who.name], [a.how.id, a.how.gear, a.how.wear, a.how.fit, a.who.name]); // prettier-ignore
  assert.ok(b.old && Math.hypot(a.x - b.x, a.z - b.z) < 0.02 && Math.abs(a.since - b.since) < 0.01);
  h.go(13);
  assert.ok(
    h.roads.people.lying.every(l => l.bones),
    'they grow older after that as well',
  );
});

test('colours go slowly, and bones lie as the body lay', () => {
  assert.equal(faded(0.5), 0);
  assert.ok(faded(5) > 0.2 && faded(5) < faded(9) && faded(400) <= 0.8);
  const j = joints(fallen());
  // nobody is longer dead than alive
  assert.ok(Math.hypot(j[1][0] - j[11][0], j[1][1] - j[11][1]) > 100 && Math.hypot(j[1][0] - j[11][0], j[1][1] - j[11][1]) < 200); // prettier-ignore
  const size = d => {
    const b = new Mason(0.4);
    skeleton(b, { days: d, k: 5, j });
    assert.ok(b.p.every(Number.isFinite));
    return b.p.length;
  };
  assert.ok(size(13) > size(500));
  const how = { gear: GEAR.spear, wear: WEAR.helmet | WEAR.plates };
  robbed(how);
  assert.deepEqual([how.gear, how.wear, how.bare], [GEAR.none, 0, true]);
  assert.ok(missed('city', body(1, 0, 0)));
  assert.deepEqual(written(read(written(body(5, 1, 2)))).k, written(body(5, 1, 2)).k);
});

test('they go round a wall and find the gap in it, and say so where there is none', () => {
  const wall = gap => (x, z) => Math.abs(x - 10) < 0.6 && Math.abs(z) < 14 && !(gap && Math.abs(z - 9) < 1.3),
    a = { x: 0.3, z: 0.4 },
    b = { x: 21, z: 1 },
    long = w => w.reduce((s, p, i) => s + Math.hypot(p[0] - (w[i - 1]?.[0] ?? a.x), p[1] - (w[i - 1]?.[1] ?? a.z)), 0); // prettier-ignore
  let asked = 0;
  assert.deepEqual(
    around(a, b, () => (asked++, false)),
    [[21, 1]],
  );
  assert.ok(asked < 40);
  const w = around(a, b, wall(true));
  assert.ok(w.length > 1 && long(w) < 31, `${long(w)} m`);
  for (let i = 0, p = [a.x, a.z]; i < w.length; p = w[i++])
    for (let t = 0; t < 1; t += 0.02)
      assert.ok(!wall(true)(p[0] + (w[i][0] - p[0]) * t, p[1] + (w[i][1] - p[1]) * t));
  assert.ok(long(around(a, b, wall(false))) > 34);
  assert.equal(
    around(a, b, (x, z) => Math.abs(Math.hypot(x - 21, z - 1) - 5) < 1),
    null,
  );
});

test('what was cut off somebody is missing from their bones, and stays missing in the save', () => {
  const l = body(7, 1, 2);
  l.how.lost = [{ what: 'arm', side: -1, low: true }, { what: 'head', side: 1 }]; // prettier-ignore
  assert.deepEqual(
    read(JSON.parse(JSON.stringify(written(l)))).how.lost.map(o => [o.what, o.side, o.low]),
    [['arm', -1, true], ['head', 1, false]],
  ); // prettier-ignore
  assert.equal(read(written(body(8, 1, 2))).how.lost, undefined);
  // one from whom nothing has been carried off yet
  let all = 0;
  const size = (lost, k = all) => {
    const b = new Mason(0.4);
    skeleton(b, { days: 13, k, lost });
    return b.p.length;
  };
  for (let k = 1; k < 200; k++) if (size([], k) > size([])) all = k;
  const whole = size([]);
  assert.ok(size([{ what: 'head', side: 1 }]) < whole);
  for (const what of ['arm', 'leg'])
    for (const side of [-1, 1]) {
      const low = size([{ what, side, low: true }]);
      assert.ok(low < whole && size([{ what, side }]) < low, `${what} ${side}`);
    }
  assert.equal(size([{ what: 'scar', side: 1 }]), whole);
});

test('those who carry do not walk through others who drag somebody along the same way', () => {
  const P = crowdless(),
    a = body(100001, 0, 6, { yaw: 0 }),
    b = body(100002, 0, 0, { yaw: Math.PI });
  P.lying.push(a, b);
  const at = [[100011, 1, 6], [100012, 1, 0], [100013, -1, 0]]; // prettier-ignore
  const list = () => at.map(([id, x, z]) => one(id, x, z));
  assert.ok(P.laid.fetch(list()[0], a, { x: 0, z: 60 }, { how: { by: 'shoulders' } }));
  assert.ok(P.laid.fetch(list().slice(1), b, { x: 0, z: 60 }, { how: 'lifts' }));
  let least = 9;
  for (let i = 0; i < 20 * 150 && P.errands.teams.length > 1; i++) {
    P.errands.lead(list(), 0.05);
    const [s, t] = P.errands.teams;
    if (s?.leg === 'drags' && t?.leg === 'drags') for (const w of t.who) for (const q of [s.l, ...s.who]) least = Math.min(least, Math.hypot(w.x - q.x, w.z - q.z)); // prettier-ignore
  }
  assert.ok(least > 0.8, `they come as near as ${least.toFixed(2)} m`);
  assert.equal(P.errands.teams.length, 1, 'and nobody waits for ever');
});
