// Roads and paths as people have trodden them: they wind, keep off what is in the way, and have a small bridge where they cross a brook.
// And nobody goes over open ground along a ruler.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { stroll, stray, wind, tread, long, STEEP } = await import('base/winding.js'),
  { sample, water } = await import('hinterland/js/map.js'),
  { net, FORDS } = await import('hinterland/js/roads.js'),
  { spansNear, deck } = await import('hinterland/js/bridges.js'),
  { Trade } = await import('base/trade.js'),
  N = net(),
  D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
// The longest stretch that lies within a metre and a half of a straight line.
function straight(way) {
  let most = 0;
  for (let i = 0; i < way.length; i++)
    for (let j = i + 1; j < way.length; j++) {
      const [a, b] = [way[i], way[j]],
        d = D(a, b) || 1;
      const off = q => Math.abs((q[0] - a[0]) * (b[1] - a[1]) - (q[1] - a[1]) * (b[0] - a[0])) / d;
      if (way.slice(i + 1, j).some(q => off(q) > 1.5)) break;
      most = Math.max(most, d);
    }
  return most;
}
const beside = (way, [x, z]) => {
  let d = 1e9;
  for (let i = 1; i < way.length; i++) {
    const [[a, b], [u, v]] = [way[i - 1], way[i]],
      k = Math.max(0, Math.min(1, ((x - a) * (u - a) + (z - b) * (v - b)) / ((u - a) ** 2 + (v - b) ** 2 || 1))); // prettier-ignore
    d = Math.min(d, Math.hypot(x - a - (u - a) * k, z - b - (v - b) * k));
  }
  return d;
};
const steps = function* (way, by = 2) {
  for (let i = 1; i < way.length; i++) {
    const [a, b] = [way[i - 1], way[i]],
      n = Math.ceil(D(a, b) / by);
    for (let k = 0; k < n; k++) yield [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
  }
};

test('no road is a line drawn with a ruler', () => {
  const l = N.roads.map(r => straight(r.way)).sort((a, b) => a - b);
  assert.ok(l[l.length >> 1] < 120, `half of them have ${l[l.length >> 1]} m without a bend`);
  assert.ok(l.at(-1) < 380, `the straightest has ${l.at(-1)} m, and that is a king's road`);
});
test('where a road crosses water there is a bridge, or it is one of the two fords', () => {
  assert.deepEqual(FORDS.map(f => f.id), ['a', 'b']); // prettier-ignore
  for (const r of N.roads)
    for (const [x, z] of steps(r.way)) {
      const y = sample(x, z);
      if (water(x, z) < y + 0.05 || FORDS.some(f => D([f.x, f.z], [x, z]) < 9)) continue;
      assert.ok(deck(x, z, y) > water(x, z), `${r.a} to ${r.b} is wet at ${x | 0},${z | 0}`);
    }
});
test('a bridge begins and ends on dry ground, and no two are the same', () => {
  const l = spansNear(-1500, 4000, 5000);
  assert.ok(l.length > 10);
  assert.equal(new Set(l.map(b => b.id)).size, l.length);
  assert.ok(new Set(l.map(b => b.sort)).size === 4);
  for (const b of l) {
    for (const [x, z] of b.ends) assert.ok(sample(x, z) > water(x, z), b.id);
    if (b.sort === 'boards') assert.ok(b.level > water(b.x, b.z) + 0.1 && b.long < 100, b.id);
    else assert.ok(b.y + b.top > water(b.x, b.z) + 0.2 && b.long < 17, b.id);
  }
});
test('a way goes round what is hard to cross', () => {
  const hard = (x, z) => (Math.hypot(x - 200, z) < 45 ? 30 : 0),
    l = wind([[0, 0], [400, 0]], { height: () => 0, hard }); // prettier-ignore
  assert.deepEqual([l[0], l.at(-1)], [[0, 0], [400, 0]]); // prettier-ignore
  for (const q of steps(l)) assert.ok(Math.hypot(q[0] - 200, q[1]) > 35, q);
  assert.ok(long(l) < 560);
});
// How steep it is along a way, over each 24 m of it, the steepest left out.
const grades = (way, height) => {
  const y = [...steps(way, 3)].map(q => height(...q)),
    l = y.slice(8).map((h, i) => Math.abs(h - y[i]) / 24);
  return l.sort((a, b) => a - b)[Math.floor(l.length * 0.9)];
};
test('up a steep hillside a way goes aslant and turns back on itself; up a gentle one it just goes up', () => {
  const up = g => (x, z) => g * x,
    a = [0, 0],
    b = [240, 0], // prettier-ignore
    turns = l =>
      l.filter((q, i) => i > 1 && Math.sign(q[1] - l[i - 1][1]) !== Math.sign(l[i - 1][1] - l[i - 2][1]))
        .length,
    hill = wind([a, b], { height: up(0.5) }),
    slope = wind([a, b], { height: up(0.1) });
  assert.ok(grades(hill, up(0.5)) < 1.5 * STEEP, `${grades(hill, up(0.5))} where the hill has 0.5`);
  assert.ok(turns(hill) >= 1);
  assert.ok(long(hill) > 1.5 * 240 && long(hill) < 3.5 * 240, `${long(hill)} m`);
  assert.ok(long(slope) < 1.12 * 240, `${long(slope)} m`);
});
test('a way goes round a knoll and not over it', () => {
  const height = (x, z) => 45 * Math.exp(-((x - 250) ** 2 + (z - 8) ** 2) / (2 * 50 ** 2)),
    l = wind([[0, 0], [500, 0]], { height }); // prettier-ignore
  assert.ok(Math.max(...[...steps(l)].map(q => height(...q))) < 20);
  assert.ok(long(l) < 620);
});
test('where two ways lead to one place people wear one path, whichever of them is asked first', () => {
  const way = a => ({ way: [a, [600, 0]] }),
    o = { height: () => 0, rounds: 4 },
    both = [[0, -70], [0, 70]], // prettier-ignore
    shared = ([p, q]) =>
      [...steps(p)].filter(a => q.some((b, i) => i && near(a, q[i - 1], b) < 6)).length * 2,
    near = (p, a, b) => {
      const d = [b[0] - a[0], b[1] - a[1]],
        t = Math.max(
          0,
          Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2 || 1)),
        );
      return D(p, [a[0] + d[0] * t, a[1] + d[1] * t]);
    };
  const l = tread(both.map(way), o),
    r = tread([...both].reverse().map(way), o).reverse();
  assert.ok(shared(l) > 200, `${shared(l)} m`);
  assert.deepEqual(l, r);
});
test('no road is too steep to walk, but for the banks of brooks', () => {
  let steep = 0,
    all = 0;
  for (const { way } of N.roads) {
    const p = [...steps(way, 4)];
    for (let i = 3; i < p.length; i++) {
      all++;
      if (water(...p[i]) > sample(...p[i]) - 3 || water(...p[i - 3]) > sample(...p[i - 3]) - 3) continue;
      if (Math.abs(sample(...p[i]) - sample(...p[i - 3])) / 12 > 0.3) steep++;
    }
  }
  assert.ok(steep / all < 0.004, `${steep} of ${all}`);
});
test('somebody walking begins and ends where they should, goes no great way round, and never jumps', () => {
  for (const d of [3, 12, 60, 400])
    for (let k = 0; k < 20; k++) {
      let was = stroll(5, 5, 5 + d, 5, 0, k),
        off = 0;
      assert.ok(D([was.x, was.z], [5, 5]) < 1e-6);
      for (let u = 0.005; u <= 1.0001; u += 0.005) {
        const p = stroll(5, 5, 5 + d, 5, Math.min(1, u), k),
          m = D([p.x, p.z], [was.x, was.z]);
        assert.ok(m < 0.005 * d * 1.4, `${m} at ${u} of ${d}`);
        const a = Math.atan2(p.dz, p.dx) - Math.atan2(p.z - was.z, p.x - was.x);
        assert.ok(Math.abs(a) < 0.2, 'they look where they go');
        off = Math.max(off, Math.abs(p.z - 5));
        was = p;
      }
      assert.ok(D([was.x, was.z], [5 + d, 5]) < 1e-6);
      assert.ok(d < 5 ? off === 0 : off > 0.02 * Math.min(d, 60) && off < 25, `${off} of ${d}`);
    }
  assert.ok(Math.abs(stray(3, 7, 50, 60)) < 1e-9, 'near their goal they go straight to it');
});
test('carts keep to the bends of the road between two steps', () => {
  const t = new Trade(N, null, 5);
  let seen = 0;
  for (let d = 0.02; d < 4; d += 0.004) {
    t.advance(d);
    for (const p of t.s.parties) {
      if (!p.legs || p.goal || !p.on || p.kind === 'walker') continue; // whoever is on foot may take the short way
      const q = t.where(p, d);
      const o = t.on(p.on[0], p.on[1]);
      if (q.still || Math.hypot(o.x - p.px, o.z - p.pz) > 1) continue; // through a place, from one road to the next
      seen++;
      assert.ok(t.nearest(q.x, q.z).d < 0.5 || N.loops.some(l => beside(l.way, [q.x, q.z]) < 0.5)); // or on the carts' own way
    }
  }
  assert.ok(seen > 50, seen + ' seen');
});
test('a wet hollow lies inside a bend: the road stays dry, and whoever is on foot goes over it on boards', async () => {
  const { bogOf, shire } = await import('weald/js/shire.js');
  let n = 0;
  for (let i = -4; i <= 0; i++)
    for (let j = -1; j <= 9; j++) {
      const f = bogOf(i, j);
      if (!f) continue;
      n++;
      for (const l of shire(i, j).lines)
        for (const q of steps(l.way))
          if (D(q, [f.x, f.z]) < f.r + 25 && l.way.some(p => p === f.from))
            assert.ok(water(...q) < sample(...q) + 0.1 || deck(...q, 0) > water(...q) || FORDS.some(o => D(q, [o.x, o.z]) < 9), f.id); // prettier-ignore
      for (const q of steps(f.short, 0.5)) {
        const w = water(...q);
        if (D(q, [f.x, f.z]) < f.r) assert.ok(w < sample(...q) || deck(...q, sample(...q)) > w + 0.1, f.id);
      }
    }
  assert.ok(n > 8, n + ' of them');
});
test('people on foot cut through, and carts do not', () => {
  // whether a wet hollow lies on this net is up to the land; where none does, one inside a bend of the longest road
  const long = N.roads.reduce((a, r) => (r.way.length > a.way.length ? r : a)).way,
    saves = i => { let l = 0; for (let k = i; k < i + 8; k++) l += D(long[k], long[k + 1]); return l / D(long[i], long[i + 8]); }, // prettier-ignore
    [i] = long.slice(1, -9).map((_, k) => k + 1).sort((a, b) => saves(b) - saves(a)), // prettier-ignore
    [{ way }] = N.cuts.length ? N.cuts : [{ way: [0, 0.25, 0.5, 0.75, 1].map(u => [0, 1].map(k => long[i][k] + (long[i + 8][k] - long[i][k]) * u)) }], // prettier-ignore
    t = new Trade({ ...N, loops: [], cuts: [{ way }] }, null, 5),
    a = t.nearest(...way[0]),
    b = t.nearest(...way.at(-1)),
    mid = way[way.length >> 1],
    least = kind => {
      let d = 1e9;
      for (let u = 0; u <= 1; u += 0.01) {
        const p = { id: 1, kind, on: [a.i, a.m, b.m] },
          [q, r] = [t.on(a.i, a.m), t.on(a.i, b.m)];
        Object.assign(p, { px: q.x, pz: q.z, x: r.x, z: r.z });
        t.s.t = 0;
        const o = t.where(p, u / 96);
        d = Math.min(d, D([o.x, o.z], mid));
      }
      return d;
    };
  assert.ok(least('walker') < 3);
  assert.ok(least('cart') > 9);
});

