// What people build on to a house that has grown too small: a store, a room for the sun, a stair, a roof on posts. innplan.js says which house has which
// (`annexes`); here they are drawn, each in its own frame: the wall it leans on is z 0, the doorway in it x 0, and it goes out towards +z.
//   shell(b, a, { W, D, k, mat, gable })   walls, floor and roof on to a house W by D whose middle is 0, 0
//   fit(b, a, { W, D, k, food, beer, witchy, gives, sand })   what stands in it: food 0..4 and beer 0..4: how much there is
//   spots(a, { W, D })                     { sun: where she sits, tend: where she stands, steps: [{ x, z, y, yaw }] to sit or lie on }, in the house's frame
//   within(a, { W, D })                    { c, h } its inside, as `rooms` of homes.js
import { STONE, DAUB, WOOD, THATCH, OLD, EARTH, BURNT } from './homes.js';
import * as F from './furniture.js';
import { wall, frame, WAY } from './hall.js';
import { HUNG, DYE, cheese, crates, cushion, tub, treasure, rug } from './homely.js';
import { plants } from './belongings.js';
import { skull, stacked, wheel, basket } from './goods.js';
import { hash } from './random.js';

const { put, stick, drum, rag } = F,
  { PI, floor, abs } = Math,
  no = { solid: false },
  w = { mat: WOOD, ...no },
  T = 0.22, // how thick its walls are
  RISE = 0.26,
  UP = 3.39, // the floor upstairs (hall.js)
  q = (k, i) => hash(floor(k * 7919) + i, i, 1997);

// Where it leans on the house, and from where to where it goes along that wall, as seen from there.
const place = (a, { W, D }) =>
  a.side === 'back'
    ? { x: a.at, z: D / 2, yaw: 0, x0: a.lo - a.at, x1: a.hi - a.at }
    : a.side === 'right'
      ? { x: W / 2, z: a.at, yaw: PI / 2, x0: a.at - a.hi, x1: a.at - a.lo }
      : { x: -W / 2, z: a.at, yaw: -PI / 2, x0: a.lo - a.at, x1: a.hi - a.at };
const turned = (p, x, z) => {
  const c = Math.cos(p.yaw),
    s = Math.sin(p.yaw);
  return [p.x + x * c + z * s, p.z - x * s + z * c];
};
// The steps of a stair: [{ x: where one begins, y: how high it is }], after a landing at the door.
const STEPS = Array.from({ length: floor(UP / RISE) }, (_, i) => ({ x: 0.62 + 0.29 * i, y: ((i + 1) * UP) / (floor(UP / RISE) + 1) })), // prettier-ignore
  TOP = 0.62 + 0.29 * STEPS.length;

export function within(a, size) {
  const p = place(a, size),
    x = (p.x0 + p.x1) / 2,
    [X, Z] = turned(p, x, a.deep / 2),
    l = (p.x1 - p.x0) / 2 - T,
    d = a.deep / 2 - T / 2;
  return { c: [X, a.low / 2, Z], h: a.side === 'back' ? [l, a.low / 2, d] : [d, a.low / 2, l] };
}
export function spots(a, size) {
  const p = place(a, size),
    at = (x, z, yaw, o) => {
      const [X, Z] = turned(p, x, z);
      return { x: X, z: Z, yaw: yaw + p.yaw, ...o };
    };
  if (a.kind === 'sun') {
    const s = SEAT(a, p);
    return { sun: at(s.x, s.z, s.yaw, { seat: [F.SEAT, 0.16], act: 'sitting-idle' }), tend: at((p.x0 + p.x1) / 2 - 0.3, a.deep - 0.95, PI, { act: 'interact' }) }; // prettier-ignore
  }
  if (a.kind === 'stair')
    return { steps: [2, 5, 8].map(i => at(STEPS[i].x + 0.14, a.deep / 2 + 0.1 * (i % 3) - 0.1, PI / 2, { y: STEPS[i].y })) }; // prettier-ignore
  if (a.kind === 'store') return { fetch: at((p.x0 + p.x1) / 2, 1.1, PI, { act: 'interact' }) };
  return {};
}
const SEAT = (a, p) => {
  const e = abs(p.x0) > abs(p.x1) ? p.x0 : p.x1;
  return { x: e - Math.sign(e) * 0.95, z: a.deep * 0.56, yaw: (Math.sign(e) * PI) / 2 + 0.35 * Math.sign(e) };
};

