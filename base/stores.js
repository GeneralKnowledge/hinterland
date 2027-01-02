// What things are kept in: barrels as a cooper makes them for what goes into them, and whatever is woven, slatted or thrown to hold the rest. Each on y 0
// in its own frame, its front to -z, drawn with a Mason. k: 0 to 1, which one it is; no two are quite alike. plain: with fewer sides and less in it, where
// there are hundreds of them.
//   cask(b, k, { holds, lying, full, open, solid, high })   holds: one of HOLDS; lying: on its side with a tap, its middle on y 0
//   stillage(b, n, k, { holds, high })                a stand of them lying side by side, taps to the front
//   woven(b, k, { form, holds, full, size })          form: one of WOVEN; holds: one of HEAPS, or nothing
//   jar(b, k, { holds })                              oil and wine where there is no wood for barrels
//   stock(b, k, { W, D, of, sand })                   such things put down in a space W by D, as somebody does who has to get at them again
//   wagon(b, k, { full, tilt })                       with four wheels, its pole to -z
import { hash } from './random.js';
import { DAUB, WOOD, BURNT, STRAW, IRON } from './stuff.js';
import { put, stick, rag, wheel, sack } from './goods.js';

const { PI, cos, sin, floor, min, max, round } = Math,
  no = { solid: false },
  w = { mat: WOOD, ...no },
  I = { mat: IRON, ...no },
  T = { mat: STRAW, ...no },
  q = (k, i) => hash(floor(k * 7919) + i * 3, i, 2207);
// Dyes: see DYE in homely.js.
const MADDER = 3,
  BONE = 5,
  PLUM = 6,
  WATER = 1,
  SOOT = 8,
  CLAY = 9,
  RUST = 11,
  WINE = 13;

