// A house of several rooms. Whoever can pay for walls puts the bed behind one, then the smoke and the noise of cooking behind another; everybody else lives in one
// room, as household.js furnishes it. divide() puts the walls up, one after the other, each where it hurts no window; home() furnishes what comes of it.
//   divide(room, who)  room and who as in household.js → [part…] or null when it stays one room. The first is the one behind the front door.
//   part  { use, pts, high, top, door: the way in, ways: [the doorways to further rooms], windows, posts, hearth, cuts: [[x, z, x, z]…] which of its walls are thin,
//           leaf: whether the way in can be shut }
//   who.shared  how many households live in it, if there is more than one
//   home(room, who)    the same plan as arrange() gives, for all of the house, with parts: [plan…] and doors: [{ x, z, wide, high, yaw, a, b, leaf }]
// A room that comes with parts already (room.parts) is taken as it is: a castle is planned by its master mason, not by its owner.
import { hash } from './random.js';
import { arrange, walls } from './household.js';

export const HALF = 0.08; // of a wall between two rooms
const { hypot, min, max, floor, abs, atan2 } = Math,
  WIDE = 1.04, // less than that catches the shoulders of whoever walks through
  LEAST = 2.05; // no room is narrower
const areaOf = pts =>
    abs(pts.reduce((v, [a, b], i) => v + a * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * b, 0)) / 2, // prettier-ignore
  // how wide an outline is at its narrowest, over the ways its walls run
  width = pts =>
    min(...walls(pts).map(e => {
      const l = pts.map(p => p[0] * e.ox + p[1] * e.oz);
      return max(...l) - min(...l);
    })), // prettier-ignore
  // how much of the box round it an outline fills: little when it has a tail
  full = pts => {
    const [a, b] = [0, 1].map(i => pts.map(p => p[i]));
    return areaOf(pts) / ((max(...a) - min(...a)) * (max(...b) - min(...b)));
  };
export function holds(pts, x, z) {
  let on = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++)
      if (pts[i][1] > z !== pts[j][1] > z && x < ((pts[j][0] - pts[i][0]) * (z - pts[i][1])) / (pts[j][1] - pts[i][1]) + pts[i][0]) on = !on; // prettier-ignore
  return on;
}

// An outline cut in two by the line where x * nx + z * nz = c: [the part beyond, the part before, the cut], or null when it falls into more pieces.
export function cut(pts, nx, nz, c) {
  const A = [],
    B = [],
    at = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i],
      q = pts[(i + 1) % pts.length],
      a = p[0] * nx + p[1] * nz - c,
      b = q[0] * nx + q[1] * nz - c;
    if (abs(a) < 0.02) return null;
    (a > 0 ? A : B).push(p);
    if (a > 0 !== b > 0) {
      const t = a / (a - b),
        m = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      A.push(m);
      B.push(m);
      at.push(m);
    }
  }
  return at.length === 2 ? [A, B, [...at[0], ...at[1]]] : null;
}
const along = ([x, z, a, b], u, v) => {
  const L = hypot(a - x, b - z) || 1,
    ux = (a - x) / L,
    uz = (b - z) / L;
  return { t: (u - x) * ux + (v - z) * uz, off: abs((v - z) * ux - (u - x) * uz), L };
};

// What each kind of household puts behind a wall of its own, the first thing first: [use, how large as a rule].
const wishes = (who, A) => {
  // Several households under one roof have a room each, and the hearth together.
  if (who.shared > 1) return [['chamber', 14], ['guests', 13], ['guests', 12]].slice(0, who.shared); // prettier-ignore
  // A poor family that has the house to itself puts up one wall before anything else.
  if (who.means < 0.48 && who.heads > 2 && A < 40) return [['chamber', 13]];
  // Who has little and lives large took over somebody's house: some of it is shut up, and some let to whoever pays for a bed.
  if (who.means < 0.48)
    return [
      ['store', 11],
      ['guests', 12],
      ['chamber', 13],
    ];
  const l = [['chamber', 15]],
    works = ['trader', 'reckoner', 'landlord', 'faithful'].includes(who.trade);
  if (A > 34 || who.means > 0.7) l.push(['kitchen', 14]);
  if (who.kids > 0) l.push(['children', 9]);
  if (works) l.push(['study', 10]);
  l.push(['store', 7]);
  if (who.means > 0.72) l.push(['servants', 9]);
  if (who.faith && who.means > 0.82) l.push(['chapel', 7]);
  if (who.means > 0.72) l.push(['guests', 11]);
  return l;
};
const PRIVATE = ['chamber', 'children', 'study', 'chapel', 'guests'],
  // what it costs to have to walk through one: nobody likes to pass a bed
  THROUGH = {
    hall: 0,
    kitchen: 1,
    store: 2.2,
    servants: 3,
    study: 2,
    guests: 3.4,
    children: 2.6,
    chamber: 4,
    chapel: 5,
  };

