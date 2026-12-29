// A vaulted passage in a castle: along z from its open end at z = 0 (or `from`) to a shut door, between two rows of half round pillars that carry the ribs, with a
// torch on every other pillar by turns. x is across, y = 0 its floor; it goes on towards -z, as whoever walks into it looks. Given back is what hall.js's
// lightHall wants: the inside as a box, the place where daylight comes in, and its torches.
import { stick, rag } from './goods.js';
import { curve, rise, stones, sheet, lathe, wall, hole } from './great.js';
import { IRON, OLD, WOOD, BURNT } from './stuff.js';
import { hash } from './random.js';

const no = { solid: false },
  { sin, cos, PI } = Math;
export function passage(
  b,
  {
    long = 21,
    bay = 3,
    W = 2.25,
    spring = 1.75,
    point = 0.35,
    stone = { mat: OLD, course: 0.42, glyph: -5 },
    trim = { mat: OLD, glyph: -4 },
    dye = 0,
    torches = [1, 3, 5, 7],
    seed = 3,
  } = {},
) {
  // prettier-ignore
  const h = (i, k = 0) => hash(seed * 31 + i, k, 1911),
    bays = Math.round(long / bay),
    end = -bays * bay,
    top = rise(2 * W, point),
    S = { ...stone, lay: true, ...no },
    T = { ...trim, course: 0, ...no },
    lamps = [];
  // the floor: flags, each worn a little differently
  for (let i = 0; i < bays * 4; i++) {
    const z1 = 0.0 - i * (bay / 4),
      z0 = z1 - bay / 4 + 0.012;
    let x = -W - 0.1;
    for (let j = 0; x < W; j++) {
      const w = 0.55 + 0.5 * h(i, j),
        x1 = Math.min(W + 0.1, x + w);
      b.box(x, x1 - 0.012, -0.3, -0.006 - 0.012 * h(j, i + 50), z0, z1, {
        ...T,
        glyph: -5,
        seed: h(i * 7, j),
      });
      x = x1;
    }
  }
  b.box(-W, W, -0.4, -0.03, end, 0, { ...T, mat: BURNT, seed: 0.2 });
  // the walls, and the vault as one smooth skin with the ribs under it
  for (const e of [-1, 1])
    b.box(
      Math.min(e * W, e * (W + 0.6)),
      Math.max(e * W, e * (W + 0.6)),
      -0.3,
      spring + top + 0.6,
      end,
      0,
      S,
    );
  const line = curve(2 * W, point, 7);
  for (let i = 0; i < bays; i++)
    sheet(b, line.length - 1, 2, (u, v) => {
        const k = Math.round(u * (line.length - 1));
        return [line[k][0], spring + line[k][1], -i * bay - v * bay];
      }, () => [0, -1, 0], { ...stone, course: 0.36, seed: 0.41, uv: (u, v) => [-(i + v) * bay, u * 4.6] }); // prettier-ignore
  b.box(-W - 0.6, W + 0.6, spring + top + 0.12, spring + top + 0.6, end, 0, S); // no light through the top
  b.cover(
    [
      [-W - 0.6, spring + top, end],
      [W + 0.6, spring + top, end],
      [W + 0.6, spring + top, 0.9],
      [-W - 0.6, spring + top, 0.9],
    ].flatMap((p, i, l) => (i < 3 ? [] : [...l, ...l.map(q => [q[0], q[1] + 0.6, q[2]])])),
  ); // nor rain
  for (let i = 0; i <= bays; i++) {
    const z = -i * bay;
    stones(b, 0, spring, 2 * W - 0.36, point, { d: 0.2, z0: z - 0.17, z1: z + 0.17, st: { ...T, seed: 0.3 }, n: 6 }); // prettier-ignore
    for (const e of [-1, 1]) {
      const x = e * W;
      lathe(b, x, z, [[0.3, 0], [0.3, 0.16], [0.24, 0.2], [0.27, 0.26], [0.2, 0.32], [0.19, spring - 0.24], [0.225, spring - 0.23], [0.225, spring - 0.19], [0.31, spring - 0.02]], { n: 12, ...trim, course: 0, seed: h(i, e + 2) }); // prettier-ignore
      b.box(x - 0.31, x + 0.31, spring - 0.02, spring + 0.1, z - 0.31, z + 0.31, { ...T, seed: 0.4 });
    }
    const n = torches.indexOf(i);
    if (n >= 0) {
      const e = n % 2 ? 1 : -1,
        x = e * (W - 0.2),
        at = [x - e * 0.26, 1.98, z];
      b.box(x - 0.05, x + 0.05, 1.42, 1.66, z - 0.05, z + 0.05, { mat: IRON, ...no, seed: 0.3 });
      stick(b, [x, 1.5, z], [x - e * 0.2, 1.56, z], 0.014, { mat: IRON, ...no, thin: 1 });
      for (let k = 0; k < 8; k++) {
        const [p, q] = [k, k + 1].map(k => [
          at[0] + e * 0.03 + 0.05 * cos((k * PI) / 4),
          1.62,
          z + 0.05 * sin((k * PI) / 4),
        ]);
        stick(b, p, q, 0.009, { mat: IRON, ...no, thin: 1 });
      }
      stick(b, [at[0] + e * 0.07, 1.36, z], [at[0], 1.84, z], 0.024, { mat: WOOD, ...no, thin: 1 });
      b.block(at[0], 1.76, z, 0.085, 0.14, 0.085, { mat: BURNT, ...no, seed: 0.5, tx: 1.15, tz: 1.15 });
      lamps.push([...at, 1]);
    }
  }
  // cloth on the walls between the pillars, faded and torn at the bottom
  if (dye !== null)
    for (let i = 0; i < bays; i++)
      for (const e of [-1, 1]) {
        if (h(i, 60 + e) < 0.45) continue;
        const z = -(i + 0.5) * bay,
          w = 0.95 + 0.2 * h(i, 63 + e);
        stick(b, [e * (W - 0.05), 2.02, z - w / 2 - 0.08], [e * (W - 0.05), 2.02, z + w / 2 + 0.08], 0.016, {
          mat: WOOD,
          ...no,
          thin: 1,
        });
        for (let k = 0; k < 4; k++) {
          const za = z - w / 2 + (w * k) / 4,
            lo = 0.62 + 0.22 * h(i * 5 + k, 66 + e),
            fold = 0.035 * (k % 2);
          b.box(Math.min(e * (W - 0.03 - fold), e * (W - 0.055 - fold)), Math.max(e * (W - 0.03 - fold), e * (W - 0.055 - fold)), lo, 2.0, za, za + w / 4, rag(k === 1 || k === 2 ? dye : (dye + 5) % 16, { seed: 0.3 + 0.1 * h(i, k) })); // prettier-ignore
        }
      }
  // the open end: an arch in a thick wall
  const g = hole(0, 2.3, -0.3, 1.7, 0.35, 5),
    top1 = spring + top + 0.6;
  const front = (z, holes, o) => b.bend(p => [p[0], p[1], p[2] + z], () => wall(b, { x0: -W - 0.6, x1: W + 0.6, y0: -0.3, y1: top1, t: 0.9, st: stone, holes, ...o })); // prettier-ignore
  front(0.45, [g]);
  stones(b, 0, 1.7, 2.3, 0.35, { d: 0.26, z0: -0.05, z1: 0.95, st: { ...T, seed: 0.3 }, n: 5, feet: 1.9 });
  // the far end: a door of oak bound with iron, in its own arch
  const d = hole(0, 1.7, -0.3, 1.55, 0.35, 5);
  front(end - 0.45, [d]);
  stones(b, 0, 1.55, 1.7, 0.35, { d: 0.24, z0: end - 0.4, z1: end + 0.06, st: { ...T, seed: 0.3 }, n: 5, feet: 1.75 }); // prettier-ignore
  const over = curve(1.7, 0.35, 5),
    high = x => { for (let i = 1; i < over.length; i++) if (x <= over[i][0]) return 1.55 + over[i - 1][1] + ((over[i][1] - over[i - 1][1]) * (x - over[i - 1][0])) / (over[i][0] - over[i - 1][0]); return 1.55; }; // prettier-ignore
  for (let i = 0; i < 7; i++) {
    const x0 = -0.85 + (1.7 * i) / 7,
      x1 = x0 + 1.7 / 7 - 0.008;
    b.hex([[x0, 0, end - 0.2], [x1, 0, end - 0.2], [x1, 0, end - 0.12], [x0, 0, end - 0.12], [x0, high(x0), end - 0.2], [x1, high(x1), end - 0.2], [x1, high(x1), end - 0.12], [x0, high(x0), end - 0.12]], { mat: WOOD, ...no, seed: h(i, 80) }); // prettier-ignore
  }
  for (const y of [0.35, 1.05, 1.75]) {
    b.box(-0.84, 0.84, y - 0.035, y + 0.035, end - 0.125, end - 0.1, { mat: IRON, ...no, seed: 0.3 });
    for (let i = 0; i < 8; i++) b.box(-0.8 + i * 0.228 - 0.016, -0.8 + i * 0.228 + 0.016, y - 0.016, y + 0.016, end - 0.1, end - 0.085, { mat: IRON, ...no, seed: 0.6 }); // prettier-ignore
  }
  for (let i = 0; i < 8; i++) {
    const [p, q] = [i, i + 1].map(k => [
      0.6 + 0.07 * sin((k * PI) / 4),
      1.0 + 0.07 * cos((k * PI) / 4),
      end - 0.075,
    ]);
    stick(b, p, q, 0.01, { mat: IRON, ...no, thin: 1 });
  }
  return {
    end,
    hall: { c: [0, (spring + top) / 2, end / 2 + 0.2], h: [W + 0.35, (spring + top) / 2 + 0.4, -end / 2 + 0.55], dark: 1, mouth: [0, 1.5, 0.5] }, // prettier-ignore
    lamps,
  };
}