// The inside of something round and open: from one ring of points down to another, seen from within.
const lining = (b, A, B, m, thick = 0.93) => {
  const n = A.length,
    out = ([x, y, z]) => [x / thick, y, z / thick];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    b.hex([B[i], B[j], out(B[j]), out(B[i]), A[i], A[j], out(A[j]), out(A[i])], m);
  }
};
// ------------------------------------------------------------------ barrels
// r: how wide at the belly, h: how high; hoops: of iron, or split hazel (withy) for what is dry or cheap; wood: how dark it has gone.
const HOLDS = {
  water: { r: 0.33, h: 0.92, open: true, wood: 0.12 }, // under the eaves, never quite empty
  beer: { r: 0.3, h: 0.84, wood: 0.45 },
  wine: { r: 0.36, h: 1.08, wood: 0.75, withy: true, stain: WINE },
  spirit: { r: 0.205, h: 0.56, wood: 0.2, mat: BURNT, wax: true }, // small, because it is dear, and burnt out inside
  oil: { r: 0.235, h: 0.64, wood: 0.05, stain: SOOT, pan: true },
  fish: { r: 0.28, h: 0.7, open: true, wood: 0.55, withy: true, white: true }, // in salt
  apples: { r: 0.29, h: 0.74, open: true, wood: 0.65, withy: true },
  meal: { r: 0.27, h: 0.78, wood: 0.85, withy: true, lid: true },
};
export const LIQUIDS = Object.keys(HOLDS);
const bung = (b, p, n, o) => stick(b, p, p.map((v, i) => v + n[i] * 0.045), 0.03, o); // prettier-ignore
export function cask(
  b,
  k = 0.35,
  { holds = 'beer', lying = false, full = 0.7, solid = true, open, high, plain = false } = {},
) {
  const o = HOLDS[holds] ?? HOLDS.beer,
    f = 0.94 + 0.12 * q(k, 1),
    R = o.r * f,
    H = high ?? o.h * (0.95 + 0.1 * q(k, 2)),
    end = 0.8 + 0.05 * q(k, 3), // how much narrower at the ends
    top = !lying && (open ?? o.open ?? false),
    // t: how far along it from 0 to 1; a: round it, 0 is up when it lies and -z when it stands
    at = lying
      ? (t, a = 0, r = 0) => [sin(a) * r, cos(a) * r, (t - 0.5) * H]
      : (t, a = 0, r = 0) => [sin(a) * r, t * H, -cos(a) * r],
    wide = t => R * (end + (1 - end) * (1 - (2 * t - 1) ** 2)),
    m = { ...w, seed: q(k, 4), course: 0.25 * o.wood * q(k, 5) },
    S = [0, 0.27, 0.73, 1],
    n = plain ? 8 : 11;
  for (let i = 0; i < 3; i++)
    b.round(at(S[i]), at(S[i + 1]), wide(S[i]), wide(S[i + 1]), { ...m, caps: (i === 0 && lying ? 1 : 0) + (i === 2 && !top ? 2 : 0) }, n); // prettier-ignore
  // hoops: iron is thin and flat, hazel is wound on in threes
  for (const [j, t] of [0.07, 0.24, 0.76, 0.93].entries()) {
    const soft = o.withy && (j % 3 === 0 || q(k, 6) < 0.4);
    if (!soft && holds === 'spirit' && j % 3) continue;
    const l = soft ? 0.085 : 0.045 / H,
      t0 = min(1 - l, max(0, t - l / 2 + 0.012 * (q(k, 10 + j) - 0.5)));
    b.round(at(t0), at(t0 + l), wide(t0) + 0.014, wide(t0 + l) + 0.014, soft ? { ...T, caps: 0, seed: 0.25 + 0.3 * q(k, 14 + j) } : { ...I, caps: 0, seed: q(k, 14 + j) }, n); // prettier-ignore
  }
  if (top) {
    // one looks down into it
    const y = holds === 'water' ? 0.62 + 0.3 * full : 0.86;
    const rim = t => Array.from({ length: n }, (_, i) => at(t, (i / n) * 2 * PI, wide(t) - 0.03));
    lining(b, rim(1), rim(y - 0.02), { ...w, seed: q(k, 19) }, 0.95);
    b.round(at(y - 0.05), at(y), wide(y) - 0.03, wide(y) - 0.03, holds === 'water' ? rag(WATER, { seed: 0.5, caps: 2 }) : { mat: BURNT, ...no, caps: 2 }, n); // prettier-ignore
    const Q = put(b, 0, y * H, 0);
    if (holds === 'water') {
      if (q(k, 20) < 0.45)
        b.block(-R * 0.35, H + 0.005, 0, R * 1.1, 0.025, R * 1.85, { ...w, seed: q(k, 21), yaw: 0.3 * (q(k, 22) - 0.5) }); // prettier-ignore
      else if (q(k, 20) < 0.75) {
        // a ladle over the rim
        const a = 1 + 4 * q(k, 23),
          p = at(1, a, wide(1));
        stick(b, [p[0] * 0.55, H * y - 0.02, p[2] * 0.55], [p[0] * 1.15, H + 0.17, p[2] * 1.15], 0.011);
      }
    } else if (full > 0.1) heaped(Q, k, holds, wide(y) * 0.8, undefined, plain ? 9 : 30);
  } else if (o.lid) {
    b.round(at(1), at(1.035), R * 0.92, R * 0.92, { ...w, caps: 2, seed: q(k, 24) }, n);
    b.block(0, H * 1.035, 0, R * 1.2, 0.035, 0.07, { ...w, yaw: q(k, 25) * 3 });
  }
  if (!top && !o.lid) {
    // where it was filled, and what has run down from there
    const a = lying ? 0.12 * (q(k, 26) - 0.5) : 0.5 * (q(k, 26) - 0.5),
      p = at(0.5, a, R - 0.01),
      n = lying ? [sin(a), cos(a), 0] : [sin(a), 0, -cos(a)];
    bung(b, p, n, o.wax ? rag(MADDER) : { ...w, course: 0.8 });
    if (o.stain !== undefined) {
      const wet = rag(o.stain, { seed: q(k, 27) }),
        L = (0.35 + 0.5 * q(k, 28)) * (lying ? R * 1.6 : H * 0.45);
      if (lying)
        for (const e of [-1, 1]) if (q(k, 29 + e) < 0.7) b.block(e * R * 0.42, R * 0.93, 0.02 * e, R * 0.8, 0.012, 0.05, { ...wet, roll: -e * 0.45 }); // prettier-ignore
      if (!lying) b.block(p[0], p[1] - L, p[2] - 0.006, 0.055, L, 0.012, { ...wet, tx: 0.7 });
    }
    // what is in it: strokes of chalk for each time it was filled
    const c = lying ? put(b, -0.4 * R, 0, -H / 2 - 0.004) : put(b, -0.35 * R, H * 0.5, -R * 0.96);
    if (q(k, 30) < 0.55) for (let i = 0; i < 2 + 4 * q(k, 31); i++) c.block(i * 0.034, -0.03, 0, 0.009, 0.085, 0.006, { ...rag(BONE), roll: 0.15 * (q(k, 32 + i) - 0.5) }); // prettier-ignore
  }
  if (lying) {
    stick(b, [0, -R * 0.52, -H / 2], [0, -R * 0.55, -H / 2 - 0.11], 0.017); // the tap
    stick(b, [0, -R * 0.42, -H / 2 - 0.08], [0, -R * 0.75, -H / 2 - 0.08], 0.012);
  }
  if (solid) {
    const r = R * 0.9,
      [y0, y1, z] = lying ? [-R, R, H / 2] : [0, H, r];
    b.solidOnly([y0, y1].flatMap(y => [[-r, y, -z], [r, y, -z], [r, y, z], [-r, y, z]]), WOOD); // prettier-ignore
  }
  return { R, H };
}
export function stillage(b, n = 3, k = 0.3, { holds = 'beer', high = 2, full = 1 } = {}) {
  const o = HOLDS[holds],
    step = o.r * 2.3,
    up = o.r * 1.66, // in the hollow between two of the row below
    base = 0.13 + o.r;
  for (let j = 0; j < high; j++)
    for (let i = 0; i < n - j; i++)
      cask(put(b, (i - (n - 1 - j) / 2) * step, base + j * up, 0), q(k, 40 + i + j * 7), { holds, lying: true, solid: false }); // prettier-ignore
  for (const z of [-0.3, 0.3]) b.block(0, 0, z * o.h, n * step, 0.17, 0.09, { ...w, seed: q(k, 60 + z * 4) });
  for (let i = 0; i <= n; i++) for (const z of [-0.3, 0.3]) b.block((i - n / 2) * step, 0.12, z * o.h, 0.09, 0.12, 0.08, { ...w, tx: 0.3 }); // prettier-ignore
  // one never shuts altogether
  const drip = put(b, (floor(q(k, 61) * n) - (n - 1) / 2) * step, 0, -o.h * 0.5 - 0.12);
  if (o.pan) drip.round([0, 0, 0], [0, 0.07, 0], 0.13, 0.17, { mat: DAUB, ...no, caps: 2 });
  else if (full) drip.round([0, 0, 0], [0, 0.2, 0], 0.1, 0.13, { ...w, caps: 2 });
  const X = (n * step) / 2,
    Z = o.h * 0.5,
    Y = base + o.r + (high > 1 && n > 1 ? up : 0);
  b.solidOnly([0, Y].flatMap(y => [[-X, y, -Z], [X, y, -Z], [X, y, Z], [-X, y, Z]]), WOOD); // prettier-ignore
}
export function jar(b, k = 0.5, { holds = 'oil', solid = false } = {}) {
  const H = 0.62 + 0.4 * q(k, 70),
    R = H * (0.3 + 0.07 * q(k, 71)),
    m = { mat: DAUB, ...no, course: 1 + floor(3 * q(k, 72)), seed: q(k, 73) }, // red, glazed or grey (awning.js, pot)
    P = [[0, 0.45], [0.3, 0.92], [0.58, 1], [0.82, 0.62], [0.9, 0.42], [1, 0.52]]; // prettier-ignore
  b.loft([...P, [0.99, 0.44], [0.93, 0.34]].map(([t, r]) => Array.from({ length: 12 }, (_, i) => [cos((i / 6) * PI) * r * R, t * H, sin((i / 6) * PI) * r * R])), { ...m, thrown: true }); // prettier-ignore
  b.round([0, 0.955 * H, 0], [0, 0.965 * H, 0], 0.47 * R, 0.47 * R, { ...(q(k, 74) < 0.5 ? w : rag(SOOT)), caps: 2 }, 8); // prettier-ignore
  for (const e of [-1, 1]) {
    b.round([e * R * 0.5, 0.9 * H, 0], [e * R * 0.98, 0.82 * H, 0], 0.016, 0.016, { ...m, caps: 0 }, 5);
    b.round([e * R * 0.98, 0.82 * H, 0], [e * R * 0.93, 0.66 * H, 0], 0.016, 0.016, { ...m, caps: 0 }, 5);
  }
  if (holds) b.block(0.1 * R, 0.62 * H, -R * 0.97, 0.05, 0.27 * H, 0.012, { ...rag(holds === 'wine' ? WINE : SOOT), pitch: -0.2 }); // prettier-ignore
  if (solid) b.solidOnly([0, H].flatMap(y => [[-R, y, -R], [R, y, -R], [R, y, R], [-R, y, R]])); // prettier-ignore
}

