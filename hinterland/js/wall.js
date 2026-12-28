// The wall of a city: where it runs, how strong it is where, and how it came to look as it does. Only sums; rampart.js draws it.
// It runs in straight stretches from corner to corner over the ground as it lay there (tools/wall-line.mjs finds the corners). Where the ground falls
// away outside it is low and thin, where anybody can walk up to it it is high and thick, with a ditch before it and a tower every thirty metres.
// It never comes closer to the middle than 232 m (its inner face 229.7), so that the round streets inside it have their room.
// Places are given in metres from the middle of the city, x and z, or as r and a. Along a side of the wall one counts from its first corner.
import { hash, lerp, smooth } from 'base/random.js';

const TAU = Math.PI * 2,
  { min, max, cos, sin, hypot, round, floor, ceil, abs, atan2 } = Math,
  wrap = a => a - TAU * round(a / TAU);
export const NEAREST = 232, // where the wall crosses the ways out of the city
  HALF = 2.3, // from the middle of the wall to its inner face
  GATE = 17, // half as much as a gatehouse takes of the wall
  BEGUN = 95; // the year of the city in which it was given a wall, as in fabric.js
// What wall-line.mjs found. fall: how far the ground lies below the city outside, every five degrees.
const LAID = {
  meridian: {
    corners: [[232,75.4],[118.2,232],[-75.4,232],[-232,118.2],[-232,-89.1],[-103.3,-232],[75.4,-232],[177.6,-159.9],[232,-62.2]], // prettier-ignore
    fall: [4,6,8,5,5,5,5,6,6,5,5,4,3,2,1,0,0,-1,-1,3,-1,-3,-2,-1,1,1,2,4,6,-1,-3,-3,-2,-1,0,2,2,3,3,4,4,4,4,3,3,1,0,-2,-2,-4,-5,-6,-3,1,-2,-3,-3,-4,-5,-7,-7,-3,-2,-3,-6,-4,0,-2,-3,2,2,3], // prettier-ignore
    roads: [1, 1, 1, 1],
  },
  hartholm: {
    corners: [[232,62.2],[183.4,148.5],[89.1,232],[-118.2,232],[-232,118.2],[-232,-62.2],[-163.9,-182.1],[-49.3,-232],[133.9,-232],[232,-62.2]], // prettier-ignore
    fall: [9,7,5,4,4,4,3,2,1,1,1,4,4,3,3,3,2,3,2,0,-1,-3,-4,-4,-5,-4,-2,-1,1,1,2,2,2,1,0,-2,-3,-2,-2,-3,-4,-3,-2,-1,-1,1,2,3,5,7,7,7,7,7,7,7,7,10,10,9,8,9,9,10,10,11,13,15,15,13,11,10], // prettier-ignore
    roads: [1, 1, 1, 0], // no road comes to the fourth: it is a small gate above a slope
  },
};