const { partings, aside, paces, NEVER } = await import('base/partings.js');
test('carts go round a steep bank that people walk up, and people cut across a bend', () => {
  const bank = (x, z) => 14 * Math.max(0, Math.min(1, (x - 200) / 70)),
    free = () => 0,
    line = Array.from({ length: 21 }, (_, i) => [i * 24, 0]),
    { loops, cuts } = partings(line, { height: bank, cart: free, foot: free });
  assert.equal(loops.length, 1);
  assert.equal(cuts.length, 0);
  const [l] = loops;
  assert.ok(long(l.way) > 1.15 * (l.to - l.from));
  const steep = way => {
    const p = [...steps(way, 6)];
    return (
      p.filter((q, i) => i > 1 && Math.abs(bank(...q) - bank(...p[i - 2])) > 0.15 * D(q, p[i - 2])).length *
      6
    );
  };
  assert.ok(steep(line) > 50 && steep(l.way) < 0.4 * steep(line), `${steep(l.way)} m and ${steep(line)} m`);
  const bow = Array.from({ length: 31 }, (_, i) => [200 * Math.cos(i * 0.06), 200 * Math.sin(i * 0.06)]),
    o = partings(bow, { height: () => 0, cart: free, foot: free });
  assert.equal(o.loops.length, 0);
  assert.ok(o.cuts.length === 1 && long(o.cuts[0].way) < 0.91 * (o.cuts[0].to - o.cuts[0].from));
  assert.equal(partings(bow, { height: () => 0, cart: free, foot: (x, z) => (Math.hypot(x, z) < 190 ? NEVER : 0) }).cuts.length, 0); // prettier-ignore
});
test('whoever takes a way of their own is as far along the road as that way is long', () => {
  const list = [{ from: 100, to: 200, way: [[100, 0], [150, 150], [200, 0]] }], // prettier-ignore
    all = long(list[0].way);
  assert.equal(paces(list, 0, 90), 90);
  assert.ok(Math.abs(paces(list, 50, 50 + all + 10) - 210) < 1e-6);
  assert.ok(Math.abs(paces(list, 210, -(10 + all / 2)) - 150) < 1e-6);
  assert.equal(paces(undefined, 5, 7), 12);
  const q = aside(list, 150);
  assert.ok(D([q.x, q.z], [150, 150]) < 1e-6 && aside(list, 90) === null);
});
test('in the land the carts have ways of their own round what is too steep, and people short ones, all of them dry and clear', async () => {
  const { sites } = await import('hinterland/js/steading.js'),
    t = new Trade(N, null, 1),
    ends = ({ way }) => [way[0], way.at(-1)].map(q => t.nearest(...q)),
    climb = way => {
      // metres of it that go up by more than one in eight
      const p = [...steps(way, 6)],
        y = p.map(q => sample(...q));
      return p.filter((_, i) => i > 1 && i < p.length - 2 && Math.abs(y[i + 2] - y[i - 2]) > D(p[i - 2], p[i + 2]) * 0.125).length * 6; // prettier-ignore
    };
  assert.ok(N.loops.length > 5 && N.cuts.length > 3, `${N.loops.length} and ${N.cuts.length}`);
  let was = 0,
    is = 0;
  for (const l of [...N.loops, ...N.cuts]) {
    const [a, b] = ends(l);
    assert.ok(a.i === b.i && a.d < 1 && b.d < 1, 'from a road back to the same road');
    for (const q of steps(l.way)) {
      const y = sample(...q);
      assert.ok(water(...q) < y || deck(...q, y) > water(...q), `wet at ${q}`);
      assert.ok(
        sites.every(o => o.plots.every(p => D([p.mx, p.mz], q) > 9)),
        `through somebody's yard at ${q}`,
      );
    }
    const far = Math.abs(a.m - b.m);
    if (N.cuts.includes(l)) assert.ok(long(l.way) < 0.96 * far);
    else {
      const road = t.ways[a.i],
        [m, n] = [Math.min(a.m, b.m), Math.max(a.m, b.m)];
      was += climb(Array.from({ length: Math.ceil((n - m) / 6) }, (_, i) => Object.values(t.on(a.i, m + i * 6)))); // prettier-ignore
      is += climb(l.way);
      assert.ok(road);
    }
  }
  assert.ok(is < 0.4 * was, `${is} m too steep instead of ${was}`);
});
test('a cart takes longer over its own way, and somebody on foot is there sooner', () => {
  const t = new Trade(N, null, 3),
    went = (kind, l) => {
      // how far along the road one gets in a step that begins where they part, and how near to their own way
      const a = t.nearest(...l.way[0]),
        b = t.nearest(...l.way.at(-1)),
        r = t.ways[a.i],
        on = b.m > a.m;
      const p = { id: 7, kind },
        was = on ? a.m : r.long - a.m,
        gone = t.onward(p, [a.i, on], was, long(l.way) / 2),
        m = on ? gone : r.long - gone,
        [q, e] = [t.on(a.i, a.m), t.on(a.i, m)];
      Object.assign(p, { on: [a.i, a.m, m], px: q.x, pz: q.z, x: e.x, z: e.z });
      const own = { ...p, ...Object.fromEntries(['x', 'z'].map(k => [k, l.way.at(-1)[k === 'x' ? 0 : 1]])), on: [a.i, a.m, b.m] }; // prettier-ignore
      const w = t.where(own, (t.s.t + 0.5) / 96);
      return { far: (gone - was) / Math.abs(b.m - a.m), off: beside(l.way, [w.x, w.z]), road: t.nearest(w.x, w.z).d }; // prettier-ignore
    };
  for (const [kind, list] of [
    ['cart', N.loops],
    ['walker', N.cuts],
  ])
    // prettier-ignore
    for (const l of list) {
      const { far, off } = went(kind, l);
      assert.ok(Math.abs(far - 0.5) < 0.02 && off < 0.5, `${kind}: ${far} of the way, ${off} m beside it`);
    }
  assert.ok(N.loops.filter(l => went('walker', l).road < 0.5).length > N.loops.length / 2, 'people on foot stay on the steep path, unless there is a wet hollow to cut through'); // prettier-ignore
});