// ------------------------------------------------------------------ what lies in them: [how large, dye or stuff, how long]
const HEAPS = {
  apples: [0.042, [3, 2, 0]],
  pears: [0.04, [2, 0, 10], 1.5],
  plums: [0.034, [PLUM, PLUM, 4], 1.2],
  cherries: [0.028, [MADDER]],
  figs: [0.03, [PLUM, 2], 1.2],
  dates: [0.022, [RUST, 13], 2],
  lemons: [0.037, [0], 1.3],
  onions: [0.042, [RUST, 0]],
  turnips: [0.055, [BONE, PLUM]],
  nuts: [0.027, [RUST, CLAY]],
  eggs: [0.033, [BONE, 14], 1.3],
  loaves: [0.085, [CLAY, RUST], 1.5],
  wool: [0.075, [14, BONE]],
  greens: [0.085, [10, 2]],
  carrots: [0.03, [11, 0, 11], 2.6],
  pumpkins: [0.105, [0, 11]],
  beans: [0.026, [2, 10], 2],
  flax: [0.05, [14, 14], 3.6],
  fish: [0.035, [12, 1], 4.5],
};
export const FRUIT = {
  spring: ['nuts', 'onions'],
  summer: ['cherries', 'plums', 'pears'],
  autumn: ['apples', 'pears', 'plums', 'nuts'],
  winter: ['apples', 'nuts', 'onions'],
  sand: ['figs', 'dates', 'lemons', 'onions'],
};
// A heap of it in something r wide (and r2 deep), its rim on y 0.
function heaped(b, k, what, r, r2 = r, most = 30) {
  const [s, dyes, long = 1] = HEAPS[what] ?? HEAPS.apples,
    n = max(5, min(most, round((0.7 * r * r2) / (s * s * long ** 0.7)))),
    foot = f => Array.from({ length: 9 }, (_, i) => [cos((i / 9) * 6.2832) * r * f, (1 - f) * min(r, r2) * 0.42 - 0.02, sin((i / 9) * 6.2832) * r2 * f]); // prettier-ignore
  b.loft([foot(1.06), foot(0.7), foot(0.35), foot(0.001)], { ...rag(dyes.at(-1)), seed: q(k, 80) });
  for (let i = 0; i < n; i++) {
    const t = ((i + 0.5) / n) ** 0.5, // evenly over the whole, and higher in the middle
      a = i * 2.4 + k * 9,
      y = (1 - t * t) * min(r, r2) * 0.42 + 0.3 * s * q(k, 90 + i),
      c = cos(a * 1.7) * s * long,
      d = sin(a * 1.7) * s * long,
      p = [cos(a) * t * r, y, sin(a) * t * r2],
      m = { ...rag(dyes[floor(q(k, 120 + i) * dyes.length)]), seed: q(k, 150 + i), caps: 0 };
    if (most < 12 && long < 2)
      b.round(
        [p[0], y - s * 0.7, p[2]],
        [p[0] + c * 0.2, y + s * 0.9, p[2] + d * 0.2],
        s * 1.05,
        s * 0.5,
        { ...m, caps: 2 },
        6,
      );
    else if (long > 1) {
      b.round([p[0] - c, y, p[2] - d], p, s * 0.3, s, m, 6);
      b.round(p, [p[0] + c, y + s * 0.2, p[2] + d], s, s * 0.25, m, 6);
    } else {
      b.round([p[0], y - s * 0.6, p[2]], [p[0], y + s * 0.2, p[2]], s * 0.75, s, m, 6);
      b.round([p[0], y + s * 0.2, p[2]], [p[0], y + s * 0.85, p[2]], s, s * 0.35, { ...m, caps: 2 }, 6);
    }
  }
}