export class Line {
  constructor(id) {
    const { corners, fall, roads } = LAID[id];
    this.roads = roads;
    this.fall = fall;
    this.sides = corners.map((p, i) => {
      const q = corners[(i + 1) % corners.length],
        long = hypot(q[0] - p[0], q[1] - p[1]),
        ux = (q[0] - p[0]) / long,
        uz = (q[1] - p[1]) / long;
      // n: straight outwards; off: how far the whole side is from the middle
      return { i, p, q, long, ux, uz, nx: uz, nz: -ux, off: p[0] * uz - p[1] * ux, a: atan2(p[1], p[0]) };
    });
    this.most = max(...corners.map(p => hypot(...p)));
    // which side lies in which direction, every degree, and how steep it is outside
    this.at = Array.from({ length: 360 }, (_, i) => {
      const a = (i * TAU) / 360;
      let b = 0;
      for (const s of this.sides) if (wrap(a - s.a) >= 0 && wrap(a - s.a) < wrap(a - this.sides[b].a) + (wrap(a - this.sides[b].a) < 0 ? 99 : 0)) b = s.i; // prettier-ignore
      return b;
    });
    this.steep = fall.map((_, i) => {
      const near = [-1, 0, 1].reduce((t, k) => t + fall[(i + k + 72) % 72], 0) / 3,
        g = round(i / 18) % 4,
        off = abs(wrap(((i - g * 18) * TAU) / 72)); // a road needs its way up to be gentle, and before a gate there has to be room
      return smooth(3.5, 7.5, near) * smooth(roads[g] ? 0.12 : 0.07, roads[g] ? 0.34 : 0.17, off);
    });
  }
  side(a) {
    const n = this.sides.length,
      t = (((a / TAU) % 1) + 1) % 1;
    let i = this.at[floor(t * 360) % 360];
    if (wrap(a - this.sides[(i + 1) % n].a) >= 0) i = (i + 1) % n;
    return this.sides[i];
  }
  // How far the middle of the wall is, in this direction.
  r(a) {
    const s = this.side(a);
    return s.off / (cos(a) * s.nx + sin(a) * s.nz);
  }
  inner(a) {
    const s = this.side(a);
    return (s.off - HALF) / (cos(a) * s.nx + sin(a) * s.nz);
  }
  // 0 where one can walk up to it, 1 above a steep slope.
  scarp(a) {
    const t = ((((a / TAU) % 1) + 1) % 1) * 72,
      i = floor(t);
    return lerp(this.steep[i % 72], this.steep[(i + 1) % 72], t - i);
  }
  // The ground round it, d from the middle: how much of the land's own height shows (0: the level the city stands on), and what is dug out of it.
  ground(d, a) {
    const k = this.scarp(a),
      R = this.r(a),
      flat = lerp(max(262, R + 32), R + 7, k),
      g = abs(wrap(a - (round(a / (TAU / 4)) * TAU) / 4)) * d;
    return {
      R,
      own: smooth(flat, lerp(440, R + 46, k), d),
      dug:
        2.7 * (1 - smooth(0, 0.5, k)) * smooth(14, 22, g) * smooth(4.6, 8.4, d - R) * smooth(20, 13.5, d - R),
      grown: smooth(lerp(R + 21, R + 6, k), lerp(R + 62, R + 34, k), d),
    };
  }
}
export const LINES = { meridian: new Line('meridian'), hartholm: new Line('hartholm') };

