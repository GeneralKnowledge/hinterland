// The wall of a city as one sees it, bumps into it, climbs it and walks along it. What it is like where is decided in wall.js; this only draws that,
// a sixteenth of the way round at a time, and draws a piece again when something has happened to it and nobody stands by.
// Every piece is drawn in its own frame: x along the wall (against the way it is counted), y up from the line of the ground, z outwards, 0 in the middle;
// then it is bent until it lies on its slope and closes with the next one at a corner.
import * as THREE from 'base/vendor/three.module.min.js';
import { Mason, given } from 'base/blocks.js';
import { STONE, WOOD, THATCH, BURNT, STRAW, IRON, DAUB, EARTH, OLD, GLOW, windowOf } from 'base/stuff.js';
import { rough, fence, boards } from 'base/handmade.js';
import { haystack } from 'base/oldways.js';
import { overgrow } from 'base/climbers.js';
import { hash, lerp } from 'base/random.js';
import { beside } from 'base/townplan.js';
import { CITIES } from './lands.js';
import { front, bare } from 'base/ages.js';
import { MASONRY, SHAPES, wider, skirt, lid, bulk, crest, cap } from 'base/towers.js';
import { wall } from 'base/skyline.js';
import { linesOf, history, walk, rounds, gateAt, HALF, LIFT, TREAD, RISE, GO } from './wall.js';

const SHY = 0.9; // as in quarter.js
const TAU = Math.PI * 2,
  { min, max, cos, sin, hypot, round, floor, ceil, abs, atan2, sqrt, PI } = Math,
  CELLS = 16,
  C = 24,
  DOWN = -3.4, // how far everything goes into the ground, where that is level
  no = { solid: false },
  wood = { mat: WOOD, ...no },
  dark = { mat: BURNT, ...no, seed: 0.3 };
// The stuff of each way of building (STYLES in wall.js). A glyph below 0 is a tint of the stone, see homeF in base/glsl-folk.js.
const STONES = { ...MASONRY, field: { mat: STONE, glyph: -2 }, brick: MASONRY.cut2, new: { mat: OLD, course: 0.4, glyph: -4 } }, // prettier-ignore
  DRY = { ...STONES, field: { mat: STONE, glyph: -6 } }; // in the sand nothing grows on it
// `old` is the stone of whoever began this wall, `cut` that of whoever came next.
const stuffOf = w => {
  const l = w.line.dry ? DRY : STONES,
    k = w.folk.indexOf(w.gates[0]?.first ?? w.folk[0]);
  return { ...l, old: l[`old${w.folk[k].stone}`], cut: l[`cut${(w.folk[k + 1] ?? w.folk[k]).stone}`] };
};
let STUFF = null;
// Something with six sides whose foot and top differ: x0 to x1, y0 to y1, and z from the inside to the outside, below and above.
const slab = (b, x0, x1, y0, y1, z0, z1, w0, w1, o) =>
  b.hex([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, w0], [x1, y1, w0], [x1, y1, w1], [x0, y1, w1]], o); // prettier-ignore
const slabOnly = (b, x0, x1, y0, y1, z0, z1) =>
  b.solidOnly([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], OLD); // prettier-ignore
const TOOTH = 2.15; // from one tooth of the battlements to the next, about
// How many points along a way somebody beside it is, or null if it is not beside them.
const along = (w, [x, z]) => {
  let best = null,
    d = 3;
  for (let i = 0; i < w.length - 1; i++) {
    const [ax, az] = w[i],
      dx = w[i + 1][0] - ax,
      dz = w[i + 1][1] - az,
      k = min(1, max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))),
      e = hypot(x - ax - dx * k, z - az - dz * k);
    if (e < d) ((d = e), (best = i + k));
  }
  return best;
};
// Battlements from x0 to x1 along z0..z1, standing on y. Some have fallen, and some of those were put back with whatever lay about.
function teeth(b, h, x0, x1, y, z0, z1, { style, worn, tall = 0.95, low = 0.95 }) {
  const n = max(1, round((x1 - x0) / TOOTH)),
    s = (x1 - x0) / n,
    st = STUFF[style];
  slab(b, x0, x1, y - 0.05, y + low, z0, z1, z0 + 0.03, z1 - 0.05, {
    ...st,
    course: min(st.course ?? 0, 0.46),
    seed: h(1),
  });
  for (let i = 0; i < n; i++) {
    const q = k => h(i * 9 + k + 10),
      gone = q(1) < worn * 0.3,
      mended = !gone && q(2) < worn * 0.35,
      w = s * lerp(0.56, 0.68, q(3)),
      x = x0 + s * (i + 0.5) + 0.12 * (q(4) - 0.5),
      H = gone ? 0.12 + 0.3 * q(5) : tall * lerp(0.92, 1.06, q(5));
    slab(b, x - w / 2, x + w / 2, y + low - 0.03, y + low + H, z0 + 0.02, z1 - 0.07, z0 + (gone ? 0.1 : style.startsWith('cut') ? 0.16 : 0.04), z1 - 0.1, {
      ...(mended ? STUFF[q(6) < 0.6 ? 'field' : 'brick'] : { ...st, course: 0 }),
      seed: q(7),
      ...no,
    }); // prettier-ignore
  }
}
// A hole to shoot through: a dark slit with a stone round it. face: z of the wall there.
function slit(f, x, y, z, turn = 0) {
  f.block(x, y - 0.12, z, 0.62, 1.5, 0.05, { mat: OLD, glyph: -1, ...no, yaw: turn });
  f.block(x, y, z + (turn ? 0 : 0.03), turn ? 0.06 : 0.13, 1.24, 0.06, { ...dark, yaw: 0 });
}
// The front of the wall at a height, before it bulges: it leans back a little.
const face = (y, H) => HALF - (0.42 * (y - DOWN)) / (H - DOWN);

