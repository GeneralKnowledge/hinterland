// How a homestead looks: the house as far as it is built, the earth of its garden heaped in beds, the pen, the wood by the wall and whatever
// they have been able to buy; and what stands on the green and in the fields between them. The plants themselves are base/garden.js.
import { Mason } from 'base/blocks.js';
import { house, cart, STONE, WOOD, EARTH, STRAW, THATCH, GLOW, BURNT, IRON } from 'base/homes.js';
import { pegs, logs } from 'base/works.js';
import { fence, rick, rough, crooked, boards } from 'base/handmade.js';
import { YEAR } from 'base/world.js';
import { firestones, bucket, bench, chopping, stick, put, spade, sack } from 'base/goods.js';
import { sheaves, standing } from 'base/fieldwork.js';
import { place } from 'base/strips.js';
import { hash } from 'base/random.js';
import { BEDS, PEN } from '../steading.js';
import { WELL } from './spots.js';
import { cartshed } from 'base/barns.js';
import { stock, woven } from 'base/stores.js';

export const HEAP = 0.14; // how high a bed is over the ground
const LEAVES = ['cabbages', 'tea'];
const soft = { solid: false },
  part = (k, a, b) => Math.max(0, Math.min(1, (k - a) / (b - a)));

// Beds of earth, in pieces, because the ground is not level.
export function heaps(b, beds, g) {
  for (const { x, z, w, d, yaw = 0 } of beds) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw),
      n = 4,
      // dug by hand: no edge is straight, and no two ends are equally wide
      r = q => hash(Math.round(x * 50), Math.round(z * 50) + q, 1647) - 0.5,
      edge = i => {
        const v = (i / n - 0.5) * (d + 0.1),
          e = i === 0 || i === n ? -0.07 : 0.05;
        return [-1, 1].map(k => [
          k * (w / 2 + e + 0.13 * r(i * 2 + k)),
          v + 0.16 * r(i * 2 + k + 20) * (e < 0),
        ]);
      },
      at = ([u, v], k, y) => {
        const U = u * k,
          V = v * (k < 1 ? 0.95 : 1),
          X = x + U * c + V * s,
          Z = z - U * s + V * c;
        return [X, g(X, Z) + y, Z];
      };
    for (let i = 0; i < n; i++) {
      const [p, q] = edge(i),
        [t, o] = edge(i + 1),
        l = [p, q, o, t],
        up = HEAP * (0.85 + 0.3 * (r(i + 40) + 0.5));
      b.hex([...l.map(e => at(e, 1, -0.2)), ...l.map(e => at(e, 0.86, up))], {
        mat: EARTH,
        seed: 0.4,
        ...soft,
      });
    }
  }
}
// The way in is on the left, nearest the house: spots.js knows it as `into`.
function hurdles(b, g, how) {
  const { x, z, w, d } = PEN,
    [l, r, n, f] = [x - w / 2, x + w / 2, z - d / 2, z + d / 2];
  fence(b, [[l, n], [r, n], [r, f], [l, f], [l, n]], g, { ...how, gap: (i, k) => i === 3 && k === 2 }); // prettier-ignore
  b.block(x + 0.9, g(x + 0.9, f - 0.7) - 0.1, f - 0.7, 1.5, 0.42, 0.55, { mat: WOOD }); // a trough
  b.block(x + 0.9, g(x + 0.9, f - 0.7) + 0.27, f - 0.7, 1.3, 0.07, 0.38, { mat: BURNT, ...soft });
  for (let i = 0; i < 4; i++) {
    const X = l + 0.9 + hash(i, 3, 1641),
      Z = n + 1 + 3 * hash(i, 4, 1641);
    b.block(X, g(X, Z) - 0.05, Z, 1.1, 0.1, 0.9, { mat: STRAW, yaw: i, tx: 0.7, tz: 0.7, ...soft });
  }
}
function plough(b, x, y, z, yaw) {
  const o = put(b, x, y, z, yaw);
  stick(o, [0, 0.22, -1.1], [0, 0.42, 0.7], 0.05);
  for (const e of [-1, 1]) stick(o, [e * 0.05, 0.36, 0.5], [e * 0.3, 0.92, 1.25], 0.03);
  o.block(0, -0.02, 0.1, 0.09, 0.36, 0.42, { mat: IRON, pitch: 0.4, tz: 0.4, ...soft });
  stick(o, [0, 0.3, -1.1], [0, 0.02, -1.15], 0.035);
}
// One homestead. p: its plot; h: the family (life.js), or { you: true, built, wood, beds } for the traveller's; g(x, z): the ground from the threshold up.
// left(b): what stands round the house, from those who had it before and those who have it now (yards.js).
export function homestead(p, h, g, left) {
  const b = new Mason(p.seed);
  rough(b, p.seed, q => draw(q, p, h, g, left));
  return b;
}
// How a family's things look: older with the years since the house stood, better kept the more they have been able to buy.
const kept = (p, h) => ({
  seed: p.seed,
  years: p.hall
    ? 0.7
    : h.since > 0
      ? Math.min(1, 0.08 + (h.day - h.since) / (12 * YEAR))
      : 0.4 + 0.5 * hash(Math.floor(p.seed * 999), 5, 1641),
  means: p.hall
    ? 0.95
    : Math.min(0.85, 0.2 + 0.17 * (h.has?.length ?? 0) + 0.15 * hash(Math.floor(p.seed * 999), 6, 1641)),
});
function draw(b, p, h, g, left) {
  const P = { ...p, x: 0, z: 0, yaw: 0 },
    k = h.built,
    how = kept(p, h);
  if (p.hall) {
    house(b, P, how);
    for (const e of [-1, 1]) {
      b.block(e * 1.9, -0.3, -p.d / 2 - 1.5, 0.2, 2.6, 0.2, { mat: WOOD });
      // barns against the back
      const X = e * (p.w / 2 - 1.1),
        y = g(X, 3.4);
      crooked(
        put(b, X, y, 4.9),
        {
          ...how,
          seed: p.seed * 0.5 + 0.2 + 0.1 * e,
          means: 0.4,
          W: 2.6,
          D: 2.4,
          H: 1.7,
          top: 2.8,
          turned: true,
        },
        o => {
          o.block(0, -0.2, 0, 2.6, 1.9, 2.4, { mat: WOOD, true: true });
          o.block(0, 1.7, 0, 3.1, 1.1, 3, { mat: THATCH, tx: 0.1, tz: 0.9, ...soft });
          boards(put(o, e * 1.32, 0, 0.2, -e * 1.5708), 0, 0.9, 0, 0.9, 0.6, p.seed);
        },
      );
    }
    b.block(0, 2.15, -p.d / 2 - 0.85, 4.6, 0.14, 1.9, { mat: THATCH, pitch: 0.16, ...soft }); // a roof before the door
    left?.(b);
    cart(b, p.w / 2 + 2.6, g(p.w / 2 + 2.6, -1), -1, 0.3, { load: 4 });
    return;
  }
  if (k < 1) {
    pegs(b, p.w + 0.6, p.d + 0.6);
    if (k > 0.02) {
      logs(b, -p.w / 2 - 2, 0, Math.ceil(9 * (1 - k)) + 1);
      b.block(0, -0.9, 0, p.w, 0.9 + 0.75 * part(k, 0, 0.45), p.d, { mat: STONE });
    }
    if (k > 0.45) house(b, P, { ...how, gone: 0.95 - 0.65 * part(k, 0.45, 1) });
  } else {
    house(b, P, how);
    left?.(b);
  }
  const n = h.few ?? BEDS.length;
  heaps(b, BEDS.slice(0, n), g);
  if (k >= 0.6 && !h.you) hurdles(b, g, how);
  if (h.has?.includes('plough')) plough(b, p.w / 2 + 1.6, g(p.w / 2 + 1.6, 1.4), 1.4, 0.5);
  if (h.has?.includes('cart')) {
    const X = p.w / 2 + 2,
      Y = g(X, -2.8),
      r = q => hash(Math.floor(p.seed * 999), q, 1643);
    cart(b, X, Y, -2.8, 0.25, { load: 2 });
    // before long somebody is tired of a wet load
    if (k >= 1 && (h.has.length > 2 || r(1) < 0.45)) {
      const o = put(b, X, Y, -2.5, 0.25),
        [c, s] = [Math.cos(0.25), Math.sin(0.25)];
      cartshed(o, { ...how, seed: r(2), w: 2.6 + 0.4 * r(3), d: 3.4 + 0.5 * r(4), sand: p.dry }, (u, v) => g(X + u * c + v * s, -2.5 - u * s + v * c) - Y); // prettier-ignore
      stock(put(o, 0, 0, 1.35), r(5), { W: 2.2, D: 0.62, of: [['meal', 'back', 'crate'][Math.floor(3 * r(6))], 'sack', ['oil', 'hamper', 'meal'][Math.floor(3 * r(7))]], fruit: ['turnips', 'onions'] }); // prettier-ignore
    }
  }
  if (h.has?.includes('loom')) {
    // cloth, bleaching on a line
    const y = g(-p.w / 2 - 1, 4.3);
    for (const x of [-p.w / 2 - 1.8, -p.w / 2 + 1])
      b.block(x, y - 0.3, 3.6, 0.09, 2.2, 0.09, { mat: WOOD, ...soft });
    b.block(-p.w / 2 - 0.4, y + 1.75, 3.6, 2.8, 0.03, 0.03, { mat: STRAW, ...soft });
    for (let i = 0; i < 2; i++)
      b.block(-p.w / 2 - 1 + i * 1.2, y + 0.75, 3.6, 0.95, 1.02, 0.03, {
        mat: 10 + [5, 14, 0, 3][(i + p.i) % 4],
        glyph: -1,
        ...soft,
      });
  }
  if (Object.keys(h.store ?? {}).length && k >= 1) {
    const f = -p.d / 2 - 0.7;
    // one basket of each thing they have most of
    Object.keys(h.store)
      .sort((x, y) => h.store[y] - h.store[x])
      .slice(0, 2)
      .forEach((c, i) => woven(put(b, p.w / 2 - 0.5 + 0.62 * i, g(p.w / 2, f), f - 0.15 * i), hash(p.i, i, 1644), { form: ['bushel', 'flat', 'back', 'trug'][Math.floor(4 * hash(p.i, 4 + i, 1644))], holds: LEAVES.includes(c) ? 'greens' : c, full: Math.min(1, 0.35 + h.store[c] / 16) })); // prettier-ignore
    if (Object.values(h.store).reduce((a, v) => a + v, 0) > 12)
      sack(put(b, p.w / 2 - 1.2, g(p.w / 2, f), f + 0.1, 0.4), 14);
  }
}
// Which way from the fire on the green its benches stand.
export const BENCHES = [0, 1, 2, 3].map(i => i * 1.5708 + 0.6);
// What everybody there has together: a well and a fire on the green with benches, a scarecrow in each field, ricks after the harvest.
export function commons(o, { cut, day }, g) {
  const b = new Mason(hash(o.k, 1, 1642));
  rough(b, hash(o.k, 2, 1642), q => green(q, o, cut, day, g), 0.05);
  return b;
}
function green(b, o, cut, day, g) {
  const y = (x, z) => g(o.x + x, o.z + z) - g(o.x, o.z);
  firestones(b, 0.62, o.k);
  for (let i = 0; i < 4; i++)
    b.block(0, 0.04 + i * 0.05, 0, 0.8, 0.1, 0.11, { mat: i % 2 ? GLOW : BURNT, yaw: i * 0.8, ...soft });
  for (const a of BENCHES)
    bench(put(b, Math.sin(a) * 2.7, y(Math.sin(a) * 2.7, Math.cos(a) * 2.7), Math.cos(a) * 2.7, a));
  const [wx, wz] = WELL,
    wy = y(wx, wz);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * 6.283;
    b.block(wx + Math.cos(a) * 0.72, wy - 0.4, wz + Math.sin(a) * 0.72, 0.5, 1.15, 0.28, {
      mat: STONE,
      yaw: -a + 1.5708,
      tx: 0.95,
      solid: i % 2 === 0,
    });
  }
  b.block(wx, wy + 0.3, wz, 1.1, 0.05, 1.1, { mat: IRON, ...soft });
  for (const e of [-1, 1]) b.block(wx + e * 0.95, wy - 0.3, wz, 0.13, 2.5, 0.13, { mat: WOOD, ...soft });
  b.block(wx, wy + 2.1, wz, 2.2, 0.13, 0.13, { mat: WOOD, ...soft });
  b.block(wx, wy + 1.2, wz, 0.025, 0.95, 0.025, { mat: STRAW, ...soft });
  bucket(put(b, wx, wy + 0.85, wz));
  chopping(put(b, -4.6, y(-4.6, 3.4), 3.4, 0.7));
  for (const [i, f] of o.fields.entries()) {
    const at = (u, v) => {
        const [a, c] = place(f, u, v);
        return [f.x + a, f.z + c];
      },
      [x, z] = at(f.strips ? -f.w + 2 * f.strips : 1.5, 2),
      t = y(x, z);
    b.block(x, t - 0.3, z, 0.08, 2.2, 0.08, { mat: WOOD, ...soft }); // a scarecrow
    b.block(x, t + 1.25, z, 1.5, 0.08, 0.08, { mat: WOOD, yaw: f.yaw, ...soft });
    b.block(x, t + 0.65, z, 0.55, 0.8, 0.22, {
      mat: 10 + ((o.k + i) % 9),
      glyph: -1,
      yaw: f.yaw,
      tx: 1.15,
      ...soft,
    });
    b.block(x, t + 1.6, z, 0.26, 0.28, 0.26, { mat: STRAW, yaw: f.yaw, ...soft });
    b.block(x, t + 1.86, z, 0.5, 0.07, 0.5, { mat: STRAW, yaw: f.yaw + 0.4, ...soft });
    if (i === 0) spade(put(b, ...(q => [q[0], y(...q), q[1]])(at(-f.w - 1, -f.d + 2)), 0.4), 0.2);
    sheaves(b, o, f, day, y);
    const u = j => (hash(o.k + i, j, 1643) - 0.5) * 1.5 * f.w,
      strip = cut ? standing(o, f, day) : [];
    if (cut)
      for (let j = 0; j < 4; j++) {
        if (strip.find(q => Math.abs(q.u - u(j)) <= q.wide / 2)?.what !== 'stubble') continue; // not in the way of what grows
        const [X, Z] = at(u(j), (j / 3 - 0.5) * 1.4 * f.d);
        rick(b, X, y(X, Z), Z, 1.5, 2.1, hash(o.k + i, j, 1644));
      }
  }
}
// Where a bed lies in the world, for the plants.
export const bedAt = (p, i, turn) => {
  const [x, z] = turn(p, BEDS[i].x, BEDS[i].z);
  return { x, z, yaw: p.yaw, w: BEDS[i].w - 0.2, d: BEDS[i].d - 0.15 };
};
