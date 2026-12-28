// The small bridges: wherever a way through the forest crosses a brook, whoever goes there every day has laid something over it. What, depends on how many
// use the way and on what lies near: a trunk or two, planks on two beams, or slabs of stone on piers. No two are alike (base/spans.js).
// Where a trade road still has none (FORDS in roads.js) carts are carried through, until the traveller has built one (craft.js).
import { hash } from 'base/random.js';
import { setting as vale } from 'valley/js/folk.js';
import { fen, bogOf, shiresNear } from 'weald/js/shire.js';
import { sample, water } from './map.js';
import { FORDS } from './roads.js';

const off = ([ax, az], [bx, bz], x, z) => {
  const [vx, vz] = [bx - ax, bz - az],
    t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1)));
  return Math.hypot(x - ax - vx * t, z - az - vz * t);
};
const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  RAMP = 1.8,
  known = new Map();
// From one bank to the other near o: { x, z, yaw, long, y: the ground (or the bed) in its middle, top: how high the deck is above that }.
export function bank(o) {
  const { dx, dz } = o;
  let best = null;
  for (let s = -7; s <= 7; s += 0.5)
    for (let long = 5; long <= 16; long += 0.5) {
      const x = o.x + dx * s,
        z = o.z + dz * s,
        a = sample(x - (dx * long) / 2, z - (dz * long) / 2),
        b = sample(x + (dx * long) / 2, z + (dz * long) / 2),
        w = Math.max(water(x, z), water(o.x, o.z));
      if (Math.min(a, b) < w + 0.25) continue;
      const v = Math.abs(a - b) * 6 + long + 0.3 * Math.abs(s);
      if (!best || v < best.v) best = { v, x, z, long: long + 0.8, high: Math.max(a, b) + 0.08 };
    }
  best ??= { x: o.x, z: o.z, long: 2 * o.w + 6, high: water(o.x, o.z) + 0.5 };
  const y = sample(best.x, best.z);
  return { x: best.x, z: best.z, long: best.long, y, top: best.high - y, yaw: Math.atan2(dx, dz) };
}
function made({ at, use }) {
  const b = bank(at),
    k = hash(Math.round(at.x), Math.round(at.z), 2111);
  return {
    id: `span ${Math.round(at.x)},${Math.round(at.z)}`,
    kind: 'span',
    done: 1,
    open: true,
    ends: [-1, 1].map(e => [
      b.x + (Math.sin(b.yaw) * e * b.long) / 2,
      b.z + (Math.cos(b.yaw) * e * b.long) / 2,
    ]),
    ...b,
    wide: 1.5 + 0.9 * Math.min(1, use),
    sort: b.long < 12 && k < 0.3 ? 'slabs' : use < 0.65 || k > 0.8 ? 'trunks' : 'planks',
  };
}
// Boards from hummock to hummock through a wet hollow (`short` in weald/js/shire.js), as far as it is wet. Wide enough for one person, too narrow for a cart.
function planks(f) {
  const soft = f.short.map(q => fen(...q).e < f.r || water(...q) > sample(...q) - 0.1),
    wet = f.short.slice(Math.max(0, soft.indexOf(true) - 1), soft.lastIndexOf(true) + 2),
    x = (wet[0][0] + wet.at(-1)[0]) / 2,
    z = (wet[0][1] + wet.at(-1)[1]) / 2;
  return {
    id: 'boards ' + f.id,
    kind: 'span',
    sort: 'boards',
    done: 1,
    open: true,
    ends: [wet[0], wet.at(-1)],
    way: wet,
    x,
    z,
    y: sample(x, z),
    level: f.y + 0.2, // of the boards, where the ground is lower: the water rises by 14 cm after winter
    yaw: 0,
    long: Math.hypot(wet[0][0] - wet.at(-1)[0], wet[0][1] - wet.at(-1)[1]),
    wide: 0.55,
    top: 0,
  };
}
// The valley has one brook, and the road on the western bank goes over it.
let valley;
function overBrook() {
  if (valley) return valley;
  valley = [];
  for (const { way, crossing } of vale.roads) {
    if (crossing) continue;
    let a = null,
      b;
    for (let i = 1; i < way.length; i++)
      for (let k = 0; k < 14; k++) {
        const p = [0, 1].map(n => way[i - 1][n] + ((way[i][n] - way[i - 1][n]) * k) / 14);
        if (water(...p) < sample(...p) + 0.03) continue;
        a ??= p;
        b = p;
      }
    if (!a) continue;
    const w = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      at = {
        x: (a[0] + b[0]) / 2,
        z: (a[1] + b[1]) / 2,
        w: w / 2,
        dx: (b[0] - a[0]) / w,
        dz: (b[1] - a[1]) / w,
      };
    valley.push(made({ at, use: 1 }));
  }
  return valley;
}
// Those of one shire.
function laid(r) {
  let l = known.get(r.key);
  if (l) return l;
  if (known.size > 200) known.clear();
  l = [];
  for (const way of r.lines)
    for (const o of way.over ?? []) {
      const was = l.find(q => D(q.at, o) < 11);
      if (was) was.use = Math.max(was.use, way.use);
      else if (!FORDS.some(f => D(f, o) < 11)) l.push({ at: o, use: way.use });
    }
  l = l.map(made);
  const f = bogOf(r.i, r.j);
  if (f) l.push(planks(f));
  known.set(r.key, l);
  return l;
}
export const spansNear = (x, z, r) =>
  [overBrook(), ...shiresNear(x, z, r).map(laid)]
    .flat()
    .filter(b => Math.hypot(b.x - x, b.z - z) < r + b.long / 2);
// The ground of somebody who walks there: the deck, where there is one.
const CELL = 32;
let cx = NaN,
  cz = NaN,
  here = [];
export function deck(x, z, y) {
  const i = Math.floor(x / CELL),
    j = Math.floor(z / CELL);
  if (i !== cx || j !== cz) {
    here = spansNear((i + 0.5) * CELL, (j + 0.5) * CELL, CELL);
    cx = i;
    cz = j;
  }
  for (const b of here) {
    if (b.way) {
      if (y < b.level && b.way.some((q, i) => i && off(b.way[i - 1], q, x, z) < 0.6)) y = b.level;
      continue;
    }
    const c = Math.cos(b.yaw),
      s = Math.sin(b.yaw),
      u = (x - b.x) * c - (z - b.z) * s,
      v = Math.abs((x - b.x) * s + (z - b.z) * c) - b.long / 2;
    if (Math.abs(u) > b.wide / 2 + 0.5 || v > RAMP) continue;
    y = Math.max(y, b.y + b.top + 0.05 - (Math.max(0, v) / RAMP) * 0.8);
  }
  return y;
}