// ------------------------------------------------------------------ a piece of wall between two towers
function piece(b, f, w, p, { war, stair }) {
  const L = p.u1 - p.u0,
    a = L / 2,
    H = p.high,
    J = H - p.low,
    h = q => hash(p.no, q, 2231),
    bulge = (0.05 + 0.2 * p.worn) * (h(1) - 0.3),
    sag = 0.13 * p.worn;
  const D = min(DOWN, p.down - 1.3),
    old = w.line.left !== null;
  b.stretch = f.stretch = max(2.4, L / 5);
  // Straight was what they aimed for. At its ends, where it meets a tower, it is where it should be.
  const bent = ([x, y, z]) => {
      const u = min(1, max(-1, x / a)),
        k = (1 - u * u) * min(1, max(0, y / H));
      return [
        x,
        y - sag * k * (1 + 0.5 * sin(x * 0.4 + h(2) * 6)),
        z + bulge * k * (1 + 0.6 * sin(x * 0.23 + h(3) * 6)),
      ];
    },
    X = u => a - u, // from a place along the side
    hole = p.breach,
    // whether something at u, so wide to either side, would be in a door or over the water
    open = (u, r = 0) =>
      (hole && abs(u - hole.at) < hole.w / 2 + r) || p.holes.some(o => abs(u - o.u) < o.half + r),
    lo = STUFF[p.style],
    up = STUFF[p.top];
  const run = (x0, x1, H, J, from = D) => {
    if (x1 - x0 < 0.3) return;
    if (J > from) slab(b, x0, x1, from, J, -HALF, face(from, H), -HALF, face(J, H), { ...lo, seed: h(4) });
    if (from === D)
      slab(b, x0, x1, D, 1.3 + 0.5 * h(5), HALF - 0.4, HALF + 1.05, HALF - 0.4, HALF + 0.02, {
        ...lo,
        seed: h(6),
      }); // a foot that leans against it
    if (H > J + 0.1) {
      J = max(J, from);
      slab(b, x0, x1, J, H, -HALF + 0.07, face(J, H) - 0.09, -HALF + 0.07, face(H, H) - 0.05, {
        ...up,
        seed: h(7),
      });
      if (J > from) slab(b, x0, x1, J - 0.1, J + 0.12, -HALF - 0.05, face(J, H) + 0.07, -HALF - 0.05, face(J, H) + 0.03, { ...STUFF.cut, course: 0, ...no, seed: h(8) }); // prettier-ignore
    }
  };
  const all = q => {
    // from door to door, and over each of them an arch
    const gaps = [
      ...p.holes.map(o => ({ u: o.u, r: o.half, o })),
      ...(hole ? [{ u: hole.at, r: hole.w / 2 }] : []),
    ].sort((a, b) => a.u - b.u);
    let u = 0;
    if (p.fate === 'stump') {
      // what was not worth carrying away
      const n = max(4, round(L / 3.2));
      for (let i = 0; i < n; i++) {
        const u0 = (L * i) / n,
          u1 = (L * (i + 1)) / n;
        if (open((u0 + u1) / 2, 0.8)) continue;
        const y = max(0.35, H * (0.5 + 0.75 * h(400 + i) * h(430 + i)));
        slab(
          b,
          X(u1),
          X(u0),
          D,
          y,
          -HALF,
          face(D, H),
          -HALF + 0.15 * h(460 + i),
          face(y, H) - 0.3 * h(490 + i),
          { ...lo, seed: h(4) },
        );
      }
      return;
    }
    for (const g of gaps) {
      run(X(g.u - g.r), X(u), H, J);
      if (g.o && !old) arches(b, f, X(g.u), g.o, H, h, (x0, x1, from) => run(x0, x1, H, J, from));
      u = g.u + g.r;
    }
    run(-a, X(u), H, J);
    const out = face(H, H);
    const wide = old ? gaps : gaps.filter(g => !g.o); // open to the sky
    if (!wide.length) {
      slab(q, -a, a, H - 0.42, H - 0.16, out - 0.2, out + 0.13, out - 0.2, out + 0.17, {
        ...STUFF.cut,
        course: 0,
        ...no,
        seed: h(9),
      });
      teeth(q, k => h(k + 100), -a, a, H, out - 0.52, out, { style: p.top, worn: p.worn });
    } else
      for (const [i, [u, v]] of [...wide, null]
        .map((g, i) => [i ? wide[i - 1].u + wide[i - 1].r + 0.4 : 0, g ? g.u - g.r - 0.4 : L])
        .entries())
        if (v - u > 1.2) teeth(q, k => h(k + 100 + i * 200), X(v), X(u), H, out - 0.52, out, { style: p.top, worn: p.worn }); // prettier-ignore
  };
  b.bend(bent, all);
  // A later front over all that, with holes where the old wall looks out, and left open round every door.
  const S = p.fate === 'stump' ? null : p.skin,
    thick = S ? 0.24 : 0;
  if (S) {
    const top = (H - 0.46) * S.to,
      doors = [
        ...p.holes.map(o => [o.u, o.half + 0.7, crown(o, H).top + 0.6]),
        ...(hole ? [[hole.at, hole.w / 2 + 0.4, H + 1]] : []),
      ].map(([u, r, y]) => ({ u, w: 2 * r, y: (y + D) / 2, h: y - D, door: true }));
    b.bend(bent, () =>
      front(
        b,
        (u, y, out) => [X(u), y, face(y, H) + (out ? thick : -0.05)],
        L,
        1.2,
        top,
        [...S.gaps, ...doors],
        q => hash(p.no + q, S.year, 2234),
        { ...STUFF[S.style], ...no, seed: h(11) },
      ),
    );
  }
  // Where it once was broken or fell, and was made good with what there was then: ragged, wider at the top, and not quite flush.
  for (const [n, m] of p.mends.entries()) {
    if (p.fate === 'stump' || p.holes.some(o => abs(o.u - m.at) < o.half + m.w * 0.7)) continue;
    const over = S && m.year > S.year ? thick : 0, // on the new front, or behind it
      q = k => hash(p.no + n * 7, k, 2232),
      st = STUFF[m.style],
      from = m.h ? H * (1 - m.h) : D,
      rows = max(2, round((H - max(0, from)) / 1.05)),
      x = X(m.at),
      lim = v => min(a - 0.05, max(-a + 0.05, v));
    b.bend(bent, () => {
      for (let j = 0; j < rows; j++) {
        const y0 = j ? lerp(max(0, from), H - 0.45, j / rows) : from,
          y1 = lerp(max(0, from), H - 0.45, (j + 1) / rows),
          wide = (m.w / 2) * lerp(m.h ? 0.35 : 0.5, 1, ((j + 1) / rows) ** 0.8),
          l = lim(x - wide * (0.8 + 0.4 * q(j * 5 + 1))),
          r = lim(x + wide * (0.8 + 0.4 * q(j * 5 + 2)));
        if (r - l < 0.4) continue;
        const o = { ...st, ...no, seed: q(90) };
        slab(
          b,
          l,
          r,
          y0,
          y1 + 0.02,
          face(y0, H) - 0.3,
          face(y0, H) + 0.075 + over,
          face(y1, H) - 0.3,
          face(y1, H) + 0.075 + over,
          o,
        );
        if (!m.h) slab(b, l, r, y0, y1 + 0.02, -HALF - 0.05, -HALF + 0.3, -HALF - 0.05, -HALF + 0.3, o);
      }
    });
  }
  // Props against it, put up when it began to lean.
  for (let i = 0; i < p.props; i++) {
    const x = lerp(-a, a, (i + 0.5 + 0.3 * (h(20 + i) - 0.5)) / p.props),
      top = H * lerp(0.55, 0.78, h(24 + i)),
      wd = 0.65 + 0.25 * h(28 + i),
      st = { ...STUFF[h(32 + i) < 0.5 ? 'cut' : 'field'], seed: h(36 + i) };
    if (open(X(x), wd + 0.6)) continue;
    slab(b, x - wd, x + wd, D, top * 0.45, HALF - 0.5, HALF + 2.1, HALF - 0.5, HALF + 1.35, st);
    slab(
      b,
      x - wd * 0.86,
      x + wd * 0.86,
      top * 0.45,
      top,
      HALF - 0.5,
      HALF + 1.15,
      HALF - 0.6,
      HALF - 0.12,
      st,
    );
  }
  if (p.fate === 'stump') return;
  // Slits, and the square holes where the beams of the scaffold were
  const out = y => face(y, H) + 0.02 + (S && y < H * S.to - 1.6 ? thick : 0);
  if (p.easy > 0.3)
    for (let x = -a + 3.4; x < a - 3; x += 6.4 + 1.6 * h(40 + round(x))) {
      if (open(X(x), 0.5)) continue;
      slit(f, x, H - 3.1, out(H - 3.1) + bulge * (1 - (x / a) ** 2) * 0.7);
    }
  if (p.low > 1)
    for (let x = -a + 1.2; x < a - 1; x += 2.3)
      if (!open(X(x), 0.3))
        f.block(x, J + 0.55, out(J) - 0.03 + bulge * (1 - (x / a) ** 2) * 0.9, 0.17, 0.17, 0.06, dark);
  // A rail towards the city, as far as it still stands
  if (!old)
    rough(f, h(50), g => {
      const n = max(2, round(L / 2.6));
      for (let i = 0; i < n; i++) {
        const x0 = lerp(-a, a, i / n),
          x1 = lerp(-a, a, (i + 1) / n);
        if (hash(p.i * 40 + i, w.seed, 2233) < 0.15 + 0.5 * p.worn) continue;
        if (hole && abs((x0 + x1) / 2 - X(hole.at)) < hole.w / 2 + 2) continue;
        if (stair && x0 < stair.x1 + 0.3 && x1 > stair.x1 - 2.4) continue;
        g.block(x0, H - 0.1, -HALF + 0.12, 0.13, 1.1, 0.13, wood);
        for (const y of [0.45, 0.88])
          g.block((x0 + x1) / 2, H + y, -HALF + 0.12, x1 - x0 + 0.1, 0.1, 0.08, wood);
      }
    });
  // Steps up to a neighbour that stands higher
  for (const d of [-1, 1]) {
    const q = w.parts[(p.i + d + w.parts.length) % w.parts.length];
    if (old || gateAt(w, p, d) || q.high <= H) continue;
    for (let k = 0; ; k++) {
      const y = q.high - LIFT * (k + 1);
      if (y < H + 0.02) break;
      const x0 = d < 0 ? a - TREAD * (k + 1) : -a + TREAD * k;
      slab(b, x0, x0 + TREAD, H - 0.3, y, -HALF + 0.1, 1.3, -HALF + 0.1, 1.3, {
        ...STUFF.cut,
        course: 0,
        seed: h(60 + k),
      });
    }
  }
  if (stair) climb(b, stair, H, h);
  // Wooden galleries, put up while the city is at war where an army would come: beside the gates, and where one came before. Of those from last time a few beams are left.
  if (war && p.easy > 0.55 && !hole && (p.gate !== null || p.hoard)) gallery(b, f, a * 0.86, H, h);
  else if (p.hoard)
    for (let x = -a * 0.8; x < a * 0.8; x += 2.5)
      if (h(70 + round(x)) < 0.45)
        f.block(x, H - 0.72, out(H) + 0.35, 0.2, 0.2, 0.75 + 0.9 * h(71 + round(x)), wood);
  if (hole) broken(b, f, p, H, X(hole.at), h);
}
// Where the arch of such a door begins, how high it rises, and where the wall over it begins.
function crown(o, H) {
  const wet = o.kind === 'water',
    n = wet ? max(1, round((2 * o.half) / 5.2)) : 1,
    pier = 1.1,
    w = (2 * o.half - (n - 1) * pier) / n,
    y0 = o.y + (wet ? 1.7 : 2.1),
    rise = min((w / 2) * (wet ? 0.75 : 1), H - y0 - 1.6);
  return { wet, n, pier, w, y0, rise, top: y0 + rise + 0.55 };
}
// A door for a small street, or the way of the water: arches at x, and the wall over them. o: { half, y: its threshold or the bed, kind, dry }.
function arches(b, f, x, o, H, h, over) {
  const { wet, n, pier, w, y0, rise, top } = crown(o, H),
    N = 8,
    cut = { ...STUFF.cut, course: 0, seed: h(501) },
    z1 = face(y0, H);
  over(x - o.half, x + o.half, top);
  for (let i = 0; i < n; i++) {
    const c = x - o.half + w / 2 + i * (w + pier),
      arc = k => [c - (cos((k / N) * PI) * w) / 2, y0 + sin((k / N) * PI) * rise];
    if (i) {
      // it stands in the water with an edge against it
      slab(b, c - w / 2 - pier, c - w / 2, o.y - 1.5, top + 0.02, -HALF, z1, -HALF, z1, {
        ...STUFF.old,
        seed: h(510 + i),
      });
      for (const s of [-1, 1]) b.block(c - w / 2 - pier / 2, o.y - 1.5, s * (HALF - 0.1), pier * 0.72, y0 - o.y + 1.5, pier * 0.72, { ...STUFF.old, seed: h(520 + i), yaw: PI / 4 }); // prettier-ignore
    }
    for (let k = 0; k < N; k++) {
      const [u0, v0] = arc(k),
        [u1, v1] = arc(k + 1);
      b.hex([[u0, v0, -HALF + 0.03], [u1, v1, -HALF + 0.03], [u1, v1, z1 - 0.03], [u0, v0, z1 - 0.03], [u0, top + 0.01, -HALF + 0.03], [u1, top + 0.01, -HALF + 0.03], [u1, top + 0.01, z1 - 0.03], [u0, top + 0.01, z1 - 0.03]], { ...STUFF.old, seed: h(502) }); // prettier-ignore
      // the stones of the arch itself, seen from both sides
      const m = v => [c + (v[0] - c) * (1 + 0.8 / w), y0 + (v[1] - y0) * (1 + 0.42 / rise)],
        [a, d] = [m([u0, v0]), m([u1, v1])];
      for (const [q, r] of [[-HALF - 0.06, -HALF + 0.2], [z1 - 0.2, z1 + 0.06]])
        b.hex([[u0, v0, q], [u1, v1, q], [u1, v1, r], [u0, v0, r], [a[0], a[1], q], [d[0], d[1], q], [d[0], d[1], r], [a[0], a[1], r]], { ...cut, seed: h(530 + k), ...no }); // prettier-ignore
    }
    if (wet) {
      // iron, so that nobody comes in that way
      const bars = max(4, round(w / 0.42));
      for (let k = 1; k < bars; k++) {
        const u = c - w / 2 + (w * k) / bars,
          e = min(1, abs(u - c) / (w / 2));
        b.block(u, o.y - 0.4, 0.4, 0.09, y0 - o.y + 0.4 + rise * sqrt(1 - e * e), 0.09, { mat: IRON, ...no });
      }
      for (const y of [0.5, 1.5]) b.block(c, o.y + y, 0.4, w, 0.1, 0.12, { mat: IRON, ...no });
      slabOnly(b, c - w / 2, c + w / 2, o.y - 1, y0 + rise, 0.2, 0.6);
    } else
      rough(b, h(540), g =>
        g.block(c - w / 2 + 0.12, o.y + 0.04, -HALF - 0.75, 0.14, 2.75, w * 0.86, {
          mat: WOOD,
          course: 0.18,
          seed: h(541),
        }),
      ); // open, against the wall inside
    if (wet && !o.dry)
      f.block(c, o.y - 0.2, HALF + 0.4, w * 0.5, 0.35, 0.5, {
        mat: WOOD,
        course: 0.3,
        seed: h(550 + i),
        yaw: 0.4 * h(551 + i),
      }); // what the water brought
  }
}
// Stone steps up the inside, along the wall. stair: { x0 where they begin, x1 where they arrive, low: how far the ground there lies below the wall's own line }.
function climb(b, { x0, x1, low }, H, h) {
  const n = ceil(H / RISE),
    d = (x1 - x0) / n;
  // each step is the end of a course that runs on under all those above it
  for (let i = 0; i < n; i++) {
    const u = x0 + d * i,
      y = (H * i) / n,
      o = { ...STUFF.cut, course: 0, seed: h(200 + i) },
      l = min(u, x1),
      r = max(u, x1);
    slab(b, l, r, i ? y : -1, y + H / n, -HALF - 1.45, -HALF + 0.1, -HALF - 1.45, -HALF + 0.1, {
      ...o,
      ...no,
    });
    slabOnly(b, min(u, u + d), max(u, u + d), -1, y + H / n, -HALF - 1.45, -HALF + 0.1);
  }
  // and more at the foot, down to where the ground really lies, which may be lower than the wall reckons
  for (let i = 0; i <= max(0, ceil(low / RISE) - 1); i++) {
    const [u, v] = [x0 - d * i, x0 - d * (i + 1)];
    slab(b, min(u, v), max(u, v), -1.5 - low, 0.02 - i * RISE, -HALF - 1.45, -HALF + 0.1, -HALF - 1.45, -HALF + 0.1, { ...STUFF.old, seed: h(198 - i) }); // prettier-ignore
  }
  const e = d * 4; // somewhere to stand at the top
  slab(b, min(x1, x1 + e), max(x1, x1 + e), -1, H, -HALF - 1.45, -HALF + 0.1, -HALF - 1.42, -HALF + 0.1, {
    ...STUFF.old,
    seed: h(199),
  });
}
function gallery(b, f, a, H, h) {
  const n = max(2, round((2 * a) / 3)),
    z0 = face(H, H) - 0.1,
    z1 = z0 + 1.7,
    y = H + 0.75;
  rough(b, h(80), g => {
    g.block(0, y, (z0 + z1) / 2, 2 * a, 0.12, z1 - z0, { mat: WOOD, course: 0.6 });
    for (let i = 0; i < n; i++) {
      const x = lerp(-a, a, (i + 0.5) / n),
        wd = (2 * a) / n;
      g.block(x, y + 0.1, z1, wd - 0.08, 0.95 + 0.1 * h(81 + i), 0.09, {
        mat: WOOD,
        course: 0.7,
        seed: h(90 + i),
      });
      if (h(120 + i) < 0.75)
        g.block(x, y + 1.35, z1, wd - 0.3, 0.75, 0.09, { mat: WOOD, course: 0.6, seed: h(100 + i), ...no });
    }
    const e = a + 0.2;
    g.hex([[-e, y + 3.5, z0 - 1.4], [e, y + 3.5, z0 - 1.4], [e, y + 2.35, z1 + 0.6], [-e, y + 2.35, z1 + 0.6], [-e, y + 3.6, z0 - 1.4], [e, y + 3.6, z0 - 1.4], [e, y + 2.47, z1 + 0.6], [-e, y + 2.47, z1 + 0.6]], { mat: WOOD, course: 0.4, ...no }); // prettier-ignore
    for (let i = 0; i <= n; i++) {
      const x = lerp(-a, a, i / n);
      g.block(x, y - 0.1, z1, 0.17, 2.75, 0.17, wood);
      g.block(x, H - 0.05, z0 - 1.05, 0.17, 4.05, 0.17, wood);
      g.block(x, y - 1.5, z0 + 0.25, 0.16, 2.0, 0.16, { ...wood, pitch: 0.72 });
    }
  });
}
// Where an army came in. First the stones lie as they fell, with planks over them for the guards; then somebody has set posts and boards; then it is built up again.
function broken(b, f, p, H, x, h) {
  const { w, stage, high } = p.breach,
    y = H * high,
    a = w / 2 + 0.1;
  for (let i = 0; i < 5; i++) {
    const u = lerp(-a, a, i / 5),
      v = lerp(-a, a, (i + 1) / 5),
      t = y * (stage === 2 ? 1 : 0.7 + 0.6 * abs((i - 2) / 2) + 0.3 * h(300 + i));
    slab(b, x + u, x + v, min(DOWN, p.down - 1.3), t, -HALF, face(DOWN, H), -HALF + 0.1, face(t, H) - 0.1, { ...(stage === 2 ? STUFF.new : STUFF.old), seed: stage === 2 ? h(301) : h(310 + i) }); // prettier-ignore
  }
  if (stage < 2)
    for (const z of [HALF + 2.4, -HALF - 1.6])
      b.rubble(x, 0, z, stage ? 2.2 : 3.4, stage ? 14 : 34, 0.75, { mat: OLD, ...no });
  if (stage === 1)
    rough(b, h(320), g => {
      const n = round(w / 0.42);
      for (let i = 0; i < n; i++)
        g.block(x + lerp(-a, a, (i + 0.5) / n), y * 0.6, 0.9, 0.36, H - y * 0.6 + 0.5 + 0.5 * h(330 + i), 0.34, { mat: WOOD, tx: 0.6, tz: 0.6, course: 0.7, seed: h(340 + i) }); // prettier-ignore
      for (const v of [0.35, 0.75])
        g.block(x, y + (H - y) * v, 0.62, w + 0.6, 0.24, 0.2, { ...wood, course: 0.7 });
    });
  if (stage === 2)
    rough(f, h(350), g => {
      for (const z of [HALF + 1.1, -HALF - 1.1])
        for (let i = 0; i <= 3; i++) {
          g.block(x + lerp(-a, a, i / 3), -0.2, z, 0.14, H + 1.6, 0.14, wood);
          if (i < 3)
            for (let v = 1.9; v < H; v += 2)
              g.block(x + lerp(-a, a, (i + 0.5) / 3), v, z * 0.93, (2 * a) / 3 + 0.4, 0.07, 0.7, {
                ...wood,
                course: 0.5,
              });
        }
    });
  if (y < H - 0.3)
    for (const z of [-1.5, -0.95]) b.block(x, H - 0.07, z, w + 1.6, 0.1, 0.5, { mat: WOOD, course: 0.6, seed: h(360) + z * 0.01 }); // prettier-ignore
}

