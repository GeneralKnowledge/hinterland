// The two towns: that they grow, close on each other and become one, that what is told of them is true, and that the film knows where to look.
import '../../hinterland/tests/hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { default: WORLD } = await import('../worlds/2.js'),
  { Past, alive } = await import('../js/past.js'),
  { Growth } = await import('../js/grow.js'),
  { Film, ANGLES, curve } = await import('../js/film.js'),
  { speech } = await import('../js/kings.js'),
  { rites, carried } = await import('../js/rites.js'),
  { within } = await import('../js/edge.js'),
  { Near, ringed, strip, sides, apart, inside } = await import('../../hinterland/js/fabric.js'),
  { USES } = await import('../../hinterland/js/infill.js'),
  { beside } = await import('../../base/townplan.js'),
  { Treads } = await import('../js/treads.js'),
  { clutter } = await import('../js/clutter.js'),
  { Mason } = await import('../../base/blocks.js'),
  { works } = await import('../js/works.js'),
  { hypot, abs } = Math,
  past = new Past(WORLD);

test('the kept world is the one these sums give', () => {
  const g = new Growth(WORLD.seed);
  for (const y of g.run(60)) assert.ok(y);
  assert.deepEqual(g.count, WORLD.count.slice(0, 60));
  assert.deepEqual(
    JSON.parse(JSON.stringify(g.tale)),
    WORLD.tale.filter(e => e.year <= 60),
  );
});
test('two towns meet, and later have one ruler and one wall', () => {
  const y = k => past.tale.find(e => e.kind === k)?.year;
  assert.ok(y('wall') < y('met') && y('met') < y('union') && y('union') < y('cathedral'));
  assert.ok(past.rings.filter(r => r.left !== null).length >= 3, 'older walls stand inside');
  assert.ok(past.rings.some(r => r.town === 2));
  const [a, b] = past.count.at(-1);
  assert.ok(a + b > 3000 && a + b < 13000);
});
test('no two houses stand in each other', () => {
  for (const year of [120, 300, 440]) {
    const l = past.houses.filter(h => alive(h, year) && h.kind === 'house'),
      at = new Map();
    let bad = 0;
    for (const h of l) {
      const k = `${Math.round(h.mid[0] / 2)},${Math.round(h.mid[1] / 2)}`;
      if (at.has(k)) bad++;
      at.set(k, h);
    }
    assert.ok(bad < l.length / 400, `${bad} of ${l.length} in year ${year}`);
  }
});
test('the same trade has other ground at every level', () => {
  const size = r => {
    const l = past.places.filter(p => p.trade && p.rank === r).map(p => p.wide * p.deep);
    return l.reduce((a, b) => a + b, 0) / l.length;
  };
  assert.ok(size(1) < size(2) && size(2) < size(3), [0, 1, 2, 3].map(size).join(' '));
});
test('whoever rules is told of when they die, and the speech has something to say', () => {
  for (const e of past.tale.filter(e => e.kind === 'king')) {
    const k = past.kings[e.town][e.k];
    assert.ok(e.text.includes(k.name), e.text);
    const s = speech(past, k, 100);
    assert.ok(s.length >= 3 && s.every(l => !/undefined|NaN/.test(l)), s.join('\n'));
  }
});
test('what is being built is not finished at once', () => {
  for (const p of past.places)
    for (const w of works(p, past)) assert.ok(w.to > w.from && w.from >= p.born && w.low < 1);
});
test('every film goes from the first year to the last without a jerk', () => {
  for (const a in ANGLES) {
    const f = new Film(past, a);
    let last = f.look(0);
    assert.ok(last.year < 1);
    for (let t = 0.05; t <= f.seconds; t += 0.05) {
      const n = f.look(t);
      for (const v of Object.values(n)) assert.ok(Number.isFinite(v));
      assert.ok(n.year >= last.year - 1e-6, `${a}: back in time at ${t}`);
      assert.ok(Math.hypot(n.ax - last.ax, n.az - last.az) < 14 && Math.abs(n.turn - last.turn) < 0.05, `${a}: a jump at ${t}`); // prettier-ignore
      last = n;
    }
    assert.ok(last.year > past.years - 0.5);
  }
});
test('a curve goes through its points and not past them', () => {
  const f = curve([0, 1, 2, 5], [0, 4, 4, 5]);
  for (const [x, y] of [[0, 0], [1, 4], [2, 4], [5, 5]]) assert.ok(Math.abs(f(x) - y) < 1e-9); // prettier-ignore
  for (let x = 1; x <= 2; x += 0.1) assert.ok(Math.abs(f(x) - 4) < 1e-9);
});