export function divide(room, who) {
  const A = areaOf(room.pts),
    q = (i, n = 0) => hash(floor((who.seed ?? 0.5) * 65521) + n * 37, i, 2041),
    { door, windows = [], posts = [], hearth } = room;
  // one more room for every dozen steps of floor and more, and sooner for whoever is rich: in a narrow street they would rather have two small rooms than one
  const many = min(8, who.means > 0.7 ? floor((A - 6.5) / 10.5) : floor((A - 11) / 13.5));
  const poor = (who.means ?? 0) < 0.48;
  const tight = who.shared > 1 || (poor && who.heads > 2 && A < 40); // there are too many of them for one room
  if (many < 1 || (!tight && (poor ? A < 40 : who.means < 0.62 && A < 32)) || room.taken?.length) return null; // prettier-ignore
  const want = wishes(who, A).slice(0, tight ? many : poor ? min(3, floor((A - 24) / 14)) : many),
    cuts = [],
    // whether a wall may stand on this line: no window, door or hearth is in its way
    allowed = c => {
      for (const v of [door, ...windows]) {
        const { t, off, L } = along(c, v.x, v.z),
          half = (v.wide ?? 0.6) / 2 + (v === door ? 0.45 : 0.22);
        if (off < half && t > -half - 0.2 && t < L + half + 0.2 && min(abs(t), abs(L - t)) < 0.6)
          return false;
      }
      for (const o of cuts) for (const [x, z] of [[o[0], o[1]], [o[2], o[3]]]) { const { t, off, L } = along(c, x, z); if (off < 0.7 && off > 0.02 && t > -0.1 && t < L + 0.1 && min(t, L - t) < 0.1) return false; } // prettier-ignore
      if (hearth) {
        const x = hearth.x - Math.sin(hearth.yaw) * 0.7,
          z = hearth.z - Math.cos(hearth.yaw) * 0.7,
          { t, off, L } = along(c, x, z);
        if (off < 1.35 && t > -1.2 && t < L + 1.2) return false;
      }
      return true;
    };
  // Takes about so much off an outline, on the side away from the door if that is in it. → [what is taken, what is left]
  const take = (pts, much, k) => {
    const all = areaOf(pts),
      l = [];
    const E = walls(pts).sort((a, b) => b.L - a.L).slice(0, 4), // prettier-ignore
      home = holds(pts, door.x - 0.3 * D.ox, door.z - 0.3 * D.oz);
    for (const [j, e] of E.entries())
      for (const [nx, nz] of [
        [e.ux, e.uz],
        [e.ox, e.oz],
      ]) {
        // prettier-ignore
        const s = pts.map(p => p[0] * nx + p[1] * nz),
          a = min(...s),
          b = max(...s);
        for (let i = 1; i < 24; i++) {
          const c = cut(pts, nx, nz, a + ((b - a) * (i + 0.6 * (q(k, 300 + i + 30 * j) - 0.5))) / 24);
          if (!c || !allowed(c[2])) continue;
          for (const [P, R] of [
            [c[0], c[1]],
            [c[1], c[0]],
          ]) {
            // prettier-ignore
            if (home && holds(P, door.x - 0.3 * D.ox, door.z - 0.3 * D.oz)) continue;
            if (width(P) < LEAST || width(R) < (home ? 2.5 : LEAST)) continue;
            const L = hypot(c[2][2] - c[2][0], c[2][3] - c[2][1]),
              p = areaOf(P),
              seen = windows.some(v => near(P, v) < 0.35);
            l.push({ P, R, cut: c[2], good: -2.4 * abs(p - much) / much - 0.12 * L - 0.5 * max(0, p / width(P) ** 2 - 1.7) - 0.4 * max(0, (all - p) / width(R) ** 2 - 2) + 0.35 * seen - (nx * nz < 0.02 && nx * nz > -0.02 ? 4 * max(0, 0.85 - full(P)) + 1.5 * max(0, 0.7 - full(R)) : 0) + 0.5 * q(k, l.length) }); // prettier-ignore
          }
        }
      }
    return l.sort((a, b) => b.good - a.good)[0];
  };
  const near = (pts, v) =>
    min(...walls(pts).map(e => {
      const t = max(0, min(e.L, (v.x - e.x) * e.ux + (v.z - e.z) * e.uz));
      return hypot(v.x - e.x - e.ux * t, v.z - e.z - e.uz * t);
    })); // prettier-ignore
  const D = walls(room.pts).reduce((b, e) => {
    const t = max(0, min(e.L, (door.x - e.x) * e.ux + (door.z - e.z) * e.uz)),
      far = hypot(door.x - e.x - e.ux * t, door.z - e.z - e.uz * t);
    return far < (b?.far ?? 9) ? { ...e, far } : b;
  }, null);
  // First one wall between the hall and where the family sleeps, then one before the kitchen and what belongs to it; what lies behind each is divided again.
  let hall = room.pts;
  const parts = [],
    share = A * (many > 3 ? 0.62 : many > 1 ? 0.56 : 0.42),
    sum = want.reduce((v, w) => v + w[1], 0),
    blocks = [want.filter(w => PRIVATE.includes(w[0])), want.filter(w => !PRIVATE.includes(w[0]))];
  for (const [n, uses] of blocks.entries()) {
    if (!uses.length) continue;
    const size = l => (share * l.reduce((v, w) => v + w[1], 0)) / sum;
    let c = null;
    while (uses.length && !(c = take(hall, size(uses), 1 + n))) uses.pop();
    if (!c) continue;
    hall = c.R;
    cuts.push(c.cut);
    const l = [c.P];
    while (l.length < uses.length) {
      l.sort((a, b) => areaOf(b) - areaOf(a));
      const s = take(l[0], areaOf(l[0]) * (uses.length - l.length > 1 ? 0.5 : 0.42), 10 + n * 10 + l.length);
      if (!s) break;
      cuts.push(s.cut);
      l.splice(0, 1, s.P, s.R);
    }
    for (const pts of l) parts.push({ pts, side: n });
  }
  if (!parts.length) return null;
  parts.unshift({ pts: hall, use: 'hall' });
  // Where one room lies against another, a door could be.
  const link = (a, b) => {
    let best = null;
    for (const e of walls(a.pts))
      for (const f of walls(b.pts)) {
        if (e.ux * f.ux + e.uz * f.uz > -0.999) continue;
        const l = [[f.x, f.z], [f.x + f.ux * f.L, f.z + f.uz * f.L]].map(([x, z]) => ({ t: (x - e.x) * e.ux + (z - e.z) * e.uz, off: abs((x - e.x) * e.ox + (z - e.z) * e.oz) })); // prettier-ignore
        if (l[0].off > 0.03 || l[1].off > 0.03) continue;
        const from = max(0, min(l[0].t, l[1].t)),
          to = min(e.L, max(l[0].t, l[1].t));
        if (to - from > WIDE + 0.45 && to - from > (best ? best.to - best.from : 0)) best = { e, from, to };
      }
    return best;
  };
  const n = parts.length,
    links = parts.map((a, i) => parts.map((b, j) => (i < j ? link(a, b) : null)));
  // Who gets which room: of all ways to give them out, the one in which nobody has to go through a bedroom for the bread.
  const tree = uses => {
    const cost = Array(n).fill(1e9),
      by = Array(n).fill(-1),
      done = new Set();
    cost[0] = 0;
    while (done.size < n) {
      let i = -1;
      for (let j = 0; j < n; j++) if (!done.has(j) && (i < 0 || cost[j] < cost[i])) i = j;
      if (cost[i] > 1e8) return null;
      done.add(i);
      for (let j = 0; j < n; j++) {
        const c = cost[i] + 1 + THROUGH[uses[i]];
        if ((links[min(i, j)][max(i, j)] ?? null) && c < cost[j]) [cost[j], by[j]] = [c, i];
      }
    }
    return { by, cost: cost.reduce((a, b) => a + b, 0) };
  };
  let best = null;
  const give = (i, uses, rest) => {
    if (i === n) {
      const t = tree(uses);
      if (!t) return;
      // the kitchen and the bed want room and a window
      const fit = parts.reduce((v, p, j) => v + (j ? abs(areaOf(p.pts) - (want.find(w => w[0] === uses[j])?.[1] ?? 9)) * 0.12 + (['store', 'chapel'].includes(uses[j]) || windows.some(o => near(p.pts, o) < 0.35) ? 0 : 0.8) : 0), 0); // prettier-ignore
      if (!best || t.cost + fit < best.cost) best = { cost: t.cost + fit, uses: uses.slice(), by: t.by };
      return;
    }
    const seen = new Set();
    for (const [k, u] of rest.entries())
      if (!seen.has(u) && PRIVATE.includes(u) === !parts[i].side) {
        seen.add(u);
        give(i + 1, [...uses, u], rest.toSpliced(k, 1));
      }
  };
  give(1, ['hall'], [0, 1].flatMap(s => blocks[s].slice(0, parts.filter((p, i) => i && p.side === s).length).map(w => w[0]))); // prettier-ignore
  if (!best) return null;
  const doors = [];
  for (let j = 1; j < n; j++) {
    const i = best.by[j],
      { e, from, to } = links[min(i, j)][max(i, j)],
      // near one end, so that a wall is left to put things against
      free = to - from - WIDE - 0.4,
      t = from + 0.2 + WIDE / 2 + free * (q(40, j) < 0.5 ? 0.12 : 0.88) * (0.75 + 0.25 * q(41, j)) + (free > 0 ? 0 : free / 2), // prettier-ignore
      use = best.uses[j];
    doors.push({ x: e.x + e.ux * t, z: e.z + e.uz * t, wide: use === 'kitchen' && to - from > 1.7 ? 1.1 : WIDE, high: 1.92, yaw: i < j ? atan2(e.ox, e.oz) : atan2(-e.ox, -e.oz), a: i, b: j, leaf: use !== 'kitchen' }); // prettier-ignore
  }
  return finish(room, parts.map((p, i) => ({ pts: p.pts, use: best.uses[i] })), doors, cuts); // prettier-ignore
}
// Gives each part its own side of the walls, its doorways, windows and whatever stood in the room before.
export function finish(room, parts, doors, cuts) {
  const thin = e =>
    cuts.some(c => {
      const a = along(c, e.x + e.ux * 0.02, e.z + e.uz * 0.02),
        b = along(c, e.x + e.ux * (e.L - 0.02), e.z + e.uz * (e.L - 0.02));
      return a.off < 0.03 && b.off < 0.03 && min(a.t, b.t) > -0.05 && max(a.t, b.t) < a.L + 0.05;
    });
  return parts.map((p, i) => {
    const E = walls(p.pts),
      moved = E.map((e, j) => {
        // where this wall and the one before it meet, once each has moved in by half its thickness
        const a = E[(j + E.length - 1) % E.length],
          ta = thin(a) ? HALF : 0,
          te = thin(e) ? HALF : 0,
          k = a.ox * e.oz - a.oz * e.ox,
          A = a.ox * e.x + a.oz * e.z - ta,
          B = e.ox * e.x + e.oz * e.z - te;
        return abs(k) < 0.08 ? [e.x - e.ox * te, e.z - e.oz * te] : [(A * e.oz - B * a.oz) / k, (a.ox * B - e.ox * A) / k]; // prettier-ignore
      }),
      mine = doors.filter(d => d.a === i || d.b === i).map(d => {
        const s = d.a === i ? -1 : 1; // yaw points out of a, into b
        return { ...d, x: d.x + s * HALF * Math.sin(d.yaw), z: d.z + s * HALF * Math.cos(d.yaw) };
      }), // prettier-ignore
      way = i ? mine.find(d => d.b === i) : room.door,
      on = v =>
        walls(moved).some(e => {
          const t = (v.x - e.x) * e.ux + (v.z - e.z) * e.uz;
          return t > 0.1 && t < e.L - 0.1 && abs((v.x - e.x) * e.ox + (v.z - e.z) * e.oz) < 0.3;
        });
    return {
      ...p,
      pts: moved,
      high: p.high ?? room.high,
      top: p.high ?? room.high,
      place: p.place,
      pillars: room.pillars,
      floor: room.floor,
      door: way,
      ways: mine.filter(d => d !== way),
      windows: (room.windows ?? []).filter(on),
      posts: (room.posts ?? []).filter(o => holds(moved, o[0], o[1])),
      hearth: room.hearth && on(room.hearth) ? room.hearth : undefined,
      thin: walls(moved).map(e => {
        const o = { ...e, x: e.x + e.ox * HALF, z: e.z + e.oz * HALF };
        return thin({ ...o, x: o.x + o.ux * 0.1, z: o.z + o.uz * 0.1, L: max(0.1, o.L - 0.2) });
      }),
    };
  });
}