// ------------------------------------------------------------------ towers. The way along the wall passes behind them.
// It is what several ages made of it: `shaft` from the ground up, each with its own shape and stone, and perhaps a `coat` that somebody put round the lot.
function tower(b, f, w, t, k, flag) {
  const h = q => hash(t.no, q, 2241),
    W = t.wide / 2,
    D = min(DOWN, t.down - 1.3),
    Y = t.walk,
    H = t.open ? Y : t.high,
    zi = t.corner ? 1.75 : 1.5,
    z1 = t.wide - 0.4,
    shape = (kind, y, z0, more = 0) =>
      SHAPES[kind](W - (0.28 * y) / t.high + more, z1 - (0.5 * y) / t.high + more, z0),
    foot = t.shaft[0],
    top = t.shaft.at(-1),
    st = { ...STUFF[foot.style], seed: h(5) };
  b.stretch = f.stretch = 9;
  // a foot that leans outwards, and the lowest part, which reaches back under the walk
  const base = shape(foot.kind, 0, -0.6);
  skirt(b, wider(base, 0.8), shape(foot.kind, 1.9, -0.6), D - 0.6, 1.9, st);
  bulk(b, wider(base, 0.3), D - 0.6, 1.9);
  let y = 1.9;
  for (const [i, s] of t.shaft.entries()) {
    const end = i === t.shaft.length - 1 ? H : max(y + 0.6, min(H - 2, s.to * H)),
      o = { ...STUFF[s.style], seed: h(6 + i) },
      // below the walk it is as deep as the wall, above it the walk goes by behind it
      cuts = [y, ...[t.foot - 0.02, Y].filter(c => c > y + 0.05 && c < end - 0.05), end];
    for (let c = 1; c < cuts.length; c++) {
      const back = (cuts[c - 1] + cuts[c]) / 2 < t.foot ? -0.6 : zi,
        lo = shape(s.kind, cuts[c - 1], back),
        hi = shape(s.kind, cuts[c], back);
      skirt(b, lo, hi, cuts[c - 1], cuts[c], o);
      bulk(b, hi, cuts[c - 1], cuts[c]);
      if (back < 0 && cuts[c] < end) lid(b, hi, cuts[c], o); // what one stands on
    }
    if (i < t.shaft.length - 1 || t.open) {
      const back = end < t.foot + 0.05 ? -0.6 : zi,
        l = shape(s.kind, end, back),
        next = t.shaft[i + 1];
      lid(b, wider(l, 0.1), end + 0.02, { ...o, course: 0 });
      if (next) {
        // what comes over it stands out where the old one had no corner: on stones let into it
        const m = wider(shape(next.kind, end, back), 0.12);
        lid(b, m, end - 0.32, { ...STUFF[next.style], course: 0, seed: h(12) }, -1);
        skirt(b, m, m, end - 0.32, end + 0.06, { ...STUFF[next.style], course: 0, seed: h(12) });
      }
    }
    y = end;
  }
  const last = shape(top.kind, H, t.open ? zi + 0.4 : zi);
  // the coat: over the front only, and older stone looks out of it
  if (t.coat && !t.open) {
    const c = t.coat,
      E = 0.34,
      end = 1.9 + (H - 2.6) * c.to,
      l = q => shape(c.kind, q, zi - 0.4, E),
      o = { ...STUFF[c.style], ...no, seed: h(14) },
      r = q => hash(t.no + q, floor(c.r * 9973), 2242),
      n = l(0).length;
    const lens = [];
    for (let i = 0; i < n - 1; i++)
      lens.push(hypot(l(2)[i + 1][0] - l(2)[i][0], l(2)[i + 1][1] - l(2)[i][1]));
    const all = lens.reduce((s, v) => s + v, 0),
      gaps = bare(all, end - D, r, min(1, (320 - c.year) / 220), c.to < 0.8);
    let from = 0;
    lens.forEach((L, i) => {
      const side = [l(2)[i], l(2)[i + 1]],
        nx = -(side[1][1] - side[0][1]) / L,
        nz = (side[1][0] - side[0][0]) / L;
      front(
        b,
        (u, y, out) => {
          const [p, q] = [l(max(0, y))[i], l(max(0, y))[i + 1]],
            k = out ? 0 : -E * 0.98;
          return [lerp(p[0], q[0], u / L) + nx * k, y, lerp(p[1], q[1], u / L) + nz * k];
        },
        L,
        D,
        end,
        gaps.map(g => ({ ...g, u: g.u - from, y: g.y + D })),
        q => r(200 + q + i * 40),
        o,
      );
      from += L;
    });
    bulk(b, l(end), D, end);
  }
  const roofed = t.roof && !t.open;
  crest(b, last, H, q => h(q + 40), {
    st: STUFF[top.style],
    tip: top.tip,
    worn: t.worn,
    roofed,
    back: !t.open,
  });
  if (roofed) cap(b, f, last, H, t.steep, { mat: w.line.dry ? WOOD : h(15) < 0.6 ? THATCH : WOOD, course: 0.35, seed: h(12) }); // prettier-ignore
  const out = q => max(...shape(t.coat && q < H * t.coat.to - 1 ? t.coat.kind : t.shaft.find((s, i) => q < s.to * H || i === t.shaft.length - 1).kind, q, zi, t.coat && !t.open && q < H * t.coat.to - 1 ? 0.34 : 0).map(p => p[1])); // prettier-ignore
  const sharp = q => (t.coat && q < H * t.coat.to - 1 ? t.coat.kind : t.shaft.find((s, i) => q < s.to * H || i === t.shaft.length - 1).kind) === 'beak'; // prettier-ignore
  for (const q of t.open ? [Y - 3.4] : [Y - 3.4, Y + 1.5]) if (!sharp(q)) slit(f, 0, q, out(q) + 0.02);
  if (t.open) return;
  // the door from the walk, and a board or two where it has been kicked in
  f.block(0, Y, zi - 0.03, 1.25, 2.1, 0.08, { mat: OLD, glyph: -1, ...no });
  f.block(0, Y, zi - 0.07, 0.95, 1.9, 0.07, { ...wood, course: 0.2 });
  if (h(8) < t.worn) boards(f, 0, Y + 0.7, zi - 0.14, 0.9, 0.6, h(9));
  if (t.flag) {
    const z = max(...last.map(p => p[1])) + 0.36;
    f.block(0, H - 5.6, z, 1.5, 4.6, 0.05, { mat: flag.mat, glyph: flag.glyph, ...no });
    f.block(0, H - 1.05, z + 0.03, 1.8, 0.1, 0.1, wood);
  }
}

