// The water of this valley: its grid, what feeds it, and the parts of the mill it runs through. No drawing in it.
import { Flow } from './flow.js';
import { sample, GRID, SIZE, HEAD, TOP, FOOT, RIVER, WEIR, MILL, LEAT, source, mid, bedAt, riverZ, riverBed, RACE2 } from './land.js';

// What comes down in each weather, in cubic metres a second: [the brook, the river].
export const WEATHER = { dry: [0.25, 7], fair: [0.7, 14], wet: [1.8, 26], storm: [5, 48] };
export function valley() {
  const f = new Flow({ ...GRID, bed: sample }),
    { nx, nz } = f;
  f.mouth = { slope: RIVER.fall };
  // each small stream brings its share where it comes in: a square gets as many of 60 parts as that is
  const spring = [];
  for (const m of source.mouths) {
    const c = f.cell(mid(m.z), Math.max(m.z, TOP + SIZE)),
      n = Math.max(m.a > 0.004 ? 1 : 0, Math.round(m.a * 60));
    for (let k = 0; k < n; k++) spring.push(c + (n > 6 ? [0, f.nx, 1][k % 3] : 0));
  }
  f.sources.push({ cells: spring, rate: WEATHER.fair[0] });
  const up = [];
  for (let k = -5; k <= 5; k++) up.push(f.cell(f.x0 + 2, riverZ(f.x0 + 2) + k * SIZE));
  f.sources.push({ cells: up, rate: WEATHER.fair[1] });
  // the wooden sill of the spillway
  const jw = Math.floor((WEIR.z - f.z0) / SIZE),
    set = (c, y) => (f.bed[c] = f.ground[c] = y),
    sill = [];
  for (let i = 1; i < nx - 1; i++) {
    const c = jw * nx + i;
    if (Math.abs(f.at(c)[0] - mid(WEIR.z)) < WEIR.wide + 1.2 && f.ground[c] < WEIR.crest) sill.push(set(c, WEIR.crest) && c);
  }
  // the flume: a wooden trough in the air. Its walls stand on the squares beside it
  const jf = Math.floor((MILL.z - f.z0) / SIZE),
    i0 = Math.floor((MILL.flumeEnd - f.x0) / SIZE),
    i1 = Math.floor((MILL.leatEnd - f.x0) / SIZE),
    built = new Map();
  for (let i = i0; i <= i1; i++)
    for (const [dj, y] of [
      [-1, MILL.bed + 0.75],
      [0, MILL.bed],
      [1, MILL.bed + 0.75],
    ]) {
      const c = (jf + dj) * nx + i;
      if (dj && i > i1 - 2) continue; // here it still lies in the ground
      if (!dj || f.ground[c] < y) built.set(c, dj ? 'wall' : 'trough');
      f.bed[c] = f.ground[c] = dj ? Math.max(f.ground[c], y) : y;
    }
  // the wall of the river mill's race: a straight one beside the wheel, and a slanting row of piles upstream of it that gathers water
  const piles = [];
  for (let x = RACE2.x0 - 6.5; x < RACE2.x1 - 3; x += 0.4) {
    const slant = Math.max(0, RACE2.x0 + 1 - x) * 0.62,
      c = f.cell(x, RACE2.z1 + 0.4 + slant),
      y = riverBed(x) + (slant ? 1.02 : 1.9);
    if (piles.includes(c)) continue;
    piles.push(c);
    f.bed[c] = f.ground[c] = Math.max(f.ground[c], y);
  }
  // the leat can be shut
  const g = LEAT[7],
    sluice = [];
  const t = [LEAT[8][0] - LEAT[6][0], LEAT[8][1] - LEAT[6][1]],
    l = Math.hypot(...t);
  for (let u = -1.6; u <= 1.6; u += 0.3) {
    const c = f.cell(g[0] - (t[1] / l) * u, g[1] + (t[0] / l) * u);
    if (!sluice.includes(c)) sluice.push(c);
  }
  // a line of squares that only touch at a corner still lets nothing by
  return { flow: f, piles, built, sill, sluice, gate: g, lip: jf * nx + i0, tail: jf * nx + i0 - 3 };
}
// What reaches the wheels.
export const feeds = v => {
  const f = v.flow,
    { nx, size } = f,
    race = [0, 1, 2].map(k => f.cell(RACE2.x, RACE2.z0 + 0.375 + k * size));
  return {
    over: () => {
      const q = Math.max(0, -f.qx[v.lip + 1] * size),
        top = f.bed[v.lip + 1] + f.h[v.lip + 1],
        low = f.bed[v.tail] + f.h[v.tail];
      return { q, v: 1, head: Math.max(0, top - low), drowned: Math.max(0, low - (MILL.wheel.y - MILL.wheel.r)) };
    },
    river: () => {
      let q = 0,
        h = 0;
      for (const c of race) {
        q += Math.max(0, f.qx[c]) * size;
        h += f.h[c] / 3;
      }
      return { q, v: q / Math.max(0.1, h * 3 * size), head: 0.3, drowned: Math.max(0, h - 1.5) };
    },
  };
};
// How much goes down the brook at z, cubic metres a second (the leat not counted).
export function passing(f, z) {
  const j = Math.floor((z - f.z0) / SIZE),
    c = mid(z);
  let q = 0;
  for (let i = Math.max(1, f.lo[j]); i <= f.hi[j]; i++)
    if (Math.abs(f.x0 + (i + 0.5) * SIZE - c) < 26) q += f.qz[j * f.nx + i];
  return q * SIZE;
}
export const brookLine = () => {
  const l = [];
  for (let z = TOP + 3; z < FOOT; z += SIZE) l.push([mid(z), z, bedAt(z)]);
  return l;
};