// ------------------------------------------------------------------ the walls and the roof
export function shell(b, a, { W, D, k, mat = { mat: OLD, course: 0.42 }, gable = true }) {
  const p = place(a, { W, D }),
    o = put(b, p.x, 0, p.z, p.yaw),
    { x0, x1 } = p,
    x = (x0 + x1) / 2,
    L = a.deep,
    s = (a.top - a.low) / L,
    seed = q(k, 1),
    cover = !gable ? DAUB : a.kind === 'shed' || q(k, 2) < 0.4 ? WOOD : THATCH,
    y = z => a.top - s * z;
  // the roof, leaning on the house
  const R = (x0, x1, z0, z1, up, th, m) => {
    const A = [[x0, y(z0) + up, z0], [x1, y(z0) + up, z0], [x1, y(z1) + up, z1], [x0, y(z1) + up, z1]]; // prettier-ignore
    o.hex([...A, ...A.map(c => [c[0], c[1] + th, c[2]])], m);
  };
  R(x0 - 0.28, x1 + 0.28, 0.02, L + 0.38, 0, cover === THATCH ? 0.24 : cover === WOOD ? 0.08 : 0.16, { mat: cover, seed: q(k, 3) }); // prettier-ignore
  for (let i = 0, n = Math.round((x1 - x0) / 0.8); i <= n; i++) {
    const X = x0 + 0.1 + ((x1 - x0 - 0.2) * i) / n;
    stick(o, [X, y(0) - 0.07, 0], [X, y(L + 0.3) - 0.07, L + 0.3], 0.05, { ...w, seed: q(k, 5 + i), thin: 0.9 }); // prettier-ignore
  }
  if (a.kind === 'shed') {
    const n = Math.max(2, Math.round((x1 - x0) / 2.1));
    for (let i = 0; i <= n; i++) {
      const X = x0 + 0.1 + ((x1 - x0 - 0.2) * i) / n + (i % n ? 0.2 * (q(k, 20 + i) - 0.5) : 0);
      o.block(X, -0.5, L, 0.14, 0.5 + a.low - 0.04, 0.14, { mat: WOOD, seed: q(k, 24 + i) });
      if (i < n && q(k, 28 + i) < 0.7) stick(o, [X, a.low - 0.65, L], [X + 0.55, a.low - 0.1, L], 0.035);
    }
    stick(o, [x0 - 0.1, a.low - 0.08, L], [x1 + 0.1, a.low - 0.06, L], 0.07);
    // boarded up on the side the weather comes from, as far as the boards went
    const e = q(k, 31) < 0.5 ? x0 + 0.05 : x1 - 0.05;
    for (let i = 0, n = 3 + floor(q(k, 32) * (L / 0.26 - 3)); i < n; i++)
      o.block(e, -0.1, 0.14 + i * 0.26, 0.04, y(0.14 + i * 0.26) - 0.02 - 0.2 * q(k, 33 + i), 0.24, { mat: WOOD, seed: q(k, 45 + i), roll: 0.02 * (q(k, 57 + i) - 0.5) }); // prettier-ignore
    if (W > 15.8 && !(D < 7)) {
      F.hayheap(put(o, x0 + 1.2, 0, 0.9), k, 1, 0.9);
      wheel(put(o, x1 - 0.8, 0.5, 0.25), 0.5, 0.22, q(k, 34) * 0.4);
      if (q(k, 35) < 0.6) F.trough(put(o, x, 0, L - 0.6), 1.5, k);
    } else {
      stacked(put(o, x, 0, 0.55), x1 - x0 - 0.9, 0.7 + 0.8 * q(k, 36));
      F.bucket(put(o, x0 + 0.5, 0, L - 0.5));
    }
    return;
  }
  const holes = [],
    sun = a.kind === 'sun',
    stair = a.kind === 'stair',
    m = sun ? { mat: STONE } : a.kind === 'store' && q(k, 4) < 0.4 ? { mat: WOOD } : { ...mat },
    side = { ...m, seed };
  o.block(x, -1.5, L / 2, x1 - x0, 1.53, L, { mat: OLD, course: 0.45, seed: q(k, 6) });
  o.block(x, 0.02, L / 2, x1 - x0 - 0.2, 0.03, L, a.kind === 'store' ? { mat: EARTH, ...no } : sun ? { mat: STONE, ...no } : w); // prettier-ignore
  if (sun) glazed(o, a, x0, x1, L, k, side, y);
  else {
    if (stair) holes.push({ x: 0.1, w: 0.45, y0: 1.35, y1: 1.95 }, { x: 2.7, w: 0.45, y0: 3.3, y1: 3.95 });
    else holes.push({ x: x + 0.8 * (q(k, 7) - 0.5), w: 0.5, y0: 1.45, y1: 1.8 });
    wall(o, x0, x1, L - T / 2, T, 0, a.low, holes, side);
    for (const h of holes) {
      for (const e of [-1, 0, 1]) stick(o, [h.x + e * 0.13, h.y0, L - T / 2], [h.x + e * 0.13, h.y1, L - T / 2], 0.014); // prettier-ignore
      o.block(h.x, h.y0 - 0.06, L, h.w + 0.2, 0.07, 0.3, w);
      o.block(h.x, h.y1, L, h.w + 0.24, 0.09, 0.28, w);
    }
    for (const e of [x0 + T / 2, x1 - T / 2]) {
      wall(o, 0, L - T, e, T, 0, a.low, [], side, true);
      gusset(o, e, 0, L - T, a.low, y, side);
    }
  }
  frame(put(o, 0, 0, -0.17), 0, 0, WAY, 2, k + 0.3);
  if (!stair) return;
  for (const { x, y } of STEPS) {
    o.box(x, x + 0.3, 0, y - 0.05, 0.02, L - T, { mat: WOOD, seed: q(k, 60 + floor(x * 9)) });
    o.block(x + 0.13, y - 0.05, L / 2 - 0.1, 0.36, 0.05, L - T - 0.02, { mat: WOOD, seed: q(k, 80 + floor(x * 9)) }); // prettier-ignore
  }
  o.box(TOP, x1 - T, 0, UP, 0.02, L - T, { mat: WOOD, seed: q(k, 61) });
  // the door up there is shut, and has a latch
  const X = (TOP + x1 - T) / 2;
  o.block(X, UP, 0.06, 0.86, 1.95, 0.07, { mat: WOOD, seed: q(k, 62) });
  for (const h of [0.35, 1.5]) o.block(X, UP + h, 0.11, 0.8, 0.1, 0.03, { ...w, seed: q(k, 63) });
  stick(o, [0.5, 0.9, L - T - 0.06], [TOP, UP + 0.85, L - T - 0.06], 0.028);
}
// The three-cornered piece of a side wall under the roof.
function gusset(o, x, z0, z1, low, y, m) {
  const A = [[x - T / 2, low, z0], [x + T / 2, low, z0], [x + T / 2, low, z1], [x - T / 2, low, z1]]; // prettier-ignore
  o.hex([...A, ...A.map(c => [c[0], Math.max(low + 0.01, y(c[2])), c[2]])], { ...m, big: true });
}
// More window than wall: a low wall, posts, and between them bars crosswise, three sides of it.
function glazed(o, a, x0, x1, L, k, m, y) {
  const S = 0.62 + 0.16 * q(k, 100), // the sill
    row = (c, u, v, turned) => {
      const at = (t, y, z = 0) => (turned ? [c + z, y, t] : [t, y, c + z]),
        n = Math.max(2, Math.round((v - u) / 0.85)),
        step = (v - u) / n;
      wall(o, u, v, c, T, 0, S, [], m, turned);
      const box = (t0, t1, y0, y1, th, mm) =>
        turned ? o.box(c - th / 2, c + th / 2, y0, y1, t0, t1, mm) : o.box(t0, t1, y0, y1, c - th / 2, c + th / 2, mm); // prettier-ignore
      box(u - 0.05, v + 0.05, S, S + 0.05, 0.42, { ...w, seed: q(k, 101) });
      const high = t => (turned ? y(t) - 0.05 : a.low - 0.02);
      for (let i = 0; i <= n; i++) {
        const t = u + i * step;
        box(t - 0.055, t + 0.055, S, high(t), 0.12, { ...w, seed: q(k, 102 + i) });
        if (i === n) break;
        // crossed laths, and here and there a lath that is gone
        for (let j = 0; j < 4; j++) {
          const h = high(t + step / 2) - S - 0.05,
            Y = S + 0.05 + (h * (j + 0.5)) / 4;
          if (q(k, 120 + i * 9 + j) > 0.06) stick(o, at(t + 0.05, Y - h / 9), at(t + step - 0.05, Y + h / 9), 0.009); // prettier-ignore
          if (q(k, 160 + i * 9 + j) > 0.06) stick(o, at(t + 0.05, Y + h / 9), at(t + step - 0.05, Y - h / 9), 0.009); // prettier-ignore
        }
      }
      const B = turned ? [[c - 0.06, u], [c + 0.06, u], [c + 0.06, v], [c - 0.06, v]] : [[u, c - 0.06], [v, c - 0.06], [v, c + 0.06], [u, c + 0.06]]; // prettier-ignore
      o.solidOnly([...B.map(([x, z]) => [x, S, z]), ...B.map(([x, z]) => [x, a.low, z])]);
      if (turned) stick(o, at(u, y(u) - 0.05), at(v, y(v) - 0.05), 0.05);
      else box(u, v, a.low - 0.12, a.low, 0.14, { ...w, seed: q(k, 103) });
    };
  row(L - T / 2, x0, x1);
  for (const e of [x0 + T / 2, x1 - T / 2]) row(e, 0, L - T, true);
}