// How high the roof of one of the two towers of a gatehouse is where one stands on it, above the foot of the gatehouse. s: -1 or 1, on which side.
const DECK = 0.4,
  roofOf = (w, g, s, old) => {
    const h = q => hash(g.i + w.seed, q, 2251);
    return (old ? 15 : 23) + 3 * h(1) + 1.4 * (h(4 + s) - 0.5);
  };
// ------------------------------------------------------------------ a gatehouse: two towers and a vault between them. What is let down in it is city.js's.
// highs: how high the wall is that ends at it, for x < 0 and x > 0. old: nobody watches here any more, and a street goes through.
function gate(b, f, w, g, { flag, ringed, highs, old, face: F }) {
  const h = q => hash(g.i + w.seed, q, 2251),
    D = min(DOWN, g.down - 1.3),
    road = true,
    H = (old ? 15 : 23) + 3 * h(1),
    M = 13.4,
    st = { ...STUFF.old, course: 1.15 };
  b.stretch = f.stretch = 12;
  for (const s of [-1, 1]) {
    const x = s * 11.2,
      high = highs[s < 0 ? 0 : 1],
      top = roofOf(w, g, s, old),
      q = i => h(i * 2 + s + 40);
    b.block(x, D, 0.6, 12.6, 2 - D, 14.2, { ...st, tx: 0.91, tz: 0.92, seed: q(1) });
    b.block(x, 2, 0.6, 11.4, high - 2.2, 12.9, { ...st, tx: 0.965, tz: 0.965, seed: q(1) });
    b.block(x, high - 0.35, 0.6, 11.35, 0.4, 12.9, { ...STUFF.cut, course: 0, ...no });
    b.block(x, high, 0.6, 10.9, top - high, 12.3, {
      ...(road ? STUFF.cut : STUFF.old),
      tx: 0.97,
      tz: 0.97,
      seed: q(2),
    });
    // a crown that stands out on stones, so that what is dropped falls on whoever is below
    for (let i = 0; i < 6; i++)
      for (const z of [-5.75, 6.95])
        b.block(x - 4.4 + i * 1.76, top - 1.5, z, 0.5, 1.5, 0.9, {
          ...STUFF.cut,
          course: 0,
          ...no,
          seed: q(3),
        });
    b.block(x, top - 0.1, 0.6, 12.2, 0.5, 13.6, { ...STUFF.cut, course: 0, seed: q(4) });
    const o = { style: road ? 'cut' : 'old', worn: 0.3, tall: 1.15 };
    teeth(b, i => q(i + 50), x - 6.1, x + 6.1, top + 0.4, 6.8, 7.35, o);
    teeth(b, i => q(i + 150), x - 6.1, x + 6.1, top + 0.4, -6.15, -5.6, o);
    for (const e of [-1, 1])
      for (let i = 0; i < 6; i++) {
        b.block(x + e * 5.82, top + 0.35, -4.7 + i * 2.1, 0.55, i % 2 ? 1 : 2.05, 2.1, {
          ...STUFF[o.style],
          course: 0.4,
          seed: q(250 + i + e),
          ...no,
        });
      }
    if (old) {
      // the roof fell in long ago
    } else if (!ringed) {
      // a watch room of wood, with a roof
      b.block(x, top + 0.4, 0.6, 7.2, 3, 8, { mat: WOOD, course: 0.3, seed: q(5) });
      b.block(x, top + 3.4, 0.6, 9.2, 4.6, 10.2, { mat: THATCH, tx: 0.42, tz: 0.03, seed: q(6), ...no });
      f.block(x, top + 1.4, 4.66, 0.9, 0.9, 0.06, { ...windowOf(0.44, 0.3), ...no });
    } else b.block(x, top + 0.4, 0.6, 2.2, 1.5, 2.2, { mat: GLOW, ...no });
    const E = F && 2.4 + (top - 11.5) * F.to; // how high the new front of a later family stands before it
    if (F) {
      const l = more => SHAPES[F.kind](4.9 + more, F.kind === 'broad' ? 9.6 : F.kind === 'square' ? 8.6 : 10.1 + more, 5.6).map(([u, v]) => [x + u, v]), // prettier-ignore
        o = { ...STUFF[F.style], seed: q(300) };
      skirt(b, l(0.5), l(0), D, 1.6, o, false);
      skirt(b, l(0), l(0), 1.6, E, o, false);
      bulk(
        b,
        l(0).map(([u, v]) => [u - x, v]),
        D,
        E,
        x,
      );
      crest(b, l(0), E, i => q(i + 310), { st: STUFF[F.style], tip: F.tip, worn: 0.35, back: false });
      for (const y of [3.6, E - 3.2])
        if (F.kind !== 'beak') slit(f, x, y, max(...l(0).map(p => p[1])) + 0.02);
    }
    for (const [dx, y] of [
      [-2.6, 4.6],
      [2.6, 4.6],
      [-2.6, 11],
      [2.6, 11],
      [0, 16.2],
    ])
      // prettier-ignore
      if (y < top - 3 && !(F && y < E + 2)) slit(f, x + dx, y, 7.02 - (0.2 * y) / 10 + (y > high ? -0.13 : 0));
    if (!old) b.block(x, top - 9.6, 6.72, 3, 7.6, 0.08, { mat: flag.mat, glyph: flag.glyph, ...no });
    if (!old) b.block(x, top - 1.95, 6.8, 3.4, 0.14, 0.14, wood);
    // where the way along the wall ends: a door into the tower
    if (!old) f.block(s * 17.02, high, -0.6, 0.1, 2.1, 1.2, { mat: WOOD, course: 0.2, ...no });
    b.block(s * 5.1, -1, 0.6, 1.2, 11.2, 11, { ...STUFF.old, course: 0.7, seed: q(7) });
    // the two leaves of the gate, open against the sides
    if (!old)
      rough(b, q(8), r => {
        for (let i = 0; i < 4; i++) r.block(s * 4.36, 0.05, 1.2 - i * 1.02, 0.16, 7.2 - 0.25 * i, 0.98, { mat: WOOD, course: 0.15, seed: q(260 + i) }); // prettier-ignore
      });
    if (!old)
      for (const y of [1, 3.4, 5.6]) f.block(s * 4.24, y, -0.35, 0.05, 0.2, 4.1, { mat: IRON, ...no });
  }
  // the vault: stones set in a ring, and the wall that lies on them
  const R = 4.5,
    y0 = 5.6,
    n = 11;
  for (const [z0, z1, m] of [
    [-4.75, -3.9, 'cut'],
    [-3.9, 5.4, 'old'],
    [5.4, 6.25, 'cut'],
  ])
    // prettier-ignore
    for (let i = 0; i < n; i++) {
      const c = j => [cos((j / n) * PI) * R, y0 + sin((j / n) * PI) * R],
        [ax, ay] = c(i),
        [bx, by] = c(i + 1);
      b.hex([[bx, by, z0], [ax, ay, z0], [ax, ay, z1], [bx, by, z1], [bx * 1.17, min(10.8, by * 1.02 + 0.75), z0], [ax * 1.17, min(10.8, ay * 1.02 + 0.75), z0], [ax * 1.17, min(10.8, ay * 1.02 + 0.75), z1], [bx * 1.17, min(10.8, by * 1.02 + 0.75), z1]], { ...STUFF[m], course: 0, seed: h(60 + i), ...no }); // prettier-ignore
    }
  for (const [z0, z1] of [
    [-4.6, -3.95],
    [5.4, 6.0],
  ])
    // prettier-ignore
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const e = [0, 1.2, 2.3, 3.2, 3.9][i],
          x = v => s * max(0.2, Math.sqrt(max(0, R * R - v * v)) * 1.1);
        b.hex([[x(e), y0 + e, z0], [s * 5.2, y0 + e, z0], [s * 5.2, y0 + e, z1], [x(e), y0 + e, z1], [x(e + 1.1), y0 + e + 1.1, z0], [s * 5.2, y0 + e + 1.1, z0], [s * 5.2, y0 + e + 1.1, z1], [x(e + 1.1), y0 + e + 1.1, z1]], { ...st, course: 0, seed: h(70 + i), ...no }); // prettier-ignore
      }
  b.block(0, 10.1, 0.6, 11.4, 10.9 - 0.2, 10.4, { ...STUFF.old, course: 0.8, seed: h(9), tz: 0.98 });
  b.block(0, 20.7, 0.6, 11.4, 0.35, 11.2, { ...STUFF.cut, course: 0, ...no });
  teeth(b, i => h(i + 300), -5.6, 5.6, 21, 5.6, 6.15, { style: 'cut', worn: 0.3 });
  teeth(b, i => h(i + 400), -5.6, 5.6, 21, -4.95, -4.4, { style: 'cut', worn: 0.3 });
  for (const x of [-3, 0, 3]) slit(f, x, M, 5.78);
  for (let i = 0; i < 5; i++)
    f.block(-3.6 + i * 1.8, 10.35, 6.25, 0.5, 0.65, 0.9, { ...STUFF.cut, course: 0, ...no });
  if (ringed && !old) b.ring(0, H + 1.5, 1, 5, 0.9, 0.9, { mat: OLD, gap: 0.2, n: 20, ...no });
}

