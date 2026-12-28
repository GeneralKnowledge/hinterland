// The caves: that their mouths still fit the valley, that every one can be walked in and out of by the game's own walker, and that what is
// offered to whoever looks for a place is what it says it is.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const M = await import('hinterland/js/map.js'),
  { caves } = await import('hinterland/js/caves/where.js'),
  { Walker } = await import('base/walker.js'),
  { LEDGE } = await import('base/under.js'),
  { ask } = await import('hinterland/js/lone.js');
const at = l => l.map(v => v.toFixed(1)).join(', ');

// Somebody walks along the points and says how far they got.
export function walk(under, pts, max = 260) {
  const p = { x: pts[0][0], y: 0, z: pts[0][2], yaw: 0 };
  p.y = under.floor(p.x, pts[0][1] + 0.6, p.z);
  const b = new Walker(p),
    things = [{ d: { x: 0, y: 0, z: 0, yaw: 0 }, shape: under, solids: [] }],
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