// ------------------------------------------------------------------ what is in it
const pot = (b, k, big = 1) => {
  const r = 0.075 * big,
    h = 0.13 * big;
  drum(b, [0, 0, 0], [0, h, 0], r, { ...rag(q(k, 1) < 0.75 ? DYE.clay : DYE.rust), thin: 1.25 }, 9);
  plants(b, k, r * 2, r * 2, h);
};
export function fit(b, a, { W, D, k, food = 2, beer = 2, witchy = false, gives = {}, sand = false }) {
  const p = place(a, { W, D }),
    o = put(b, p.x, 0.05, p.z, p.yaw),
    { x0, x1 } = p,
    L = a.deep,
    at = (x, z, yaw = 0, y = 0) => put(o, x, y, z, yaw),
    top = z => a.top - ((a.top - a.low) * z) / L - 0.2;
  if (a.kind === 'store') {
    // along the far wall what is drunk, at the ends what is eaten; nothing before the door
    const n = Math.max(1, Math.round(beer * 0.9)),
      e = abs(x0) > abs(x1) ? x0 : x1,
      far = x => e - Math.sign(e) * x,
      other = e === x0 ? x1 : x0;
    F.casks(at(far(0.55 + 0.34 * n), L - 0.75, 0), n, k, 2);
    if (other - Math.sign(other) * 0.9 !== 0 && abs(other) > 0.95) F.shelf(at(other - Math.sign(other) * (T + 0.13), L / 2, (Math.sign(other) * PI) / 2, 1.3), Math.min(1.7, L - 0.9), k + 0.1); // prettier-ignore
    for (const [i, y] of [0.75, 1.25, 1.7].entries())
      F.shelf(at(far(T + 0.14), L / 2 - 0.35, (Math.sign(e) * PI) / 2, y), Math.min(1.9, L - 1.1), k + 0.2 + i * 0.1, i === 1 && food > 1 ? (b, j, k) => cheese(b, k + j * 0.17) : undefined); // prettier-ignore
    for (let i = 0; i < Math.round(food * 1.7); i++)
      F.sack(at(0.75 + 0.42 * (i % 3) * 0.9, L - 0.55 - 0.42 * floor(i / 3), i * 1.7));
    crates(at(far(1.15), 0.5, 0.1), k);
    basket(at(far(2), 0.45));
    const hang = [
      ...(food > 0.8 ? ['ham', 'onions'] : []),
      ...(food > 2 ? ['sausages', 'ham'] : []),
      ...(gives.fish ? ['fish', 'fish'] : []),
      'herbs',
      'onions',
    ].slice(0, 6);
    hang.forEach((n, i) => {
      const X = x0 + 0.5 + ((x1 - x0 - 1) * (i + 0.5)) / hang.length,
        z = 0.75 + 0.35 * (i % 2);
      if (abs(X) > 0.55) HUNG[n]?.(at(X, z, q(k, 200 + i), top(z) - 0.02), k + i * 0.13);
    });
    if (!sand && q(k, 210) < 0.5) tub(at(-0.1, L - 0.55), k, true);
  } else if (a.kind === 'sun') {
    const S = 0.62 + 0.16 * q(k, 100),
      s = SEAT(a, p),
      mid = (x0 + x1) / 2;
    // on the sills, wherever a pot will stand
    for (let x = x0 + 0.45, i = 0; x < x1 - 0.3; x += 0.24 + 0.24 * q(k, 220 + i), i++)
      if (q(k, 240 + i) < 0.85) pot(at(x, L - T / 2, q(k, 260 + i) * 6, S), k + i * 0.113, 0.8 + 0.5 * q(k, 280 + i)); // prettier-ignore
    // what is too big for a sill, on the floor and in whatever holds earth
    const e = Math.sign(s.x),
      far = e > 0 ? x0 : x1;
    for (let i = 0; i < 4; i++) pot(at(far + e * (0.45 + 0.1 * q(k, 300 + i)), 0.55 + (i * (L - 1.1)) / 4, i, 0), k + 0.4 + i * 0.09, 1.3 + 0.9 * q(k, 304 + i)); // prettier-ignore
    const X = mid - e * 0.35;
    o.block(X, 0, L - 0.55, 1.3, 0.3, 0.42, { mat: WOOD, seed: q(k, 310) });
    plants(at(X, L - 0.55), k + 0.6, 1.15, 0.32, 0.3);
    // her chair, with a cushion, and something beside it to put a cup on
    F.chair(at(s.x, s.z, s.yaw), k + 0.4);
    cushion(at(s.x, s.z, s.yaw, F.SEAT - 0.02), k);
    F.stool(at(s.x - e * 0.15, s.z + 0.62, 1), k + 0.2);
    F.mug(at(s.x - e * 0.15, s.z + 0.62, 0, F.SEAT + 0.02), k, true);
    if (q(k, 311) < 0.6) rug(at(s.x - e * 0.5, s.z, PI / 2), k, 1.1, 0.8, [2, 0, 9]);
    basket(at(s.x + e * 0.1, s.z - 0.75));
    F.bucket(at(X - e * 0.95, L - 0.6));
    // bunches of it drying under the roof
    for (let x = x0 + 0.5, i = 0; x < x1 - 0.4; x += 0.42, i++) {
      const z = 0.5 + 1.1 * q(k, 320 + i);
      if (abs(x) > 0.6 || z > 1.2) HUNG[i % 5 === 3 ? 'onions' : 'herbs'](at(x, z, i, top(z)), k + i * 0.07);
    }
    if (witchy) {
      // a shelf with what other people do not keep in jars
      const y = 1.35,
        X = mid - e * 0.2;
      if (abs(X) > 1.2 || x1 - x0 > 4) {
        const Z = 0.16,
          at2 = abs(X) > 1.25 ? X : -e * -1.6;
        o.block(at2, y - 0.04, Z, 1.2, 0.035, 0.22, w);
        skull(at(at2 - 0.4, Z, 2.6, y));
        for (let i = 0; i < 6; i++) drum(o, [at2 - 0.15 + i * 0.13, y, Z], [at2 - 0.15 + i * 0.13, y + 0.1 + 0.06 * q(k, 330 + i), Z], 0.04, { ...rag([DYE.moss, DYE.plum, DYE.teal, DYE.ochre, DYE.soot][floor(5 * q(k, 340 + i))]), thin: 0.85 }, 8); // prettier-ignore
      }
      HUNG.charm?.(at(e * 0.9, L - 0.4, 0, top(L - 0.4)), k);
      const c = at(far + e * 1.05, 0.75);
      drum(c, [0, 0.12, 0], [0, 0.42, 0], 0.24, { mat: BURNT, ...no, thin: 1.12 }, 11);
      drum(c, [0, 0.39, 0], [0, 0.4, 0], 0.245, rag(DYE.moss), 11);
      treasure(at(s.x - e * 0.05, s.z + 0.5, 0, F.SEAT + 0.02), k);
    }
  } else if (a.kind === 'stair') {
    F.lantern(at(-0.2, L - 0.55, 0, 2.6));
    if (q(k, 350) < 0.5) F.bucket(at(-0.35, L - 0.5));
  }
}
