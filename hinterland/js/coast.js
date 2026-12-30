// The sea in the west: where it begins, what the shore is like there, and how high it stands. Only sums; nothing is drawn here (sea.js does that).
// The coast runs from north to south, some three kilometres west of Hartholm, and beyond it there is only water. Where the country behind is low it ends
// in dunes and a beach, where it is high in a cliff with a shelf of rock before it. Twice in a day, or nearly, the water comes up and goes away again.
import { noise, smooth, lerp, hash } from 'base/random.js';
import { isle } from './isle/kept.js';

// On the island (js/isle/) there is sea all round, and the harbour with all that belongs to it is moved to the town that has it.
const G = isle.ground,
  [MX, MZ] = G ? [isle.famous.haven.x, isle.famous.haven.z] : [0, 0];
export const moved = ([x, z]) => [x + MX, z + MZ];
const { hypot, abs, max, min, floor, cos, exp, PI } = Math;
export const MEAN = -56, // the height of the sea halfway between high and low water, on the map's own scale
  EDGE = -5150 + MX, // where the coast runs, more or less
  LAST = G ? 1e6 : -4450; // east of this nothing knows of the sea
// The harbour: the sea has cut a bay into the land, and two moles close it. quay: the line of its front, from north to south.
export const HAVEN = {
  id: 'saltwick',
  name: 'Saltwick',
  x: -4894 + MX,
  z: 2890 + MZ,
  y: 5.2, // how high its middle lies above the sea
  homes: 36,
  houses: 33, // stand on the first day
  most: 130, // metres from the middle
  keep: [],
  first: [
    'You smell of trees. We will not hold it against you.',
    'Mind the nets. They take longer to mend than you would.',
    'The water waits for nobody, so talk while you walk.',
    'If the boats are lying on their sides, sit down. Nobody goes anywhere for hours.',
  ],
  quay: { x: -4948 + MX, from: 2822 + MZ, to: 2932 + MZ, wide: 13, y: 2.9 },
  moles: [
    { half: 2.7, y: 3.5, way: [[-4934, 3052], [-4985, 3066], [-5055, 3052], [-5104, 3008], [-5118, 2958]].map(moved) }, // prettier-ignore
    {
      half: 2.2,
      y: 3.2,
      way: [
        [-4934, 2804],
        [-4990, 2796],
        [-5046, 2812],
        [-5080, 2846],
      ].map(moved),
    },
  ],
};
const A = G ? 1 : 0; // there the coast runs every way, so what changes along it has to change with x too
const bump = (d, a, b) => 1 - smooth(a, b, abs(d));

// The island's own shore, with the bends that are too small for its map; before the harbour the coast it was built for.
function round(x, z, fine) {
  let c = G.inland(x, z);
  if (c > 700 || c < -900) return c > 0 ? 900 : c;
  const dx = abs(x - HAVEN.x),
    dz = abs(z - HAVEN.z),
    home = dx < 1200 && dz < 800 ? smooth(800, 420, dz) * smooth(1200, 700, dx) : 0,
    here = x - EDGE - 200 * bump(z - HAVEN.z, 60, 330);
  c += 60 * noise(x / 280, z / 280, 2902);
  if (fine) c += 22 * noise(x / 85, z / 85, 2903) + 6 * noise(x / 25, z / 25, 2904);
  return home > 0 ? lerp(c, here + (fine ? 1.8 * noise(x / 25, z / 25, 2904) : 0), home) : c;
}
// How far inland a place is, in metres; less than 0 out at sea. No nearer than 900 when it is not near at all.
export function shore(x, z) {
  if (G) return round(x, z, 1);
  if (x > LAST) return 900;
  const calm = bump(z - HAVEN.z, 190, 460),
    n =
      150 * noise(z / 1100, 3, 2901) * (1 - calm) +
      (60 * noise(x / 280, z / 280, 2902) + 22 * noise(x / 85, z / 85, 2903)) * (1 - 0.92 * calm) +
      6 * noise(x / 25, z / 25, 2904) * (1 - 0.7 * calm);
  return x - EDGE - n - 200 * bump(z - HAVEN.z, 60, 330);
}
// The same without the small bends, for how the waves turn towards the land.
export function drift(x, z) {
  if (G) return round(x, z, 0);
  if (x > LAST) return 900;
  const calm = bump(z - HAVEN.z, 190, 460);
  return (
    x - EDGE - 150 * noise(z / 1100, 3, 2901) * (1 - calm) - 60 * noise(x / 280, z / 280, 2902) * (1 - 0.92 * calm) - 200 * bump(z - HAVEN.z, 60, 330) // prettier-ignore
  );
}
function along(way, x, z) {
  let b = 1e9;
  for (let i = 1; i < way.length; i++) {
    const [ax, az] = way[i - 1],
      dx = way[i][0] - ax,
      dz = way[i][1] - az,
      t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    b = min(b, hypot(x - ax - dx * t, z - az - dz * t));
  }
  return b;
}
// How far from the middle of the nearer mole, 99 where there is none near.
export const mole = (x, z) =>
  abs(z - HAVEN.z) > 230 || x > MX - 4900 || x < MX - 5160
    ? 99
    : min(...HAVEN.moles.map(m => along(m.way, x, z)));
