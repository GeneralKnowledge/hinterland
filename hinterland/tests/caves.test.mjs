// The caves: that their mouths still fit the valley, that every one can be walked in and out of by the game's own walker, and that what is
// offered to whoever looks for a place is what it says it is.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const tag = () => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, append() {}, prepend() {}, setAttribute() {}, addEventListener() {}, replaceChildren() {} }); // prettier-ignore
globalThis.document ??= { createElement: tag, getElementById: () => null, head: tag(), body: tag() };
globalThis.addEventListener ??= () => {};
globalThis.matchMedia ??= () => ({ matches: false });
const M = await import('hinterland/js/map.js'),
  { caves } = await import('hinterland/js/caves/where.js'),
  { Walker } = await import('base/walker.js'),
  { LEDGE } = await import('base/under.js'),
  { ask } = await import('hinterland/js/lone.js');
const at = l => l.map(v => v.toFixed(1)).join(', ');

// Somebody walks along the points and says how far they got.
export function walk(under, pts, max = 260, solids = []) {
  const p = { x: pts[0][0], y: 0, z: pts[0][2], yaw: 0 };
  p.y = under.floor(p.x, pts[0][1] + 0.6, p.z);
  const b = new Walker(p),
    things = [{ d: { x: 0, y: 0, z: 0, yaw: 0 }, shape: under, solids }],
    ground = { h: (x, z) => under.stand(x, p.y, z) ?? p.y, rock: () => 1, step: LEDGE };
  let i = 1,
    low = 0,
    still = 0,
    was = [p.x, p.z];
  for (let t = 0; i < pts.length; t++) {
    const q = pts[i];
    if (Math.hypot(q[0] - p.x, q[2] - p.z) < 0.6) {
      i++;
      continue;
    }
    p.yaw = Math.atan2(p.x - q[0], p.z - q[2]);
    b.step(0.05, { x: 0, z: -1 }, { ground, around: () => things });
    low = Math.max(low, b.low);
    if (!Number.isFinite(p.x + p.y + p.z)) return { why: 'not a number' };
    if (t % 40 === 39) {
      still = Math.hypot(p.x - was[0], p.z - was[1]) < 0.3 ? still + 1 : 0;
      if (still > 1) return { why: `stuck at ${at([p.x, p.y, p.z])} on the way to ${at(q)}`, low };
      was = [p.x, p.z];
    }
    if (t > max * 20) return { why: 'took too long', low };
  }
  return { why: '', low, p };
}
test('the great cave can be walked through from end to end, there and back', () => {
  const p = caves[0].plan,
    { under, nodes } = p;
  const bad = [];
  let low = 0;
  for (const l of p.links) {
    if (l.w < 1.2 || l.h < 1.15) continue;
    for (const pts of [l.pts, [...l.pts].reverse()]) {
      const r = walk(under, pts);
      low = Math.max(low, r.low ?? 0);
      if (r.why) bad.push(`${l.a} ${l.b}: ${r.why}`);
    }
  }
  assert.deepEqual(bad, []);
  assert.ok(low > 0.5, 'nobody ever had to stoop');
  assert.ok(under.way(nodes.low, nodes.white) && under.way(nodes.side, nodes.high));
});
test('and there are ways in it for the small that nobody else gets through', () => {
  const { under, nodes, links } = caves[0].plan,
    tight = links.filter(l => l.w < 1.2);
  assert.ok(tight.length >= 4);
  const long = w => w.reduce((s, q, i) => (i ? s + Math.hypot(...q.map((v, k) => v - w[i - 1][k])) : 0), 0);
  assert.ok(long(under.way(nodes.sump, nodes.den, 0.8, 0.8)) < 0.6 * long(under.way(nodes.sump, nodes.den)));
  for (const l of tight)
    for (const q of l.pts.slice(1, -1)) {
      assert.ok(under.fits(...q, 0.5, 0.7), `${l.a} ${l.b}: too tight for a gremlin at ${at(q)}`);
      assert.ok(!under.fits(...q, 0.84, 1.8), `${l.a} ${l.b}: a man fits at ${at(q)}`);
    }
});
test('every other cave can be gone into as far as it goes, by whoever is small enough', () => {
  const bad = [];
  for (const c of caves.slice(1)) {
    if (c.kind === 'shelter') continue;
    const { under, links } = c.plan;
    for (const l of links)
      if (c.kind === 'crack') {
        const [q] = l.pts.slice(-1);
        if (under.floor(q[0], q[1] + 0.5, q[2]) === null) bad.push(`${c.id}: no room`);
      } else {
        const r = walk(under, l.pts, 60);
        if (r.why) bad.push(`${c.id} ${l.a} ${l.b}: ${r.why}`);
      }
  }
  assert.deepEqual(bad, []);
});
test('each mouth is level ground at the foot of rock, off the roads and out of the water', () => {
  const bad = [];
  for (const c of caves)
    for (const d of c.plan.doors) {
      const s = Math.sin(d.yaw),
        k = Math.cos(d.yaw),
        x = c.o.x + d.x,
        y = c.o.y + d.y,
        z = c.o.z + d.z;
      for (const b of [-2.5, -1, 0, 0.6]) if (Math.abs(M.sample(x + s * b, z + k * b) - y) > 0.3) bad.push(`${c.id} ${d.id}: not level ${b} m in`); // prettier-ignore
      if (M.sample(x + s * 3.2, z + k * 3.2) < y + d.tall) bad.push(`${c.id} ${d.id}: no rock over it`);
      if (ask.road(x, z) < 8 || M.water(x, z) > y) bad.push(`${c.id} ${d.id}: on a road or in the water`);
    }
  assert.deepEqual(bad, []);
});
test('places are offered as they are: near, with a kind, and nobody gets one that is taken', async () => {
  const { Caves } = await import('hinterland/js/caves/caves.js'),
    g = new Caves({}, {}, {}),
    [c] = caves;
  for (const kind of ['shelter', 'den', 'camp', 'cave', 'nook', 'lookout', 'water', 'mouth']) {
    const l = g.near(kind, c.o.x, c.o.z, 900);
    assert.ok(l.length, `no ${kind}`);
    for (const o of l) {
      assert.equal(o.kind, kind);
      for (const k of ['x', 'y', 'z', 'yaw', 'r', 'dry', 'wet', 'dark', 'hidden'])
        assert.ok(Number.isFinite(o[k]), `${o.id} ${k}`);
      assert.ok(Math.hypot(o.x - c.o.x, o.z - c.o.z) < 900 && o.dark >= 0 && o.dark <= 1);
    }
  }
  const [d] = g.near('den', c.o.x, c.o.z, 900);
  assert.ok(g.take(d.id, 'bear') && !g.take(d.id, 'hermit'));
  assert.equal(g.near('den', c.o.x, c.o.z, 900)[0].taken, 'bear');
  g.leave(d.id);
  assert.equal(g.near('den', c.o.x, c.o.z, 900)[0].taken, null);
  // those that are not too deep in are darker the further in they are
  const deep = g.near('camp', c.o.x, c.o.z, 200).find(o => o.cave === c.id);
  assert.ok(deep.dark > 0.95 && deep.hidden > 0.9 && deep.dry === 1);
});
test('a few dens have a bear, out from spring to autumn and in bed in winter, and none by a village or a road', async () => {
  const { Caves } = await import('hinterland/js/caves/caves.js'),
    { bears } = await import('hinterland/js/caves/dwellers.js'),
    { homes } = await import('valley/js/folk.js'),
    dead = new Set(),
    wild = { season: 0, gone: id => dead.has(id), young: () => 0.3 },
    g = new Caves({}, {}, {}, { wild }),
    l = [...bears()];
  assert.ok(l.length >= 3 && l.length <= 8, `${l.length} bears`);
  for (const [key, b] of l) {
    assert.ok(homes.every(h => Math.hypot(h.x - b.x, h.z - b.z) > 300) && ask.road(b.x, b.z) > 90, b.c.id);
    const at = key.split(',').map(Number);
    wild.season = 1;
    assert.equal(g.den(...at).id, b.id);
    assert.equal(g.near('den', b.c.o.x, b.c.o.z, 30)[0].taken, 'bear');
    wild.season = 3;
    assert.equal(g.den(...at), null);
    dead.add(b.id);
    wild.season = 1;
    assert.equal(g.den(...at), null);
    assert.equal(g.near('den', b.c.o.x, b.c.o.z, 30)[0].taken, null);
  }
});
test('bats come out of a mouth that has a dark room behind it, and people camp on level ground before a dry cave', async () => {
  const { Caves } = await import('hinterland/js/caves/caves.js'),
    g = new Caves({}, {}, {}),
    [c] = caves,
    [d] = c.plan.doors,
    r = g.roost(c.o.x + d.x + 5, c.o.z + d.z - 20);
  assert.ok(Math.hypot(r.x - c.o.x - d.x, r.z - c.o.z - d.z) < 1);
  assert.equal(g.roost(0, 4000), null);
  const l = g.camps();
  assert.ok(l.length > 3);
  for (const [x, z] of l) {
    assert.ok(M.water(x, z) < M.sample(x, z) && ask.road(x, z) > 60, `${x}, ${z}`);
    assert.ok(g.near('camp', x, z, 40).length, `${x}, ${z}: no cave`);
  }
});
test('people who live in a cave have a dry bed each, and one can still walk in to their fire', async () => {
  const { Caves } = await import('hinterland/js/caves/caves.js'),
    { furnish } = await import('hinterland/js/caves/lodgers.js'),
    g = new Caves({}, {}, {});
  assert.equal(g.behind(0, 0), null);
  for (const [x, z] of g.camps()) {
    const c = g.behind(x, z),
      { under } = c.plan;
    for (const n of [1, 3, 5, 8]) {
      const h = g.home(c, n),
        [fx, fy, fz] = h.fire;
      assert.equal(h.beds.length >= n && h.seats.length >= n, true, `${c.id}: ${n} people`);
      for (const b of [...h.beds, ...h.seats]) {
        assert.ok(under.d(b.x, b.y + 0.4, b.z) < 0, `${c.id}: in the rock, ${at([b.x, b.y, b.z])}`);
        assert.ok(Math.hypot(b.x - fx, b.z - fz) > 0.9, `${c.id}: in the fire`);
      }
      for (const b of h.beds) for (const w of h.way) assert.ok(Math.hypot(b.x - w[0], b.z - w[2]) > 0.8, `${c.id}: a bed in the way`); // prettier-ignore
      if (n === 5) {
        const [d] = c.plan.doors,
          [wx, , wz] = h.way.at(-1),
          k = 1 / Math.hypot(wx - fx, wz - fz),
          last = [fx + (wx - fx) * k, fy, fz + (wz - fz) * k],
          r = walk(under, [[d.x, d.y, d.z], ...h.way.slice(1), last], 260, [...c.litter.solids, ...furnish(c.plan, h, n).solids]); // prettier-ignore
        assert.equal(r.why, '', c.id);
      }
    }
  }
});
test('through a whole day they come and go by the mouth, never through rock or fire, and sleep inside', async () => {
  const { Caves } = await import('hinterland/js/caves/caves.js'),
    { Outcasts } = await import('hinterland/js/outcasts.js'),
    caves = new Caves({}, {}, {}),
    o = new Outcasts({ caves, village: { b: { get: () => ({}) } } }),
    [x, z] = caves.camps()[0],
    cave = caves.behind(x, z),
    { under } = cave.plan,
    men = ['p11', 'p12', 'p13', 'p14'],
    c = { id: 's1', x, z, men, cave };
  let inside = 0,
    out = 0;
  men.forEach((_, i) => {
    let was = null;
    for (let t = 0; t < 2100; t++) {
      const day = 40 + t / 2100,
        q = o.where(c, i, day),
        h = day % 1;
      if (h > 0.83 || h < 0.03) assert.ok(q.in && q.asleep, `${h}: not in bed`);
      if (q && was)
        assert.ok(Math.hypot(q.x - was.x, q.z - was.z) < 2.2, `${h}: ${at([was.x, was.z, q.x, q.z])}`);
      if (q?.in) {
        inside++;
        const [a, b] = [q.x - cave.o.x, q.z - cave.o.z],
          [fx, , fz] = caves.home(cave, 4).fire;
        assert.ok(under.d(a, q.y + 0.5, b) < 0.05, `${h}: in the rock`);
        assert.ok(Math.hypot(a - fx, b - fz) > 0.7, `${h}: in the fire`);
      } else if (q) out++;
      was = q;
    }
  });
  assert.ok(inside > 4000 && out > 100, `${inside} in, ${out} out`);
});
test('the bats of a cave leave as one, clear of the ground, and are gone after a while', async () => {
  const { Birds } = await import('base/birds.js'),
    seen = { eye: { x: 0, y: 5, z: -30 }, frustum: { intersectsSphere: () => true }, scene: { add() {} }, mat: () => ({}) }, // prettier-ignore
    up = (x, z) => 0.4 * Math.max(0, z), // a hill behind the hole
    b = new Birds(seen, { max: 300, ground: up }),
    s = b.stream({ from: { x: 0, y: 1, z: 0 }, yaw: 0, n: 200, secs: 6 });
  assert.ok(s.P.every(([x, y, z], i) => y > up(x, z) + (i > 12 ? 3 : 0)));
  let most = 0;
  for (let t = 0; t < 200 && b.streams.length; t += 0.05) {
    b.update(0.05, { x: 0, y: 0, z: -30 });
    most = Math.max(most, b.g.instanceCount);
    for (let i = 0; i < b.g.instanceCount; i++) assert.ok(b.at.array[i * 4 + 1] > up(b.at.array[i * 4], b.at.array[i * 4 + 2]) - 0.6); // prettier-ignore
  }
  assert.ok(most > 180, `${most} at once`);
  assert.equal(b.streams.length, 0);
  assert.equal(b.g.instanceCount, 0);
});
test('whoever has lived a season under stone keeps out of the sun, and still goes out when it is low', async () => {
  const { Caves } = await import('hinterland/js/caves/caves.js'),
    { Outcasts } = await import('hinterland/js/outcasts.js'),
    { style, clad } = await import('base/camps.js'),
    caves = new Caves({}, {}, {}),
    o = new Outcasts({ caves, village: { b: { get: () => ({}) } } }),
    [x, z] = caves.camps()[0],
    cave = caves.behind(x, z),
    men = ['p11', 'p12', 'p13', 'p14'],
    way = style({ to: 'fire', why: 'cold' }, { wood: 0 });
  assert.equal(way, 'embers', 'the fire is what they have in there');
  const count = c => {
    let sun = 0,
      low = 0;
    men.forEach((_, i) => {
      for (let t = 0; t < 600; t++) {
        const h = t / 600,
          q = o.where(c, i, 40 + h);
        if (q && !q.in) h > 0.18 && h < 0.48 ? sun++ : low++; // whoever was out at sunrise needs a while to get back in
      }
    });
    return { sun, low };
  };
  const fresh = count({ id: 's1', x, z, men, cave }),
    old = count({ id: 's1', x, z, men, cave, way });
  assert.ok(fresh.sun > 20, 'whoever has just come goes out by day like anybody');
  assert.equal(old.sun, 0, 'out in the sun');
  assert.ok(old.low > 10, 'they never come out at all');
  const d = clad(way, 60011, { first: true });
  assert.ok(d.fit && d.gait === 'bearer' && d.worn > 0, 'and they are dressed as nobody else is');
});