// ------------------------------------------------------------------ what people have put against it on the inside. deep: how much room there is
function shed(b, f, { long, deep, seed, dye }) {
  const h = q => hash(floor(seed * 9973), q, 2261),
    a = long / 2,
    H = 2.1 + 0.3 * h(1),
    top = H + 0.9 + 0.12 * deep,
    mat = h(2) < 0.45 ? DAUB : h(2) < 0.8 ? WOOD : STONE,
    z1 = -HALF + 0.05,
    z0 = z1 - deep,
    o = { mat, seed: h(3) },
    open = h(4) < 0.4; // without a front: for carts, wood or a beast
  rough(b, h(5), g => {
    for (const s of [-1, 1])
      g.hex([[s * a - 0.12, -0.5, z0], [s * a + 0.12, -0.5, z0], [s * a + 0.12, -0.5, z1], [s * a - 0.12, -0.5, z1], [s * a - 0.12, H, z0], [s * a + 0.12, H, z0], [s * a + 0.12, top, z1], [s * a - 0.12, top, z1]], o); // prettier-ignore
    if (open)
      for (let i = 0; i <= 2; i++) g.block(lerp(-a, a, i / 2), -0.3, z0, 0.18, H + 0.3, 0.18, { mat: WOOD });
    else {
      const d = lerp(-a + 1, a - 1, h(6));
      g.box(-a, d - 0.5, -0.5, H, z0 - 0.1, z0 + 0.12, o);
      g.box(d + 0.5, a, -0.5, H, z0 - 0.1, z0 + 0.12, o);
      g.box(d - 0.5, d + 0.5, 1.85, H, z0 - 0.1, z0 + 0.12, { mat: WOOD, ...no });
      g.block(d, 0, z0 + 0.02, 0.98, 1.86, 0.08, { mat: WOOD, course: 0.2 });
    }
    g.hex([[-a - 0.35, H - 0.12, z0 - 0.55], [a + 0.35, H - 0.12, z0 - 0.55], [a + 0.35, top, z1], [-a - 0.35, top, z1], [-a - 0.35, H + 0.06, z0 - 0.55], [a + 0.35, H + 0.06, z0 - 0.55], [a + 0.35, top + 0.2, z1], [-a - 0.35, top + 0.2, z1]], { mat: h(7) < 0.6 ? THATCH : WOOD, seed: h(8), course: 0.1 }); // prettier-ignore
  });
  if (open)
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 9 - j; i++)
        f.block(-a + 0.6 + (i + j * 0.5) * 0.26, j * 0.22, z1 - deep * 0.45, 0.22, 0.22, deep * 0.7, {
          ...wood,
          seed: h(20 + i + j * 9),
        });
  else if (h(9) < 0.5) f.block(a * 0.4, 1.1, z0 - 0.14, 0.7, 0.8, 0.03, { mat: 10 + dye, ...no });
}
const heap = (b, what, h) => {
  if (what === 'hay') haystack(b, floor(h(1) * 99), true);
  else if (what === 'timber')
    rough(b, h(1), g => {
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 5 - j; i++)
          g.block(-0.9 + i * 0.45 + j * 0.22, j * 0.38, 0, 0.36, 0.36, 5 + h(5 + i + j * 5), { mat: WOOD, course: 0.4, seed: h(30 + i + j * 5) }); // prettier-ignore
    });
  else if (what === 'stones')
    for (let j = 0; j < 3; j++) for (let i = 0; i < 4 - j; i++) b.block(-1.4 + i * 0.95 + j * 0.45, j * 0.5, 0.12 * h(40 + i), 0.86, 0.5, 0.7, { ...STUFF.cut, course: 0, seed: h(50 + i + j * 5), yaw: 0.12 * (h(60 + i + j) - 0.5) }); // prettier-ignore
  else if (what === 'beds')
    for (let i = 0; i < 3; i++) {
      b.block(0, -0.2, -1.6 + i * 1.6, 5, 0.42, 1, { mat: EARTH, tx: 0.94, tz: 0.6, ...no });
      for (let k = 0; k < 9; k++) b.block(-2 + k * 0.5, 0.2, -1.6 + i * 1.6, 0.26, 0.2 + 0.2 * h(70 + k + i * 9), 0.26, { mat: STRAW, tx: 0.3, tz: 0.3, ...no, yaw: k }); // prettier-ignore
    }
};