// ------------------------------------------------------------------ what happened to it
// How a piece was built. old: great squared stones, most of the first wall. field: whatever stones the fields gave. cut: small squared stone, paid for by good years.
// brick: what one builds with when there is neither stone nor time. new: cut last month.
export const STYLES = ['old', 'field', 'cut', 'brick', 'new'];
const SAYS = {
  begun: 'The first wall is built, of great stones, all the way round',
  siege: 'An army lies before the wall',
  breach: 'The wall is broken down and an army comes in',
  held: 'The wall is broken, and held by those who stand in the gap',
  rich: 'A good year: the wall is raised and given a better tower',
  poor: 'A bad year: stones fall from the wall and nobody puts them back',
};
// Everything about a wall follows from the city, the seed of the world and what has been done to it since the game began, so nothing of it is saved.
// years: how old the city is. since: [{ day, from }], each time it was stormed in this game; from: the direction the army came from. day: today.
export function history(id, seed, { years = 320, since = [], day = 0 } = {}) {
  const line = LINES[id],
    K = floor(seed % 65521) + (id === 'meridian' ? 11 : 503),
    h = (i, q) => hash(K + i * 7, q, 2203),
    log = [{ year: BEGUN, what: 'begun', text: SAYS.begun }],
    parts = [],
    towers = [];
  // ---- as it was laid out: towers at the corners and between them, closest where it is easiest to come near
  for (const s of line.sides) {
    const gates = [0, 1, 2, 3]
        .map(g => ({ g, u: cos((g * TAU) / 4) * NEAREST, v: sin((g * TAU) / 4) * NEAREST }))
        .filter(({ u, v }) => abs(u * s.nx + v * s.nz - s.off) < 0.6)
        .map(({ g, u, v }) => ({ g, t: (u - s.p[0]) * s.ux + (v - s.p[1]) * s.uz }))
        .filter(({ t }) => t > 0 && t < s.long),
      run = [[0, null]];
    for (const { g, t } of gates) run.push([t - GATE, g], [t + GATE, g]);
    run.push([s.long, null]);
    towers.push({ x: s.p[0], z: s.p[1], corner: true, side: s.i });
    for (let k = 0; k < run.length; k += 2) {
      const [u0] = run[k],
        [u1] = run[k + 1];
      if (u1 - u0 < 1) continue;
      const mid = atan2(s.p[1] + (s.uz * (u0 + u1)) / 2, s.p[0] + (s.ux * (u0 + u1)) / 2),
        n = max(1, round((u1 - u0) / lerp(31, 52, line.scarp(mid))));
      for (let i = 0; i < n; i++) {
        // hands and eyes measured this out, not a machine
        const cut = j =>
            j === 0 ? u0 : j === n ? u1 : lerp(u0, u1, (j + 0.24 * (h(s.i * 40 + k * 9 + j, 1) - 0.5)) / n),
          a = cut(i),
          b = cut(i + 1),
          x = s.p[0] + (s.ux * (a + b)) / 2,
          z = s.p[1] + (s.uz * (a + b)) / 2,
          dir = atan2(z, x),
          easy = 1 - line.scarp(dir);
        parts.push({ side: s.i, u0: a, u1: b, x, z, a: dir, easy, gate: run[k][1] !== null && i === 0 ? run[k][1] : run[k + 1][1] !== null && i === n - 1 ? run[k + 1][1] : null }); // prettier-ignore
        if (i) towers.push({ x: s.p[0] + s.ux * a, z: s.p[1] + s.uz * a, side: s.i });
      }
    }
  }
  const N = parts.length;
  parts.forEach((p, i) => {
    p.i = i;
    p.high = lerp(5.4, 8.6, p.easy); // how high one walks on it
    p.low = 0; // how much of that is not of the first wall
    p.style = hash(K + floor((i + 2 * h(0, 3)) / 3), 5, 2203) < 0.34 ? 'field' : 'old'; // several gangs built it, each with the stone it had
    p.top = p.style;
    p.worn = 0.35 + 0.25 * h(i, 2);
    p.mends = [];
    p.breach = null;
    p.props = 0;
  });
  // ---- the years since: good ones, bad ones, and armies. Those come where the ground lets them, and to a gate
  const near = (i, d) => parts[(i + d + N) % N],
    weakest = q => {
      let b = 0,
        v = -1;
      for (const p of parts) {
        const k = p.easy ** 2 * (p.gate !== null ? 1.35 : 1) * (0.35 + hash(K + p.i, q, 2204));
        if (k > v) [v, b] = [k, p.i];
      }
      return b;
    };
  let wealth = 0.5;
  for (let y = BEGUN + 18; y < years; y += 9 + floor(8 * hash(K, y, 2205))) {
    const c = hash(K, y, 2206);
    wealth = min(1, max(0, wealth + 0.5 * (hash(K, y, 2207) - 0.5)));
    if (c < 0.3) {
      const i = weakest(y),
        p = parts[i],
        broke = hash(K, y, 2208) < 0.62;
      log.push({ year: y, what: 'siege', part: i, text: SAYS.siege });
      if (broke) {
        const style = wealth > 0.62 ? 'cut' : wealth > 0.3 ? 'field' : 'brick',
          long = p.u1 - p.u0;
        p.mends.push({ year: y, style, at: lerp(0.28, 0.72, hash(K, y, 2209)) * long, w: min(long * 0.5, 6 + 7 * hash(K, y, 2210)), why: 'breach' }); // prettier-ignore
        log.push({ year: y, what: hash(K, y, 2211) < 0.4 ? 'breach' : 'held', part: i, text: SAYS[hash(K, y, 2211) < 0.4 ? 'breach' : 'held'] }); // prettier-ignore
        for (const d of [-1, 1]) if (near(i, d).easy > 0.4) near(i, d).props++;
        wealth = max(0, wealth - 0.25);
      }
      p.hoard = y; // the wooden gallery that was put up for it
      p.high = min(p.high + 0.9, 10.6);
      p.low += 0.9;
      p.top = broke && wealth < 0.35 ? 'field' : 'cut';
    } else if (wealth > 0.55) {
      const i = floor(hash(K, y, 2212) * N);
      for (let d = 0; d < 3 + floor(4 * wealth); d++) {
        const p = near(i, d),
          more = 0.5 + p.easy * 0.8;
        p.high = min(p.high + more, 10.6);
        p.low = min(3.6, p.low + more);
        p.top = 'cut';
        p.worn *= 0.45;
      }
      log.push({ year: y, what: 'rich', part: i, text: SAYS.rich });
      const t = towers[floor(hash(K, y, 2213) * towers.length)];
      t.kind = 'round';
      t.style = 'cut';
      t.year = y;
    } else if (wealth < 0.42) {
      const i = floor(hash(K, y, 2214) * N);
      for (let d = 0; d < 4; d++) {
        const p = near(i, d);
        p.worn = min(1, p.worn + 0.3);
        if (hash(K + d, y, 2215) < 0.55)
          p.mends.push({ year: y, style: hash(K + d, y, 2216) < 0.6 ? 'field' : 'brick', at: lerp(0.12, 0.88, hash(K + d, y, 2217)) * (p.u1 - p.u0), w: 2 + 3 * hash(K + d, y, 2218), h: 0.25 + 0.4 * hash(K + d, y, 2219), why: 'fell' }); // prettier-ignore
        if (hash(K + d, y, 2220) < 0.4) p.props++;
      }
      log.push({ year: y, what: 'poor', part: i, text: SAYS.poor });
    }
  }
  // ---- and in the game itself: an army that got in left a hole. Rubble first, then posts and boards, then new stone
  for (const e of since) {
    const old = day - e.day;
    if (old < 0) continue;
    let b = null,
      v = -1;
    for (const p of parts) {
      const k =
        p.easy *
        (1.2 + cos(p.a - e.from)) *
        (p.gate !== null ? 1.2 : 1) *
        (0.6 + 0.4 * hash(K + p.i, round(e.day), 2221));
      if (k > v) [v, b] = [k, p];
    }
    const long = b.u1 - b.u0,
      gap = { at: long * lerp(0.35, 0.65, hash(K, round(e.day), 2222)), w: min(9, long * 0.36), day: e.day };
    if (old < MENDED)
      b.breach = { ...gap, stage: old < 12 ? 0 : old < 45 ? 1 : 2, high: old < 45 ? 0.3 : lerp(0.3, 0.92, (old - 45) / (MENDED - 45)) }; // prettier-ignore
    else b.mends.push({ ...gap, year: years, style: old < 720 ? 'new' : 'cut', why: 'breach' });
    log.push({ year: years, day: e.day, what: 'breach', part: b.i, text: SAYS.breach });
  }
  // ---- one walks from piece to piece: never more than two and a half metres up or down at once
  for (let k = 0; k < 4; k++)
    for (let i = 0; i < 2 * N; i++) {
      const p = parts[i % N],
        q = near(i % N, 1);
      if (abs(p.high - q.high) > 2.4)
        [p, q].sort((a, b) => a.high - b.high)[0].high = max(p.high, q.high) - 2.4;
    }
  for (const p of parts) {
    p.high = round(p.high * 5) / 5;
    p.low = min(p.low, p.high * 0.45);
    if (p.low < 0.6) [p.low, p.top] = [0, p.style];
    p.props = min(3, p.props);
    p.ivy = id === 'meridian' ? 0 : max(0, p.worn - 0.45) * 1.7;
  }
  for (const [i, t] of towers.entries()) {
    const a = atan2(t.z, t.x),
      by = parts.filter(p => hypot(p.x - t.x, p.z - t.z) < 40);
    t.a = a;
    t.easy = 1 - line.scarp(a);
    // the pieces it stands between: `walk` is the higher of their tops, `foot` the lower
    const l = by.filter(p => p.side === t.side || t.corner).map(p => p.high);
    t.walk = max(...l, 5.4);
    t.foot = min(...l, t.walk);
    t.kind ??= h(i, 21) < 0.2 ? 'open' : 'square';
    t.style ??= 'old';
    t.high = t.walk + lerp(3.4, 5.4, t.easy) + (t.corner ? 1.4 : 0) + 1.2 * h(i, 22);
    t.wide = lerp(5.6, 7.6, t.easy) + (t.corner ? 1 : 0);
    t.roof = h(i, 23) < (id === 'meridian' ? 0.12 : 0.42);
    t.worn = by.length ? by[0].worn : 0.4;
    t.flag = t.corner && h(i, 24) < 0.6;
    t.seed = h(i, 25);
  }
  return { id, line, parts, towers, log, wealth, seed: K };
}
export const MENDED = 150; // days until a hole is a wall again

