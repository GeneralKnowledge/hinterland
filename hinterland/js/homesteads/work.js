// What people of a homestead work with that stands where it is used: the floor corn is threshed on, the rick it comes from, the oven, and before
// every house a hand mill. How much lies about follows the season, as days.js has it. Where each of them stands is spots.js.
import { STONE, WOOD, STRAW, DAUB } from 'base/homes.js';
import { Mason } from 'base/blocks.js';
import { rick, rough } from 'base/handmade.js';
import { put, stick, sack } from 'base/goods.js';
import { oven } from 'base/oldways.js';
import { stacks } from 'base/fieldwork.js';
import { hash } from 'base/random.js';
import { turn } from '../steading.js';
import { spots, stand, way } from './spots.js';

const soft = { solid: false };
// changes when anything here does
export const sign = (o, homes, day) => `${stacks(day)}${homes.map(h => (h.built >= 1 ? h.i : '')).join('.')}`;
export function works(o, homes, day, g) {
  const b = new Mason(hash(o.k, 4, 1642)),
    y = (x, z) => g(o.x + x, o.z + z) - g(o.x, o.z);
  rough(b, hash(o.k, 5, 1642), q => draw(q, o, homes, day, y), 0.05);
  return b;
}
function draw(b, o, homes, day, y) {
  const s = spots(o),
    straw = stacks(day),
    at = (p, yaw = 0) => put(b, p[0] - o.x, y(p[0] - o.x, p[1] - o.z), p[1] - o.z, yaw);
  if (s.middle) {
    const [mx, mz] = [s.middle[0] - o.x, s.middle[1] - o.z],
      // lies as the ground does
      on = (x, z) => y(mx + x, mz + z) - y(mx, mz),
      f = at(s.middle),
      h = (i, q) => hash(o.k + i, q, 1645);
    // clay beaten flat, in pieces like slices of a cake, with boards on edge where the grain would jump off
    const rim = i => [2.5 * Math.sin(i * 0.5236), 2.5 * Math.cos(i * 0.5236)],
      up = ([x, z], e) => [x, on(x, z) + e, z];
    for (let i = 0; i < 12; i += 2) {
      const c = [[0, 0], rim(i), rim(i + 1), rim(i + 2)];
      f.hex([...c.map(p => up(p, -0.3)), ...c.map(p => up(p, 0.035))], { mat: DAUB, seed: 0.3, ...soft });
    }
    for (let i = 0; i < 12; i++) {
      const a = i * 0.5236 + 0.26;
      if (Math.abs(((a - s.floor[2] + 9.42) % 6.283) - 3.1416) < 0.7) continue; // open towards the green
      f.block(
        Math.sin(a) * 2.62,
        on(2.62 * Math.sin(a), 2.62 * Math.cos(a)) - 0.2,
        Math.cos(a) * 2.62,
        1.42,
        0.38 + 0.06 * h(i, 1),
        0.05,
        {
          mat: WOOD,
          yaw: a,
          ...soft,
        },
      );
    }
    if (straw)
      for (let i = 0; i < 80; i++) {
        const a = h(i, 2) * 6.283,
          r = 2.1 * Math.sqrt(h(i, 3));
        f.block(Math.sin(a) * r, on(r * Math.sin(a), r * Math.cos(a)) + 0.04 + 0.012 * (i % 4), Math.cos(a) * r, 0.62, 0.012, 0.022, { mat: STRAW, yaw: a * 3 + i, seed: h(i, 4), ...soft }); // prettier-ignore
      }
    const a = s.floor[2] + 2.5;
    if (straw > 1) sack(put(f, Math.sin(a) * 2.2, 0.03, Math.cos(a) * 2.2, a), 15);
  }
  if (s.rickAt) {
    const f = at(s.rickAt);
    // logs that keep it off the wet ground stay the whole year
    for (const e of [-0.8, 0, 0.8]) stick(f, [-1.3, 0.08, e], [1.3, 0.1, e * 0.9], 0.09);
    if (straw) rick(f, 0, 0.12, 0, 0.75 + 0.27 * straw, 0.9 + 0.55 * straw, hash(o.k, 6, 1642));
  }
  if (s.ovenAt) oven(at(s.ovenAt, s.ovenAt[2]), o.k % 97);
  for (const h of homes) {
    const p = o.plots[h.i];
    if (h.built < 1 || p.hall) continue;
    const q = turn(p, -p.w / 2 - 0.4, -p.d / 2 - 1.3 - 0.62);
    mill(at(q, p.yaw), hash(o.k, h.i, 1646));
  }
}
// A hand mill on a block of wood: the peg on the upper stone is where base/farmtools.js has the hand go round, 0.62 m high.
function mill(b, k) {
  for (let i = 0; i < 4; i++) b.block(0, -0.2, 0, 0.5, 0.58, 0.22, { mat: WOOD, yaw: i * 0.785, seed: k });
  for (let i = 0; i < 4; i++) {
    b.block(0, 0.38, 0, 0.56, 0.09, 0.24, { mat: STONE, yaw: i * 0.785 + 0.2, seed: 0.4, ...soft });
    b.block(0, 0.475, 0, 0.5, 0.075, 0.21, { mat: STONE, yaw: i * 0.785, seed: 0.7, ...soft });
  }
  stick(b, [-0.19, 0.54, 0], [-0.19, 0.66, 0], 0.014);
  b.block(0, 0.55, 0, 0.1, 0.02, 0.1, { mat: STRAW, ...soft });
  b.block(0.42, 0.0, 0.1, 0.26, 0.16, 0.26, { mat: WOOD, tx: 1.15, tz: 1.15, ...soft });
  b.block(0.42, 0.13, 0.1, 0.24, 0.04, 0.24, { mat: STRAW, tx: 0.8, tz: 0.8, ...soft });
}
// The ways that are walked here every day, for paths.js: [[id, points, how bare, how much wider than a path]].
export function trodden(o, homes) {
  const s = spots(o),
    l = [];
  for (const h of homes) {
    const { door } = s.plots[h.i],
      go = (k, to, share) => to && l.push([`${h.i} ${k}`, way(o, door, to), share]);
    go('well', s.well, 0.8);
    go('field', s.fields[h.i % (s.fields.length || 1)], 0.75);
    go('floor', s.barn ?? s.floor, 0.5);
    go('oven', s.oven, 0.45);
    go('washing', s.washing, 0.5);
    go('linen', s.linen, 0.35);
    go('dairy', s.dairy, 0.5);
  }
  // where they stand all day: the whole of the floor, and in front of the oven
  const patch = (k, p, r) => p && l.push([k, [[p[0] - 1.7, p[1]], [p[0] + 1.7, p[1]]], 1, r]); // prettier-ignore
  patch('threshing', s.middle, 1.7);
  patch('baking', s.oven, 0.4);
  // further apart than two points of a path may be without becoming one, for a way ends in the middle of these
  const along = (k, p, r) => p && l.push([k, [stand(p, [-2.4, 0]), stand(p, [2.4, 0])], 1, r]);
  along('washed', s.washing, 1.5);
  along('milked', s.dairy, 1.6);
  return l;
}