// ------------------------------------------------------------------ all of it, as part of a city
export class Rampart {
  // site: the city as its plan has it (cities.js)
  constructor(city, { site }) {
    this.city = city;
    this.site = site;
    this.lines = linesOf(site); // the oldest first; the last is the wall of today
    this.line = this.lines.at(-1);
    // where the gatehouses stand and which way they look out; what is let down in them is city.js's
    this.gates = this.line.gates.map(g => ({
      x: g.x,
      z: g.z,
      y: g.y,
      a: g.out,
      yaw: PI / 2 - g.out,
      way: g.way,
    }));
    this.cells = Array.from({ length: CELLS * this.lines.length }, () => ({
      meshes: [],
      things: [],
      dirty: true,
    }));
    this.grid = new Map();
    this.fine = [];
    this.key = null;
    this.w = null;
    this.all = [];
    this.wait = 0;
  }
  // What has been done to it in this game, and whether the city is at war: out of the ledger and the trade of the whole map.
  #told() {
    const { city } = this,
      { g } = city,
      foe = CITIES.find(c => c.id !== city.name),
      from = atan2(foe.z - city.at.z, foe.x - city.at.x),
      since = (g.ledger?.deeds({ kind: 'sacked', to: city.side }, 9) ?? [])
        .map(e => ({ day: e.day, from }))
        .reverse();
    return { since, war: !!city.trade?.s.war?.of.includes(city.side) };
  }
  #read() {
    const { since, war } = this.#told(),
      { st } = this.city.g,
      day = this.city.trade?.day ?? st.era + st.T,
      all = this.lines.map(l => history(l, st.seed, { since, day })),
      w = all.at(-1),
      holes = w.parts.filter(p => p.breach).map(p => [p.i, p.breach.stage, round(p.breach.high * 5)]),
      key = JSON.stringify([
        st.seed,
        war,
        since,
        holes,
        since.length && w.parts.flatMap(p => p.mends.map(m => m.style)).join(),
      ]);
    return { w, all, war, key };
  }
  // Looks whether anything has changed since it was drawn. Nothing changes under the eyes of whoever stands beside it.
  look(now) {
    const n = this.#read();
    if (n.key === this.key) return;
    const { st } = this.city.g,
      { at } = this.city;
    if (!now && this.w && abs(this.line.off(st.x - at.x, st.z - at.z)) < 70) return;
    Object.assign(this, n);
    this.ways = rounds(n.w);
    this.roofs = this.#roofs();
    this.#gaps();
    this.stairs = this.#stairs();
    for (const c of this.cells) c.dirty = true;
  }
  update(dt) {
    if ((this.wait -= dt) > 0) return;
    this.wait = 5;
    this.look();
  }
  // The steps up, as long as the wall is high there today, each in the frame of its piece, where x runs the other way.
  #stairs() {
    const out = new Map();
    for (const { part, u } of this.line.stairs) {
      const p = this.w.parts[part],
        mid = (p.u1 - p.u0) / 2,
        long = ceil(p.high / RISE) * GO,
        low = lerp(p.g0, p.g1, u / (p.u1 - p.u0)) - min(...[0.2, 0.9, 1.6].map(by => this.site.y(...this.line.at(p.side, p.u0 + u - by, -HALF - 0.7)))); // prettier-ignore
      if (!p.breach) out.set(part, { x0: mid - u, x1: mid - u - long, u0: u, u1: u + long + 1, low });
    }
    return out;
  }
  // Which cell a place along a wall belongs to: k, how far round, 0 to 1.
  cellOf(w, k) {
    return this.all.indexOf(w) * CELLS + min(CELLS - 1, floor(k * CELLS));
  }
  // Everything whose middle lies in one cell, some at a time. True while there is more to do.
  tend() {
    if (!this.w) this.look(true);
    const i = this.cells.findIndex(c => c.dirty);
    if (i < 0) return false;
    this.#raise(this.cells[i], i);
    return this.cells.some(c => c.dirty);
  }
  #raise(cell, i) {
    const { city, war } = this,
      w = this.all[floor(i / CELLS)],
      old = w.line.left !== null,
      N = w.parts.length,
      { at: CITY, stage, homes, kind } = city,
      flag = { mat: 10 + kind.def.dye, glyph: kind.def.sign + 1 },
      big = new Mason(0.5),
      fine = new Mason(0.3),
      leaves = [];
    for (const e of cell.meshes) {
      stage.take(e);
      e.object.geometry.dispose();
    }
    cell.meshes = [];
    cell.things = [];
    cell.dirty = false;
    STUFF = stuffOf(w);
    // draws something at x, y, z whose outside looks in the direction `turn`
    const thing = (x, y0, z, turn, draw, green) => {
      const yaw = PI / 2 - turn,
        c = cos(yaw),
        s = sin(yaw),
        b = new Mason(0.31 + 0.001 * cell.things.length),
        f = new Mason(0.37);
      draw(b, f);
      for (const [m, g] of [
        [b, big],
        [f, fine],
      ]) {
        for (let i = 0; i < m.p.length; i += 3) {
          const [u, y, v, n, e, q] = [m.p[i], m.p[i + 1], m.p[i + 2], m.n[i], m.n[i + 1], m.n[i + 2]];
          g.p.push(x + u * c + v * s, y0 + y, z - u * s + v * c);
          g.n.push(n * c + q * s, e, -n * s + q * c);
        }
        for (const v of m.f) g.f.push(v);
        for (const v of m.m) g.m.push(v);
      }
      const solids = [...b.solids, ...f.solids];
      if (solids.length) {
        const R = max(
          ...solids.flatMap(o => [o.lo[0], o.hi[0]].flatMap(u => [o.lo[2], o.hi[2]].map(v => hypot(u, v)))),
        );
        cell.things.push({
          d: { x: CITY.x + x, z: CITY.z + z, y: CITY.y + y0, yaw },
          solids,
          rooms: [],
          R,
          reach: R,
        });
      }
      if (green > 0.05) {
        const l = overgrow(b.solids, { seed: 0.2 + 0.013 * cell.things.length, strands: round(16 * green), ivy: round(34 * green), tufts: round(26 * green), long: 6 }); // prettier-ignore
        if (l) leaves.push([l, x, y0, z, yaw]);
      }
    };
    for (const p of w.parts) {
      if (this.cellOf(w, p.i / N) !== i || p.fate === 'gone') continue;
      const s = w.line.sides[p.side],
        a = (p.u1 - p.u0) / 2,
        turn = atan2(s.nz, s.nx),
        stair = old ? null : this.stairs.get(p.i),
        // on its slope, and its ends cut aslant so that it closes with the next at a corner, or reaches into the gatehouse
        lie = ([x, y, z]) => {
          const e = min(1, abs(x) / a) ** 2,
            [t, g] = x > 0 ? [p.t0, p.gate0] : [p.t1, p.gate1];
          return [
            x + (x > 0 ? e : -e) * (z * t + (g === null ? 0 : 0.7)),
            y - ((x / a) * (p.g1 - p.g0)) / 2,
            z,
          ];
        };
      thing(p.x, (p.g0 + p.g1) / 2, p.z, turn, (b, f) => f.bend(lie, () => b.bend(lie, () => piece(b, f, w, p, { war: war && !old, stair }))), p.ivy); // prettier-ignore
      if (!old) this.#yard(thing, p, s, turn, stair);
    }
    w.towers.forEach((t, k) => {
      if (this.cellOf(w, t.i / N) !== i || t.left === 'gone') return;
      const s = w.line.sides[t.side],
        o = t.corner ? w.line.sides[(t.side + w.line.sides.length - 1) % w.line.sides.length] : s;
      thing(t.x, t.y, t.z, atan2(s.nz + o.nz, s.nx + o.nx), (b, f) => tower(b, f, w, t, k, flag), w.line.dry ? 0 : t.worn - 0.5); // prettier-ignore
    });
    for (const g of w.line.gates) {
      const by = [w.parts.find(p => p.gate0 === g.i), w.parts.find(p => p.gate1 === g.i)]; // x runs against the way the wall is counted
      if (this.cellOf(w, by[0].i / N) !== i || !w.line.alone(g.x, g.z)) continue;
      thing(g.x, g.y, g.z, g.out, (b, f) =>
        gate(b, f, w, g, {
          flag,
          ringed: w.line.dry,
          highs: by.map(p => p.high),
          old,
          face: w.gates.find(q => q.i === g.i).front,
        }),
      );
    }
    for (const [m, casts] of [
      [big, true],
      [fine, false],
    ]) {
      if (!m.p.length) continue;
      const o = new THREE.Mesh(given(m.geometry()), homes.mat);
      o.renderOrder = 1;
      cell.meshes.push(stage.put(o, CITY, casts));
      if (m === fine) cell.fine = o;
    }
    cell.leaves = leaves.map(([g, x, y, z, yaw]) => {
      const o = new THREE.Mesh(g, homes.leaf);
      o.rotation.y = yaw;
      cell.meshes.push(stage.put(o, { x: CITY.x + x, y: CITY.y + y, z: CITY.z + z }, false));
      return [o, CITY.x + x, CITY.z + z, 24];
    });
    // what is small is only drawn for whoever is near
    this.fine = this.cells.flatMap(c => {
      const l = [...(c.leaves ?? [])];
      if (c.fine) {
        const g = c.fine.geometry.boundingSphere;
        l.push([c.fine, CITY.x + g.center.x, CITY.z + g.center.z, g.radius]);
      }
      return l;
    });
    this.grid.clear();
    for (const c of this.cells)
      for (const t of c.things) {
        const r = t.R + 2;
        for (let i = floor((t.d.x - r) / C); i <= floor((t.d.x + r) / C); i++)
          for (let j = floor((t.d.z - r) / C); j <= floor((t.d.z + r) / C); j++) {
            const k = i * 4096 + j;
            if (!this.grid.has(k)) this.grid.set(k, []);
            this.grid.get(k).push(t);
          }
      }
  }
  // Sheds with their backs to the wall, and what is kept in the open ground where it stands further out than the houses.
  #yard(thing, p, s, turn, stair) {
    const { w } = this,
      { plan } = this.site,
      h = q => hash(w.seed + p.i * 53, q, 2271),
      L = p.u1 - p.u0,
      dyes = this.city.kind.dyes,
      // how far inwards the ground is nobody's: the plan built as far as its own edge, and the wall was moved out from that at the gates
      free = u => {
        let v = 0;
        for (; v < 14; v += 1) {
          const [x, z] = w.line.at(p.side, p.u0 + u, -HALF - v);
          if (plan.inside(x, z) || plan.ways.some(o => o.kind !== 'alley' && beside(o.pts, x, z)[0] < 5))
            break;
        }
        return v - 0.5;
      };
    for (let u = 3 + 2 * h(1), k = 0; u < L - 5; k++) {
      const long = 3.4 + 3.2 * h(10 + k),
        m = u + long / 2,
        [x, z] = w.line.at(p.side, p.u0 + m),
        y = lerp(p.g0, p.g1, m / L),
        busy =
          (stair && u < stair.u1 + 1 && u + long > stair.u0 - 2.4) ||
          (gateAt(w, p, -1) && u < 9) ||
          (gateAt(w, p, 1) && u + long > L - 9) ||
          p.holes.some(o => abs(m - o.u) < o.half + long / 2 + 1) ||
          (p.breach && abs(m - p.breach.at) < p.breach.w),
        room = busy ? 0 : min(free(u), free(m), free(u + long));
      u += long + 0.5 + 5 * h(30 + k) ** 2;
      if (room < 2.3) continue;
      const deep = min(room - 0.2, 2.6 + 2 * h(50 + k));
      if (h(70 + k) < 0.62)
        thing(x, y, z, turn, (b, f) =>
          shed(b, f, { long, deep, seed: h(90 + k), dye: dyes[floor(h(110 + k) * dyes.length)] }),
        );
      // further in, where nobody has built: wood, stone for the next repair, hay, a few beds of cabbage behind hurdles
      if (room < 9 || (stair && m > stair.u0 - 6 && m < stair.u1 + 4)) continue;
      const back = HALF + 3.6 + (room - 6) * (0.3 + 0.5 * h(130 + k)),
        what = p.mends.some(e => e.style === 'new') || h(150 + k) < 0.12 ? 'stones' : ['beds', 'hay', 'timber', 'beds', 'pen'][floor(h(170 + k) * 5)], // prettier-ignore
        at = w.line.at(p.side, p.u0 + m, -back);
      if (back + 2.4 > room + HALF) continue;
      thing(at[0], this.site.y(...at), at[1], turn, b => {
        const q = e => hash(w.seed + p.i * 53 + k, e, 2272);
        if (what !== 'pen') heap(b, what, q);
        if (what === 'beds' || what === 'pen')
          fence(b, [[-2.9, -2.4], [2.9, -2.4], [2.9, 2.4], [-2.9, 2.4], [-2.9, -1]], () => 0, { seed: q(1), kind: 'hurdle', high: 1, years: 0.5, means: 0.3 }); // prettier-ignore
      });
    }
  }
  around(x, z, r) {
    return (this.grid.get(floor(x / C) * 4096 + floor(z / C)) ?? []).filter(
      t => hypot(t.d.x - x, t.d.z - z) < r + t.R,
    );
  }
  // The front edge of the roofs of the gatehouses, each like one of `ways`, where somebody can stand and look down on whoever is before the gate.
  #roofs() {
    const out = [];
    for (const g of this.line.gates)
      for (const s of [-1, 1]) {
        const at = (u, v) => [g.x + g.nx * v + g.nz * u, g.z + g.nz * v - g.nx * u],
          w = [-4.4, 0, 4.4].map(u => at(s * 11.2 + u, 4.15));
        // the way they are counted: out is to the same side as on the wall
        if ((w[2][1] - w[0][1]) * g.nx - (w[2][0] - w[0][0]) * g.nz < 0) w.reverse();
        out.push(Object.assign(w, { roof: g.y + roofOf(this.w, g, s) + DECK, g, s }));
      }
    return out;
  }
  // Where somebody stands in a gap between two teeth of the battlements, for each of `ways` and `roofs`: w.gaps = [{ u, at: [x, z] }], u: how many points
  // along it. The teeth are spread as in teeth().
  #gaps() {
    const spread = (a, b) => {
      const n = max(1, round((b - a) / TOOTH));
      return Array.from({ length: n - 1 }, (_, i) => a + ((b - a) * (i + 1)) / n);
    };
    for (const w of this.roofs) {
      const { g, s } = w;
      w.gaps = spread(-6.1, 6.1)
        .filter(u => abs(u) < 4.5)
        .map(u => [g.x + g.nx * 6.45 + g.nz * (s * 11.2 + u), g.z + g.nz * 6.45 - g.nx * (s * 11.2 + u)])
        .map(at => ({ at, u: along(w, at) }));
    }
    for (const w of this.ways) w.gaps = [];
    for (const p of this.w.parts) {
      const L = p.u1 - p.u0,
        out = HALF - 0.42 - 0.52 - 0.3, // the front of the wall up there, the thickness of the teeth, and a chest
        l = p.breach ? [[0, p.breach.at - p.breach.w / 2 - 0.4], [p.breach.at + p.breach.w / 2 + 0.4, L]] : [[0, L]]; // prettier-ignore
      for (const [a, b] of l)
        if (b - a > 1.2)
          for (const u of spread(a, b)) {
            if (u < 4.2 || u > L - 4.2) continue; // there is a tower
            const at = this.line.at(p.side, p.u0 + u, out),
              w = this.ways.find(w => (w.k = along(w, at)) !== null);
            if (w) w.gaps.push({ at, u: w.k });
          }
    }
  }
  // What of today's wall nobody sees through, for base/skyline.js: up to three pieces of one side together, each such stretch overlapping the next, or what
  // `wall` takes off at the ends would leave gaps. Not where there is a gate, a hole or a breach.
  get solid() {
    if (this.shuts?.of === this.w) return this.shuts;
    const l = [],
      { line, w, city } = this,
      whole = p => p && !p.breach && !p.fate && !p.holes.length;
    w?.parts.forEach((p, i) => {
      if (!whole(p)) return;
      const run = [p];
      while (run.length < 3 && whole(w.parts[i + run.length]) && w.parts[i + run.length].side === p.side) run.push(w.parts[i + run.length]); // prettier-ignore
      const { at } = city,
        [u0, u1] = [p.u0, run.at(-1).u1],
        out = [[u0, -HALF], [u1, -HALF], [u1, HALF], [u0, HALF]].map(([u, v]) => line.at(p.side, u, v)), // prettier-ignore
        e = wall(
          out.map(([x, z]) => [at.x + x, at.z + z]),
          at.y + min(...run.flatMap(q => [q.g0, q.g1])) + min(...run.map(q => q.high)),
          SHY,
        );
      if (e) l.push(e);
    });
    l.of = this.w;
    return (this.shuts = l);
  }
  // The height of the walk on top above the level of the city, or null beside it. x, z from the middle.
  walk(x, z) {
    for (const { roof, g, s } of this.roofs ?? []) {
      const dx = x - g.x,
        dz = z - g.z,
        v = dx * g.nx + dz * g.nz;
      if (v > -5.2 && v < 6.75 && abs(dx * g.nz - dz * g.nx - s * 11.2) < 5.5) return roof;
    }
    return this.w ? walk(this.w, x, z) : null;
  }
  // Whether that place is in the city: behind the outer face of its wall.
  within(x, z, more = 0) {
    const d = hypot(x, z);
    if (d > this.line.most + max(0, more)) return false;
    if (more >= -1 && d < this.line.least) return true;
    return this.line.off(x, z) < 1 + more;
  }
}