// How much shelter there is from the swell: 1 behind the moles.
export function shelter(x, z) {
  if (abs(z - HAVEN.z) > 200 || x < MX - 5140 || x > MX - 4800) return 0;
  x -= MX;
  z -= MZ;
  return smooth(-5122, -5078, x) * smooth(2788, 2816, z) * smooth(3074, 3036, z);
}

// A rock that the sea has left standing, in a square of 95 m off the cliffs: { x, z, r, y } or null.
const C = 95,
  stacks = new Map();
function stack(i, j) {
  const k = i * 65536 + j;
  let s = stacks.get(k);
  if (s !== undefined) return s;
  s = null;
  if (hash(i, j, 2910) < 0.45) {
    const x = (i + 0.2 + 0.6 * hash(i, j, 2911)) * C,
      z = (j + 0.2 + 0.6 * hash(i, j, 2912)) * C,
      c = shore(x, z);
    if (c < -14 && c > -170 && abs(z - HAVEN.z) > 300) s = { x, z, r: 3.5 + 8 * hash(i, j, 2913), y: 1.2 + 15 * hash(i, j, 2914) ** 2 }; // prettier-ignore
  }
  if (stacks.size > 9000) stacks.clear();
  stacks.set(k, s);
  return s;
}

// The ground where the sea has been at work. N: how high the land would be if there were no sea. Fills in and returns `at`:
// h, rock and sand as map.js has them; wood: how much of the wood is left; cliff: 0 on a beach, 1 under a cliff; c: how far inland.
export const at = { h: 0, rock: 0, sand: 0, wood: 1, cliff: 0, c: 900 };
let river = null; // of the island: it has to get out through the dunes
export const touched = (x, z) => (G ? G.inland(x, z) < 560 : x < LAST);
export function carve(x, z, N) {
  const c = (at.c = shore(x, z));
  if (c >= 430) return null;
  if (G) river = G.stream(x, z);
  const dz = z - HAVEN.z,
    home = bump(dz, 125, 260) * smooth(-330, -200, c),
    head = exp(-(((abs(dz) - 345) / 95) ** 2)) * smooth(330, 60, c);
  N += 24 * head;
  if (G) {
    // On some stretches the land rises towards the sea and breaks off there, and not only where a mountain comes down to it; where a river comes out it does not.
    const hard =
      smooth(0.02, 0.24, noise(x / 2300, z / 2300, 2933)) * smooth(500, 900, hypot(x - HAVEN.x, dz));
    if (hard > 0)
      N +=
        hard *
        (river ? smooth(15, 90, river.d) : 1) *
        (36 + 9 * noise(x / 370, z / 370, 2934)) *
        smooth(430, 110, c);
  }
  N = lerp(MEAN + 3.2 + noise(x / 90, z / 90, 2925), N, smooth(-1, 7, N - MEAN));
  const u = N - MEAN,
    k = (at.cliff = smooth(30, 47, u + 9 * noise(z / 330, 9 + (A * x) / 330, 2905) + 14 * head) * (1 - home));
  let low = 0,
    rockL = 0,
    sandL = 1,
    woodL = 0;
  if (k < 1) {
    // sand: a bar off the shore, the beach, a ridge the storms have thrown up, dunes, and then the land
    if (c < 0) {
      const d = -c;
      low = d < 110 ? -0.036 * d : -3.96 - 0.022 * (d - 110);
      low = max(low, -32 + 5 * noise(x / 420, z / 420, 2906));
      low += (1 - home) * (0.7 + 0.5 * noise(z / 130, 5 + A * x / 130, 2907)) * exp(-(((d - 84 - 14 * noise(z / 170, 6 + A * x / 170, 2907)) / 21) ** 2)); // prettier-ignore
    } else low = 0.042 * min(c, 62) + 0.012 * max(0, c - 62);
    if (c > -70 && c < 60) {
      // cusps where the last tides ran out, and runnels with water left in them
      low += 0.16 * noise(z / 13, c / 40 + (A * x) / 13, 2908) * smooth(60, 25, abs(c - 12));
      low -= 0.42 * smooth(0.25, 0.7, noise(z / 70, c / 13 + A * x / 70, 2909)) * smooth(-60, -30, c) * smooth(22, -6, c) * (1 - home); // prettier-ignore
    }
    if (c > 60) {
      const ridge = exp(-(((c - 98 - 9 * noise(z / 60, 7 + (A * x) / 60, 2915)) / 17) ** 2)),
        gap = smooth(-0.55, -0.2, noise(z / 47, 8 + (A * x) / 47, 2916)),
        back = smooth(95, 130, c) * smooth(255, 170, c) * (0.5 + 0.5 * noise(x / 33, z / 41, 2917)) ** 1.6;
      low += (1 - home) * ((3.6 + 1.8 * noise(z / 90, 4 + (A * x) / 90, 2918)) * ridge * gap + 8 * back);
      const land = home > 0 ? lerp(N, min(N, MEAN + 2.9 + 0.066 * max(0, c - 18)), home) : N;
      low = lerp(MEAN + low, land, home > 0 ? lerp(smooth(125, 420, c), smooth(45, 100, c), home) : smooth(125, 420, c)) - MEAN; // prettier-ignore
    }
    rockL = c > 20 ? 0.21 * smooth(0.15, 0.4, noise(z / 60, c / 22 + A * x / 60, 2919)) * smooth(36, 48, c) * smooth(78, 62, c) : 0; // prettier-ignore
    sandL = 1 - smooth(118 - 30 * home, 235 - 130 * home, c + 26 * noise(x / 19, z / 19, 2920));
    // where the dunes are higher grass holds them
    sandL *=
      1 -
      0.8 *
        (1 - home) *
        smooth(88, 104, c) *
        smooth(-0.15, 0.35, noise(x / 17, z / 17, 2932) + 0.25 * smooth(3, 8, low));
    woodL = smooth(200, 420, c) * (1 - home) + home * smooth(170, 300, c);
  }
  let high = 0,
    rockH = 0,
    sandH = 0,
    woodH = 0;
  if (k > 0) {
    const e = c + 9 * noise(x / 31, z / 31, 2921) + 3.5 * noise(x / 10, z / 10, 2922),
      foot = 9,
      wide = 5 + 0.27 * u,
      step = noise(x / 11, z / 6, 2923) + 0.5 * noise(x / 3.6, z / 2.6, 2924);
    // the shelf: ledges with clefts and pools between them, dry at low water
    let shelf = 0.75 + 0.03 * min(e, foot) + 0.62 * step;
    if (e < -52) shelf = lerp(shelf, -2.2 + 0.055 * (e + 52), smooth(-52, -80, e));
    shelf = max(shelf, -34 + 5 * noise(x / 420, z / 420, 2906));
    const t = max(0, min(1, (e - foot) / wide)),
      face = t * t * (1.6 - 0.6 * t);
    high = lerp(shelf, u - 1.2 * (1 - smooth(0, 40, e - foot - wide)), face);
    if (t > 0 && t < 1) high += 1.5 * noise(x / 7, high / 4 + z / 9, 2926) * min(1, 4 * t * (1 - t) + 0.2);
    rockH = e < foot + 2 ? lerp(0.12, 0.85, smooth(-88, -62, e)) : 0.95 * (1 - smooth(0.93, 1, face)) + 0.12 * smooth(26, 8, e - foot - wide); // prettier-ignore
    sandH = 1 - smooth(1.5, 7, high);
    woodH = smooth(20, 210, e - foot - wide);
    const i = floor(x / C),
      j = floor(z / C);
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++) {
        const s = c < 40 && c > -200 ? stack(i + a, j + b) : null;
        if (!s) continue;
        const d = hypot(x - s.x, z - s.z) + 2.4 * noise(x / 4, z / 4, 2927),
          m = 1 - smooth(s.r * 0.55, s.r + 1.8, d);
        if (m > 0) {
          high = max(high, lerp(high, s.y + 0.8 * noise(x / 2.5, z / 2.5, 2928), m));
          rockH = max(rockH, 0.9 * m);
          sandH = lerp(sandH, 0.3, m);
        }
      }
  }
  let h = lerp(low, high, k),
    rock = lerp(rockL, rockH, k);
  at.sand = lerp(sandL, sandH, k);
  at.wood = lerp(woodL, woodH, k);
  if (home > 0) ({ h, rock } = harbour(x, z, h, rock));
  if (river && c > -60) {
    const { d, w } = river,
      y = max(river.level - MEAN, -0.6),
      k = smooth(w + 26, w + 2, d) * smooth(-60, 0, c);
    if (k > 0) h = lerp(h, min(h, y + 0.5), k);
    if (d < w + 2)
      h = lerp(h, min(h, y - 0.35 - 0.3 * w ** 0.6), smooth(w + 1.5, w * 0.4, d) * smooth(-60, 0, c));
  }
  at.h = MEAN + h;
  at.rock = rock;
  return at;
}
const made = { h: 0, rock: 0 };
function harbour(x, z, h, rock) {
  const { quay: q, moles } = HAVEN,
    side = max(q.from - z, z - q.to),
    on = 1 - smooth(-1, 9, side);
  if (on > 0 && x > q.x - 170 && x < q.x + 46) {
    // dug out before the quay, so that ships lie at it at high water; the stones of its front are laid in sea.js
    if (x < q.x) h = lerp(h, min(h, -1.5 - 0.012 * (q.x - x)), on * smooth(170, 60, q.x - x));
    else {
      const k = on * smooth(46, q.wide, x - q.x);
      h = lerp(h, q.y, k);
      rock *= 1 - k;
      at.sand = max(at.sand, k); // trodden and salted: nothing grows between its stones
    }
  }
  for (const m of moles) {
    const d = along(m.way, x, z);
    if (d > 14) continue;
    const y = m.y - 0.82 * max(0, d - m.half) + (d > m.half ? 0.34 * noise(x / 1.7, z / 1.7, 2929) : 0);
    if (y > h) {
      h = y;
      rock = d < m.half ? 0 : 0.85;
      at.sand = d < m.half ? 1 : 0.6;
    }
  }
  made.h = h;
  made.rock = rock;
  return made;
}