// ------------------------------------------------------------------ what is woven or slatted
// r, d: half as wide and as deep at the rim, h: how high, foot: how much narrower below; lug: handles; hoop: one over the top; lid; straps
export const WOVEN = {
  bushel: { r: 0.27, h: 0.32, foot: 0.72, lug: true },
  flat: { r: 0.33, h: 0.12, foot: 0.8, lug: true },
  market: { r: 0.21, h: 0.2, foot: 0.8, hoop: 0.42 },
  punnet: { r: 0.12, h: 0.09, foot: 0.8 },
  back: { r: 0.24, h: 0.56, foot: 0.58, straps: true }, // carried up from the vineyard or down from the wood
  hamper: { r: 0.36, d: 0.24, h: 0.36, foot: 0.94, lid: true, lug: true },
  creel: { r: 0.2, d: 0.14, h: 0.24, foot: 0.85, lid: true, straps: true },
  trug: { r: 0.27, d: 0.17, h: 0.13, foot: 0.75, slats: true, hoop: 0.3 },
  crate: { r: 0.29, d: 0.2, h: 0.22, slats: true },
};
const STUFF = [T, { ...w, course: 0.35 }, rag(10), rag(14)];
export function woven(b, k = 0.5, { form = 'bushel', holds = null, full = 1, size = 1, plain = false } = {}) {
  const o = WOVEN[form],
    s = size * (0.92 + 0.16 * q(k, 200)),
    R = o.r * s,
    D = (o.d ?? o.r) * s,
    H = o.h * s,
    foot = o.foot ?? 1,
    lid = o.lid && !(holds && q(k, 201) < 0.6);
  if (o.slats) slatted(b, k, R, D, H, foot);
  else {
    // rows of withies going out over one stake and in behind the next, some of them of another year's cutting
    const n = plain ? 8 : 12,
      rows = plain ? max(2, round(H / 0.09)) : max(3, round(H / 0.045)),
      square = o.d ? 0.5 : 1, // hampers have corners, more or less
      ring = (y, out) =>
        Array.from({ length: n }, (_, i) => {
          const a = ((i + 0.5) / n) * 2 * PI,
            [c, e] = [cos(a), sin(a)],
            t = (foot + (1 - foot) * (y / H) ** 0.8) * out;
          return [
            Math.sign(c) * Math.abs(c) ** square * R * t,
            y,
            Math.sign(e) * Math.abs(e) ** square * D * t,
          ];
        }),
      band = q(k, 202) < 0.5 ? 1 + floor(q(k, 203) * (rows - 1)) : -1,
      tone = 0.2 + 0.6 * q(k, 204),
      // rushes or straw, willow with its bark on, or peeled and gone brown
      T = [STUFF[0], STUFF[0], STUFF[1], STUFF[2], STUFF[3]][floor(5 * q(k, 199))];
    b.loft([ring(0, 0.02), ring(0.004, 0.98)], { ...T, seed: tone });
    for (let j = 0; j < rows; j++) {
      const y0 = (j * H) / rows,
        y1 = ((j + 1) * H) / rows;
      b.loft([ring(y0, 0.96), ring((y0 + y1) / 2, 1.05), ring(y1, 0.96)], { ...(j === band ? w : T), seed: j === band ? 0.2 : tone + 0.12 * (q(k, 205 + j) - 0.5) }); // prettier-ignore
    }
    const rim = ring(H, 1);
    for (let i = 0; i < n; i++)
      stick(b, rim[i], rim[(i + 1) % n], 0.014, { ...T, seed: tone * 0.7, thin: 1 });
    // its inside, as far down as one can see
    if (!lid) {
      const y = holds ? H * max(0.05, 0.35 + 0.5 * full - 0.1) : 0.012;
      lining(b, ring(H, 0.93), ring(y, 0.93), { ...T, seed: 0.1 });
      if (!holds) b.round([0, 0, 0], [0, 0.014, 0], min(R, D) * foot * 0.95, min(R, D) * foot * 0.95, { ...T, caps: 2, seed: 0.1 }, n); // prettier-ignore
    }
  }
  const ends = [-1, 1];
  if (o.lug) for (const e of ends) { stick(b, [e * R, H, -0.07], [e * R * 1.1, H + 0.07, 0], 0.011, T); stick(b, [e * R, H, 0.07], [e * R * 1.1, H + 0.07, 0], 0.011, T); } // prettier-ignore
  if (o.hoop) {
    const P = i => [-cos((i / 6) * PI) * R * 0.96, H * 0.8 + sin((i / 6) * PI) * o.hoop * s * 0.72, 0];
    for (let i = 0; i < 6; i++) stick(b, P(i), P(i + 1), 0.012, { ...(o.slats ? w : T), thin: 1 });
  }
  if (o.straps) for (const e of ends) stick(b, [e * R * 0.45, H * 0.92, D * 0.95], [e * R * 0.5, H * 0.12, D * 0.85], 0.017, rag(RUST)); // prettier-ignore
  const lidded = p => {
    p.block(0, 0, 0, R * 2.06, 0.03, D * 2.08, { ...T, tx: 0.96, tz: 0.94, seed: 0.35 });
    p.block(0, 0.03, 0, R * 1.5, 0.018, D * 1.4, { ...T, tx: 0.8, tz: 0.8, seed: 0.55 });
  };
  if (lid) lidded(put(b, 0, H, 0));
  else if (o.lid) b.block(0, H * 0.9, D * 1.06, R * 2, 0.03, D * 1.7, { ...T, pitch: -1.35, seed: 0.35 }); // thrown back
  if (holds && !lid && full > 0.08)
    heaped(put(b, 0, H * (0.35 + 0.5 * full), 0), k, holds, R * 0.84, D * 0.84, plain ? 9 : 30);
}
function slatted(b, k, R, D, H, foot) {
  const n = max(2, round(H / 0.075)),
    at = (e, y) => e * (foot + (1 - foot) * (y / H));
  for (let i = 0; i < 4; i++) b.block(0, 0, D * foot * ((i - 1.5) / 2), 2 * R * foot, 0.014, (D * foot) / 2.3, { ...w, seed: q(k, 230 + i) }); // prettier-ignore
  for (let j = 0; j < n; j++) {
    const y = (j * H) / n + 0.008,
      m = i => ({
        ...w,
        seed: q(k, 240 + j * 4 + i),
        course: 0.4 * q(k, 239),
        roll: 0.02 * (q(k, 260 + j + i) - 0.5),
      });
    for (const e of [-1, 1]) {
      b.block(0, y, at(e, y) * D, 2 * at(1, y) * R, H / n - 0.018, 0.012, m(1 + e));
      b.block(at(e, y) * R, y, 0, 0.012, H / n - 0.018, 2 * at(1, y) * D, m(2 + e));
    }
  }
  if (foot === 1) for (const x of [-1, 1]) for (const z of [-1, 1]) b.block(x * (R - 0.02), 0, z * (D - 0.02), 0.03, H + 0.035, 0.03, w); // prettier-ignore
}