test('whoever is carried through the city goes round the houses, through gates and over the market', () => {
  const l = rites(past);
  assert.ok(l.length > 12);
  let n = 0;
  for (const r of l.filter((r, i) => i % 3 === 0 || r.kind === 'martyr')) {
    const c = carried(past, r);
    if (!c) continue;
    n++;
    for (const pts of [c.pts, c.then ?? []])
      pts.forEach((p, i) => {
        if (i) assert.ok(Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) < 6, `${r.year}: a jump`);
        for (const q of past.around(...p, 20, r.year)) for (const h of past.on(q, r.year)) assert.ok(!within(h.out, ...p), `${r.year}: through a house`); // prettier-ignore
      });
    assert.ok(c.halt > (r.kind === 'martyr' ? 15 : 30) && c.long < 900);
  }
  assert.ok(n > 5);
});
test('a wall takes in the hill beside it, and a new one keeps well away from the old', () => {
  for (const r of past.rings) {
    // nothing within a bowshot outside looks down over the top of it
    let bad = 0,
      n = 0;
    r.L.sides.forEach(s => {
      for (let u = 5; u < s.long; u += 10) {
        const foot = past.y(...r.L.at(s.i, u));
        n++;
        for (let v = 12; v <= 60; v += 12) if (past.y(...r.L.at(s.i, u, v)) > foot + 10) return void bad++;
      }
    });
    assert.ok(bad <= n / 20, `wall ${r.id}: looked down on at ${bad} of ${n} places`);
  }
  for (const r of past.rings)
    for (const o of past.rings.filter(o => r.over.includes(o.id))) {
      let near = 0,
        n = 0;
      r.L.sides.forEach(s => {
        for (let u = 5; u < s.long; u += 10) {
          const d = Math.abs(o.L.off(...r.L.at(s.i, u)));
          n++;
          if (d > 12 && d < 40) near++;
        }
      });
      assert.ok(near < n / 6, `wall ${r.id} runs close beside ${o.id} at ${near} of ${n} places`);
    }
});
test('between an old wall and the new one it fills up', () => {
  for (const r of past.rings.filter(r => r.over.length)) {
    const y = Math.min(440, r.done + 50),
      old = past.rings.filter(o => r.over.includes(o.id)),
      l = past.houses.filter(h => alive(h, y) && h.kind === 'house' && within(r.L.line, ...h.mid) && !old.some(o => within(o.L.line, ...h.mid))), // prettier-ignore
      size = l => Math.abs(l.reduce((t, p, i) => t + p[0] * l[(i + 1) % l.length][1] - p[1] * l[(i + 1) % l.length][0], 0) / 2), // prettier-ignore
      ground = size(r.L.line) - old.reduce((t, o) => t + size(o.L.line), 0);
    assert.ok(l.length / (ground / 1e4) > 45, `${l.length} houses on ${(ground / 1e4) | 0} hectares`);
  }
});
test('behind the old walls it is packed, nothing stands in anything else, and every door has a way to it', () => {
  for (const y of [260, 330, 440]) {
    const l = past.houses.filter(h => alive(h, y)),
      near = new Near(l.map(h => Object.assign(ringed(h.out.slice()), { h }))),
      ways = new Near(past.ways.filter(w => alive(w, y)).flatMap(w => w.pts.slice(1).map((q, i) => ringed(strip(w.pts[i], q, w.half, 0.5))))); // prettier-ignore
    const courts = past.places.filter(p => alive(p, y) && p.kind === 'forecourt').map(p => ringed(p.out.slice())); // prettier-ignore
    let doors = 0,
      lost = 0,
      lap = 0;
    for (const h of l) {
      for (const o of near.at(...h.mid, 9)) if (o.h.id > h.id && !apart(h.out, o, 0.4)) lap++;
      if (h.kind !== 'house' || h.door === null || h.state !== 'stands') continue;
      const k = sides(h.out).reduce((k, s, i, S) => (s[0] * h.fx + s[1] * h.fz > S[k][0] * h.fx + S[k][1] * h.fz ? i : k), 0), // prettier-ignore
        [nx, nz] = sides(h.out)[k],
        a = h.out[k],
        b = h.out[(k + 1) % h.out.length],
        x = a[0] + (b[0] - a[0]) * h.door + nx * 0.75,
        z = a[1] + (b[1] - a[1]) * h.door + nz * 0.75;
      doors++;
      if ((![...ways.at(x, z, 1)].some(o => inside(o, x, z, -0.3)) && !courts.some(o => inside(o, x, z, -1.5))) || [...near.at(x, z, 1)].some(o => o.h !== h && inside(o, x, z))) lost++; // prettier-ignore
    }
    assert.ok(lost < doors / 300, `${y}: ${lost} of ${doors} doors with no way to them`);
    const uses = new Set(l.filter(h => h.work).map(h => USES[h.use - 1]));
    assert.ok(l.every(h => !h.work || h.use) && uses.size > 9, `${y}: only ${[...uses]} in the gaps`);
    assert.ok(lap < 4, `${y}: ${lap} houses stand in each other`);
  }
  // the first walls, a century on: more house than anything else
  for (const r of past.rings.filter(r => !r.over.length)) {
    let on = 0,
      all = 0;
    const l = new Near(past.houses.filter(h => alive(h, r.done + 100)).map(h => ringed(h.out.slice())));
    for (let x = -700; x < 700; x += 3)
      for (let z = -500; z < 500; z += 3) {
        if (!within(r.L.line, x, z) || past.land.wet(x, z) < 3) continue;
        all++;
        if ([...l.at(x, z, 1)].some(o => inside(o, x, z))) on++;
      }
    assert.ok(on / all > 0.42, `wall ${r.id}: houses on ${((100 * on) / all) | 0}% of the ground`);
  }
});
test('people wear the shortest ways bare, and what stands outside leaves the way to every door free', () => {
  const treads = new Treads(past),
    year = 330;
  for (const _ of treads.of(year));
  const l = past.houses.filter(
      h => alive(h, year) && h.kind === 'house' && h.door !== null && h.state === 'stands',
    ),
    used = l.filter(h => [0.9, 1.6].some(d => treads.many(...past.door(h, d)) > 0));
  assert.ok(used.length > l.length * 0.97, `${used.length} of ${l.length} doors are walked from`);
  // the busiest square metre carries a great many, and most of the ground nobody
  let worn = 0,
    on = 0;
  for (let k = 0; k < treads.flow.length; k++) if (treads.on[k]) (on++, treads.wear[k] > 60 && worn++);
  assert.ok(worn > on * 0.25 && worn < on * 0.95, `${worn} of ${on} square metres of way are worn`);
  const some = l.filter(h => past.inner(...h.mid, year)).slice(0, 300),
    things = [],
    b = new Mason(0.4);
  for (const _ of clutter(b, 0.3, { past, year, treads, houses: some, thing: t => things.push(t) }));
  assert.ok(b.p.length > 9e4 && things.length > 60, `${things.length} things, ${b.p.length / 9} triangles`);
  for (const h of some) {
    const [x, z] = past.door(h, 0.6);
    for (const t of things) {
      const u = x - t.d.x,
        v = z - t.d.z,
        c = Math.cos(t.d.yaw),
        n = Math.sin(t.d.yaw),
        [X, Z] = [u * c - v * n, u * n + v * c];
      assert.ok(!t.solids.some(s => X > s.lo[0] - 0.25 && X < s.hi[0] + 0.25 && Z > s.lo[2] - 0.25 && Z < s.hi[2] + 0.25), 'something stands before a door'); // prettier-ignore
    }
  }
});
test('the richer the city, the grander the ground round the castle', () => {
  const seat = past.places.find(p => p.kind === 'seat' && p.town === past.ruler),
    courts = past.places.filter(p => p.kind === 'forecourt' && p.town === past.ruler);
  assert.deepEqual(
    courts.map(p => p.level),
    [1, 2, 3],
  );
  assert.ok(courts[0].born > seat.born + 20, 'not before there is money');
  const grand = past.ways.filter(w => w.why === 'grand' && w.died === null);
  assert.ok(grand.length > 5 && grand.every(w => w.half > 3.5), `${grand.length} wide streets`);
  // nobody has built on them, and along them it is richer than elsewhere
  const l = past.houses.filter(h => alive(h, 430) && h.kind === 'house'),
    by = l.filter(h => grand.some(w => beside(w.pts, ...h.mid)[0] < w.half + 8)),
    tall = a => a.filter(h => h.mat === 'stone' && h.floors > 2).length / a.length;
  const laid = grand.flatMap(w => w.pts.slice(1).map((q, i) => ringed(strip(w.pts[i], q, w.half, 0))));
  assert.ok(!by.some(h => laid.some(o => !apart(o, h.out, 0.5))), 'a house stands on it');
  assert.ok(tall(by) > tall(l) * 1.3, `${tall(by)} against ${tall(l)}`);
});
test('nothing stands on a paved street, in any year, and they lead out of the gates to the edge of the country', () => {
  for (const y of [180, 200, 230, 270, 310, 350, 390, 440]) {
    const grand = past.ways.filter(w => w.why === 'grand' && alive(w, y)),
      laid = grand.flatMap(w => w.pts.slice(1).map((q, i) => ringed(strip(w.pts[i], q, w.half, 0))));
    const bad = [];
    for (const s of laid) {
      for (const p of past.around(...s.mid, 20, y)) for (const h of past.on(p, y)) if (!apart(h.out, s, 0.05)) bad.push(`house ${h.id}`); // prettier-ignore
      for (const p of past.places) if (alive(p, y) && !['market', 'forecourt'].includes(p.kind) && hypot(p.x - s.mid[0], p.z - s.mid[1]) < 60 && !apart(ringed(p.ground), s, 0.25)) bad.push(`${p.kind} ${p.id}`); // prettier-ignore
      // a wall only with a gate just there, or broken through
      for (const r of past.rings) {
        if (r.done > y) continue;
        const holes = past.holes(r, y);
        for (const p of r.L.parts) {
          if (holes.includes(p.i) || hypot(p.x - s.mid[0], p.z - s.mid[1]) > 45) continue;
          const o = ringed(strip(r.L.at(p.side, p.u0), r.L.at(p.side, p.u1), 1.5));
          if (r.L.alone(p.x, p.z) && !apart(o, s, 0.3) && !r.L.gates.some(g => hypot(g.x - s.mid[0], g.z - s.mid[1]) < 24)) bad.push(`wall ${r.id} ${p.i}`); // prettier-ignore
        }
      }
    }
    assert.deepEqual([...new Set(bad)], [], `year ${y}`);
    // each begins where another one, a market or the court is
    for (const w of grand) {
      const near = p => grand.some(o => o !== w && beside(o.pts, ...p)[0] < o.half + 1) || past.places.some(q => alive(q, y) && ['forecourt', 'market'].includes(q.kind) && hypot(q.x - p[0], q.z - p[1]) < q.R + 4); // prettier-ignore
      assert.ok(near(w.pts[0]) || near(w.pts.at(-1)), `street ${w.id} leads nowhere in ${y}`);
    }
  }
  const out = past.ways.filter(w => w.why === 'grand' && w.pts.some(([x, z]) => abs(x) > 960 || abs(z) > 690)); // prettier-ignore
  assert.ok(out.length >= 2, `${out.length} reach the edge`);
  for (const v of past.verge) assert.ok(!past.ways.some(w => w.why === 'grand' && beside(w.pts, v.x, v.z)[0] < w.half && alive(w, v.born)), `${v.kind} in the road`); // prettier-ignore
});