// ------------------------------------------------------------------ the tide
// Half a day and a bit from one high water to the next, so that it comes later every day. When the moon is full or new (base/moon.js) it goes furthest.
const TURNS = 1.75;
export function level(date) {
  const springs = 1.3 + 0.6 * cos((2 * PI * date) / 4);
  return MEAN + springs * cos(2 * PI * TURNS * date + 0.8);
}
// Which way it is going: above 0 it comes in. 1 is as fast as it ever does.
export const running = date =>
  (level(date + 0.004) - level(date - 0.004)) / 0.008 / (2 * PI * TURNS * 1.9) || 0;
// The next high or low water after a time: { date, high, y }.
export function turn(date, high = true) {
  const f = TURNS * date + 0.8 / (2 * PI),
    n = Math.ceil(f - (high ? 0 : 0.5)) + (high ? 0 : 0.5),
    d = (n - 0.8 / (2 * PI)) / TURNS;
  return { date: d, high, y: level(d) };
}
// The highest the water has stood in the last while.
export function mark(date, back) {
  const t = turn(date - back, true);
  return max(level(date), level(date - back), t.date < date ? t.y : -1e9);
}
export const sea = { y: MEAN, level, near: null, hues: 0 };
// Whether a place is the sea's, and not a hollow behind the dunes.
export const reaches = (x, z) => x < LAST && shore(x, z) < 66;
// How far the nearest water of the sea is at least.
export const offshore = (x, z) => (G ? G.offshore(x, z) : x - LAST - 60);