// ------------------------------------------------------------------ a space with such things in it
// Each of what is wanted: how wide, how deep, and how it is drawn. The back row first, what is low before it.
const THINGS = {
  water: [0.72, 0.72, (b, k, f, o) => cask(b, k, { holds: 'water', ...o })],
  beer: [0.68, 0.66, (b, k, f, o) => cask(b, k, { holds: 'beer', ...o })],
  wine: [0.8, 0.78, (b, k, f, o) => cask(b, k, { holds: 'wine', ...o })],
  spirit: [0.48, 0.48, (b, k, f, o) => cask(b, k, { holds: 'spirit', ...o })],
  oil: [0.54, 0.54, (b, k, f, o) => cask(b, k, { holds: 'oil', ...o })],
  saltfish: [0.62, 0.62, (b, k, f, o) => cask(b, k, { holds: 'fish', ...o })],
  meal: [0.62, 0.6, (b, k, f, o) => cask(b, k, { holds: 'meal', ...o })],
  jar: [0.72, 0.72, (b, k) => jar(b, k, { solid: true })],
  sack: [0.5, 0.48, (b, k) => sack(b, [14, 12, 9][floor(q(k, 1) * 3)])],
  hamper: [0.8, 0.56, (b, k, f, o) => woven(b, k, { form: 'hamper', holds: f, ...o })],
  back: [0.56, 0.54, (b, k, f, o) => woven(b, k, { form: 'back', holds: f, ...o })],
  bushel: [
    0.64,
    0.6,
    (b, k, f, o) => woven(b, k, { form: 'bushel', holds: f, full: 0.4 + 0.6 * q(k, 2), ...o }),
  ],
  flat: [0.76, 0.7, (b, k, f, o) => woven(b, k, { form: 'flat', holds: f, ...o })],
  crate: [0.64, 0.48, (b, k, f, o) => { const n = 1 + floor(2.4 * q(k, 3)); for (let i = 0; i < n; i++) woven(put(b, 0.05 * (q(k, 4 + i) - 0.5), i * 0.235, 0, 0.1 * (q(k, 8 + i) - 0.5)), (k + i * 0.37) % 1, { form: 'crate', holds: f, full: 0.55, ...o }); }], // prettier-ignore
};
// of: names from THINGS, as many times as there are of them; fruit: what is in the baskets. What does not fit is left out.
export function stock(b, k, { W, D, of, fruit = ['apples', 'onions'], solid = true, plain = false }) {
  let x = -W / 2,
    z = D / 2,
    row = 0,
    n = 0;
  for (const [i, name] of of.entries()) {
    const [a, d, draw] = THINGS[name];
    if (x + a > W / 2 + 0.05) {
      x = -W / 2 + 0.25 * q(k, 300 + i);
      z -= row;
      row = 0;
    }
    if (z - d < -D / 2 - 0.05 || x + a > W / 2 + 0.05) continue;
    draw(put(solid ? b : loose(b), x + a / 2, 0, z - d / 2, 0.5 * (q(k, 310 + i) - 0.5)), q(k, 320 + i), fruit[floor(q(k, 340 + i) * fruit.length)], { plain }); // prettier-ignore
    x += a + 0.05 + (q(k, 360 + i) < 0.2 ? 0.25 : 0.03);
    row = max(row, d + 0.04);
    n++;
  }
  return n;
}
const loose = b => Object.assign(Object.create(b), { solidOnly: () => b });