// ------------------------------------------------------------------ walking on it
const EDGE = 0.32; // how far from the edges somebody walks up there
const LIFT = 0.3,
  TREAD = 0.5; // the steps from one height to the next
export const steps = (from, to) => ceil(abs(to - from) / LIFT - 1e-6);
// The height of the walk at x, z, or null if that is not on top of the wall. Two pieces of different height are joined by steps on the lower one.
export function walk(w, x, z) {
  const a = atan2(z, x),
    s = w.line.side(a),
    v = x * s.nx + z * s.nz - s.off,
    u = (x - s.p[0]) * s.ux + (z - s.p[1]) * s.uz;
  if (v < -HALF + EDGE * 0.4 || v > 1.75) return null;
  const l = w.parts,
    i = l.findIndex(p => p.side === s.i && u >= p.u0 - 0.01 && u <= p.u1 + 0.01);
  if (i < 0) return null; // in a gatehouse
  const p = l[i];
  let y = p.high;
  for (const [d, off] of [
    [-1, u - p.u0],
    [1, p.u1 - u],
  ]) {
    const q = l[(i + d + l.length) % l.length];
    if (
      (d < 0 ? p.gate !== null && gateAt(w, p, -1) : p.gate !== null && gateAt(w, p, 1)) ||
      q.high <= p.high
    )
      continue;
    y = max(y, q.high - LIFT * (floor(off / TREAD) + 1));
  }
  return y;
}
// Whether a gatehouse stands at that end of a piece (-1: where it begins).
export function gateAt(w, p, end) {
  if (p.gate === null) return false;
  const l = w.parts,
    q = l[(p.i + end + l.length) % l.length];
  return q.gate === p.gate && hypot(q.x - p.x, q.z - p.z) > GATE * 2 && q !== p;
}
export { LIFT, TREAD };
// The four walks between the gates: each a list of [r, a] along the middle of the way up there, in the direction of growing a.
export function rounds(w) {
  const l = w.parts,
    from = l.findIndex(p => gateAt(w, p, -1)),
    out = [];
  for (let k = 0; k < l.length; k++) {
    const p = l[(from + k) % l.length],
      s = w.line.sides[p.side];
    if (gateAt(w, p, -1)) out.push([]);
    const n = ceil((p.u1 - p.u0) / 6);
    for (let i = 0; i <= n; i++) {
      const u =
          lerp(p.u0, p.u1, i / n) + (gateAt(w, p, -1) && !i ? 1 : 0) - (gateAt(w, p, 1) && i === n ? 1 : 0),
        x = s.p[0] + s.ux * u - s.nx * 0.7,
        z = s.p[1] + s.uz * u - s.nz * 0.7,
        q = [hypot(x, z), atan2(z, x)],
        was = out.at(-1).at(-1);
      if (was) q[1] = was[1] + wrap(q[1] - was[1]);
      if (!was || q[1] > was[1] + 0.002) out.at(-1).push(q);
    }
  }
  return out;
}