// Places at the water's edge, the same ones always: 'ledge', a flat rock just above high water; 'bank', sand that is dry for only a few hours.
// h(x, z): the ground. Gives { id, x, y, z, yaw, r }, nearest first; yaw looks out to sea.
const S = 46,
  found = new Map();
export function edges(h) {
  return (kind, x, z, r) => {
    const l = [];
    for (let i = floor((x - r) / S); i <= floor((x + r) / S); i++)
      for (let j = floor((z - r) / S); j <= floor((z + r) / S); j++) {
        const key = `${kind},${i},${j}`;
        let p = found.get(key);
        if (p === undefined) {
          p = null;
          if (Math.abs(shore((i + 0.5) * S, (j + 0.5) * S)) < 210)
            for (let n = 0; n < (kind === 'ledge' ? 40 : 14) && !p; n++) {
              const X = (i + hash(i * 31 + n, j, 2930)) * S,
                Z = (j + hash(i, j * 31 + n, 2931)) * S,
                y = h(X, Z),
                o = y - MEAN;
              if (abs(Z - HAVEN.z) < 260) continue;
              if (kind === 'ledge' ? o < 1.1 || o > 6 || at.cliff < 0.5 : o < -0.9 || o > 0.1 || at.cliff > 0.3) continue; // prettier-ignore
              const e = kind === 'ledge' ? 1 : 3;
              let rough = 0;
              for (const [a, b] of [[e, 0], [-e, 0], [0, e], [0, -e]]) rough = max(rough, abs(h(X + a, Z + b) - y)); // prettier-ignore
              if (rough > (kind === 'ledge' ? 0.7 : 0.3)) continue;
              const gx = shore(X + 6, Z) - shore(X - 6, Z),
                gz = shore(X, Z + 6) - shore(X, Z - 6);
              p = { id: `${kind}:${i},${j}`, x: X, y, z: Z, yaw: Math.atan2(gx, gz), r: e };
            }
          if (found.size > 20000) found.clear();
          found.set(key, p);
        }
        if (p && hypot(p.x - x, p.z - z) < r) l.push(p);
      }
    return l.sort((a, b) => hypot(a.x - x, a.z - z) - hypot(b.x - x, b.z - z));
  };
}