// ------------------------------------------------------------------ a wagon, 3.2 m long without its pole and 1.7 m wide
export function wagon(
  b,
  k = 0.5,
  {
    full = 0.6,
    tilt = q(k, 400) < 0.5,
    of = ['sack', 'beer', 'sack', 'hamper', 'crate', 'sack', 'bushel', 'sack'],
  } = {},
) {
  // prettier-ignore
  const L = 2.7,
    y = 0.68,
    m = i => ({ ...w, seed: q(k, 401 + i), course: 0.3 * q(k, 400) });
  for (const [z, R] of [
    [-0.95, 0.4],
    [0.95, 0.5],
  ]) {
    for (const e of [-1, 1]) wheel(put(b, e * 0.72, 0, z, 0), R, 0);
    b.round([-0.76, R, z], [0.76, R, z], 0.055, 0.055, m(0), 7);
    b.block(0, R, z, 0.9, y - R, 0.14, m(1));
  }
  b.block(0, y - 0.06, 0, 0.12, 0.1, L * 0.95, m(2));
  for (let i = 0; i < 5; i++) b.block(-0.46 + i * 0.23, y, 0, 0.215, 0.05, L, m(3 + i));
  for (const e of [-1, 1]) {
    for (const h of [0.12, 0.32]) b.block(e * (0.56 + h * 0.18), y + h, 0, 0.03, 0.15, L, { ...m(9 + h * 5 + e), roll: -e * 0.18 }); // prettier-ignore
    for (const z of [-1.25, 0, 1.25])
      stick(b, [e * 0.55, y - 0.04, z], [e * 0.67, y + 0.62, z], 0.026, m(12));
    b.block(0, y + 0.05, (e * L) / 2, 1.12, e > 0 ? 0.2 : 0.42, 0.035, m(14 + e));
  }
  stick(b, [0, 0.46, -1], [0, 0.12, -3.1], 0.04, m(16)); // let down to the ground
  stick(b, [-0.35, 0.2, -2.7], [0.35, 0.2, -2.7], 0.028, m(17));
  if (full > 0) stock(put(b, 0, y + 0.05, 0.05, PI / 2), k, { W: L - 0.2, D: 1.16, of: of.slice(0, Math.ceil(of.length * full)), solid: false }); // prettier-ignore
  if (tilt) {
    // a cloth over hoops, drawn back at one end
    const dye = [BONE, 12, 10, CLAY][floor(q(k, 420) * 4)],
      back = 0.2 + 0.7 * q(k, 421),
      P = (i, z, r = 0) => {
        const a = (i / 6) * PI;
        return [-cos(a) * (0.66 + r), y + 0.5 + sin(a) * (0.82 + r), z];
      },
      Z = [-1.25, -0.42, 0.42, 1.25];
    for (const z of Z) for (let i = 0; i < 6; i++) stick(b, P(i, z), P(i + 1, z), 0.014);
    for (const [j, z] of Z.slice(0, 3).entries())
      for (let i = 0; i < 6; i++) {
        const z0 = j ? z : z + back * 0.84,
          z1 = Z[j + 1],
          A = [P(i, z0, 0.012), P(i + 1, z0, 0.012), P(i + 1, z1, 0.012), P(i, z1, 0.012)],
          B = [P(i, z0, 0.03), P(i + 1, z0, 0.03), P(i + 1, z1, 0.03), P(i, z1, 0.03)];
        b.hex([...A, ...B], { ...rag(dye), seed: q(k, 422) });
      }
  }
  b.solidOnly([0, y + 0.6].flatMap(y => [[-0.75, y, -L / 2], [0.75, y, -L / 2], [0.75, y, L / 2], [-0.75, y, L / 2]]), WOOD); // prettier-ignore
}