// Rooms somebody else has built (base/shaped.js, rooms()), each given a use: nobody likes to go through where another sleeps, and the family wants the larger ones.
//   given(l, who) → parts for room.parts. l: [{ pts, floor, top, doors: [{ x, z, yaw (looking out of that room), wide }] the first the way in, windows, posts, hearth }…]
export function given(l, who, as = R => R) {
  const from = l.map((R, i) => (i ? l.findIndex((o, j) => j < i && o.doors.some(d => hypot(d.x - R.doors[0].x, d.z - R.doors[0].z) < 0.1)) : -1)), // prettier-ignore
    want = wishes(
      { ...who, means: max(0.5, who.means ?? 0) },
      l.reduce((v, R) => v + areaOf(R.pts), 0),
    );
  while (want.length < l.length - 1) want.push(['guests', 10]);
  let best = null;
  const give = (i, uses, rest) => {
    if (i === l.length) {
      let v = 0;
      for (let j = 1; j < i; j++) {
        v += 0.15 * abs(areaOf(l[j].pts) - (want.find(w => w[0] === uses[j])?.[1] ?? 9));
        for (let k = from[j]; k > 0; k = from[k]) v += THROUGH[uses[k]];
      }
      if (!best || v < best.v) best = { v, uses };
      return;
    }
    for (const u of new Set(rest)) give(i + 1, [...uses, u], rest.toSpliced(rest.indexOf(u), 1));
  };
  give(1, ['hall'], want.slice(0, l.length - 1).map(w => w[0])); // prettier-ignore
  return l.map((R, i) => {
    const [d, ...ways] = R.doors,
      yaw = d.yaw + Math.PI; // out of the room before, into this one
    return { ...as(R), use: best.uses[i], ways, door: i ? { ...d, yaw, x: d.x + HALF * Math.sin(yaw), z: d.z + HALF * Math.cos(yaw), high: 2, a: from[i], b: i, leaf: false } : d }; // prettier-ignore
  });
}
export function home(room, who) {
  const parts =
    room.parts ??
    (room.use ? null : divide(room, { ...who, seed: who.seed ?? 0.5, means: who.means ?? 0.35 })); // a workshop or a bunkhouse is one room
  if (!parts) {
    const p = arrange(room, who);
    return { ...p, parts: [p], doors: [] };
  }
  const has = u => parts.some(p => p.use === u),
    seed = who.seed ?? 0.5,
    doors = parts.flatMap(({ door: d }, i) =>
      // in the middle of the wall
      i
        ? [
            {
              ...d,
              b: i,
              use: parts[i].use,
              x: d.x - HALF * Math.sin(d.yaw),
              z: d.z - HALF * Math.cos(d.yaw),
            },
          ]
        : [],
    );
  let dyes;
  const l = parts.map((p, i) => {
    const plan = arrange(p, { ...who, seed: (seed + i * 0.1379) % 1, dyes, home: undefined, has });
    dyes ??= plan.who.dyes;
    plan.who.dyes = dyes;
    return plan;
  });
  // From room to room, by the doors.
  const partOf = ([x, z]) => {
      const i = parts.findIndex(p => holds(p.pts, x, z));
      return i < 0 ? 0 : i;
    },
    up = i => {
      const way = [i];
      while (way.at(-1)) way.push(parts[way.at(-1)].door.a);
      return way;
    },
    route = (from, to) => {
      const a = partOf(from),
        b = partOf(to);
      if (a === b) return l[a].route(from, to);
      const A = up(a),
        B = up(b),
        top = A.find(i => B.includes(i)),
        chain = [...A.slice(0, A.indexOf(top) + 1), ...B.slice(0, B.indexOf(top)).reverse()],
        out = [];
      let at = from;
      for (const [k, i] of chain.entries()) {
        const next = chain[k + 1],
          d =
            next === undefined
              ? null
              : doors.find(d => (d.a === i && d.b === next) || (d.b === i && d.a === next)),
          by = s => [d.x + s * 0.5 * Math.sin(d.yaw), d.z + s * 0.5 * Math.cos(d.yaw)],
          s = d?.a === i ? 1 : -1,
          w = l[i].route(at, d ? by(-s) : to);
        if (!w) return null;
        out.push(...(out.length ? w.slice(1) : w));
        if (d) out.push((at = by(s)));
      }
      return out;
    };
  return {
    items: l.flatMap(p => p.items),
    // a chair in the hall can stand in the way of a whole chamber, which arrange() does not see from in there
    spots: l
      .flatMap((p, i) => p.spots.map(s => ({ ...s, room: i })))
      .filter(s => !s.room || route(l[0].start, [s.x, s.z])),
    lamps: l.flatMap(p => p.lamps),
    room,
    who: { ...l[0].who, dyes },
    hearth: l[0].hearth ?? l.find(p => p.hearth)?.hearth,
    area: areaOf(room.pts),
    start: l[0].start,
    route,
    parts: l,
    doors,
  };
}
