// Draws what yard.js and bounds.js say stands where: the walls and hedges of a hamlet, its gates, and the barns, sheds and tools of its people.
import { Mason } from 'base/blocks.js';
import { bound, posts, runs, KINDS } from 'base/bounds.js';
import { barn, shed, skeps, midden, harrow, ladder, coop, barrow } from 'base/barns.js';
import { trough } from 'base/furniture.js';
import { put } from 'base/goods.js';
import { rick, rough } from 'base/handmade.js';
import { stacks } from 'base/fieldwork.js';
import { hash } from 'base/random.js';
import { BARN, yards } from './yard.js';
import { grown } from './bounds.js';

// The stretches one of them has to keep: id as in yards(o). alive(id): whether anybody uses that ground. Empty where nobody does and no neighbour needs it.
export const kept = (o, id, alive) =>
  yards(o).pieces.filter(p => p.by === id && (alive(id) || p.near.some(alive)));
// at: { x, z } the middle of its frame; g(x, z): the ground there, from the frame's own height up. Returns { b, green }.
export function walls(o, id, at, g, { years, means, alive }) {
  const b = new Mason(hash(o.k, 3, 1637)),
    greens = [],
    own = kept(o, id, alive);
  for (const p of own) {
    const l = p.pts.map(q => [q[0] - at.x, q[1] - at.z]),
      trees = p.trees.map(t => ({ ...t, x: t.x - at.x, z: t.z - at.z }));
    const green = bound(b, l, g, { ...p, years, means, trees, bald: o.dry, high: id[0] === 'c' ? 1.2 : 1.1 });
    if (green) greens.push(green);
  }
  const c = cell(o, id),
    on = c?.gate && alive(id) && hung(o, id);
  if (on) posts(b, c.gate.x - at.x, c.gate.z - at.z, c.gate.yaw, c.gate.w, g, { seed: hash(o.k, 4, 1637), on, bald: o.dry }); // prettier-ignore
  return { b, greens };
}
export const cell = (o, id) => {
  const g = grown(o);
  return id[0] === 'c' ? g.closes[+id.slice(1)] : id[0] === 'f' ? g.fields[+id.slice(1)] : g.crofts[+id];
};
// What the gate of a place hangs on, or null if its wall does not come up to the gate on either side.
export function hung(o, id) {
  const { gate } = cell(o, id),
    ends = yards(o)
      .pieces.filter(p => p.by === id)
      .flatMap(p => {
        const l = runs(p.pts, p);
        return [[p.pts[0], l[0]], [p.pts.at(-1), l.at(-1)]].filter(([q, r]) => Math.hypot(q[0] - gate.x, q[1] - gate.z) < gate.w / 2 + 0.3 && KINDS.includes(r.kind)).map(e => e[1].kind); // prettier-ignore
      });
  if (!ends.length) return id[0] === 'c' ? 'wood' : null;
  return ends.includes('wall') ? 'stone' : ends.includes('stumps') || ends.includes('trees') ? 'stump' : 'wood'; // prettier-ignore
}

// What a family has put up in its yard. h: the family; how: { seed, years, means }; day: for how much hay there is. Which of it they have follows from how
// well they are doing: everybody has a shed and a dung heap; a barn takes a plough or a cart to be worth it.
export const has = (o, i, h) => {
  const Y = yards(o).crofts[i],
    p = o.plots[i],
    r = q => hash(o.k + 11 * i, q, 1638),
    rich = p.hall ? 9 : (h.has?.length ?? 0);
  return {
    barn: !!Y.barn && (p.hall || (!o.estate && (rich >= 2 || h.has?.includes('plough') || r(1) < 0.3))),
    shed: !!Y.shed,
    dung: !!Y.dung,
    rick: !!Y.rick && !o.estate,
    bees: !!Y.bees && r(2) < 0.45,
    coop: !!Y.coop && r(3) < 0.75,
  };
};
export function buildings(o, i, h, g, { seed, years, means }, day) {
  const b = new Mason(seed),
    p = o.plots[i],
    Y = yards(o).crofts[i],
    on = has(o, i, h),
    r = q => hash(o.k + 11 * i, q, 1639),
    full = stacks(day),
    // a frame there, and the ground in it
    at = q => {
      const x = q.x - p.x,
        z = q.z - p.z,
        y = g(x, z),
        [c, s] = [Math.cos(q.yaw), Math.sin(q.yaw)];
      return [put(b, x, y, z, q.yaw), (u, v) => g(x + u * c + v * s, z - u * s + v * c) - y];
    };
  rough(b, seed, () => {
    if (on.barn) {
      const [m, G] = at(Y.barn),
        k = p.hall ? 1.2 : 1;
      barn(m, { w: BARN.w * k, d: BARN.d * k, seed: r(1), years, means, full: full / 3, stone: o.dry }, G);
      const X = (BARN.w * k) / 2 + 0.45;
      if (r(2) < 0.6) harrow(put(m, X, G(X, 0.6), 0.6, 1.5708));
      if (r(3) < 0.5) ladder(put(m, -X + 0.1, G(-X, 0), 0.2, 1.5708), 2.3);
    }
    if (on.shed) {
      const [m, G] = at(Y.shed);
      shed(put(m, 0, 0, 1), { seed: r(4), years, means }, (u, v) => G(u, v + 1));
    }
    if (on.dung) midden(at(Y.dung)[0], 1, r(5));
    if (on.rick && full) {
      const [m] = at(Y.rick);
      rick(m, 0, 0, 0, 1.25, 1.1 + 0.45 * full, r(6));
    }
    if (on.bees) skeps(at(Y.bees)[0], 2 + Math.floor(2 * r(7)), r(8));
    if (on.coop) coop(at(Y.coop)[0], r(9));
    else if (Y.coop && r(10) < 0.5) barrow(at(Y.coop)[0], r(11));
  });
  return b;
}
// The shelter and the water in a close.
export function pasture(o, i, at, g) {
  const b = new Mason(hash(o.k, 40 + i, 1637)),
    { shed: S, trough: T } = yards(o).closes[i],
    r = q => hash(o.k + i, q, 1640);
  rough(b, r(1), () => {
    if (S) {
      const x = S.x - at.x,
        z = S.z - at.z,
        y = g(x, z),
        [c, s] = [Math.cos(S.yaw), Math.sin(S.yaw)];
      // where two trees hold it up it has no posts of its own on that side, and the hedge or rails between them are its back
      shed(put(b, x, y, z, S.yaw), { w: S.w, d: 2.3, seed: r(2), years: 0.7, means: 0.3, beasts: true, posts: !S.trees, high: 2.3 }, (u, v) => g(x + u * c + v * s, z - u * s + v * c) - y); // prettier-ignore
    }
    if (T) {
      const x = T.x - at.x,
        z = T.z - at.z;
      trough(put(b, x, g(x, z), z, T.yaw), 1.7, Math.floor(99 * r(3)), 0.55, 0.45);
    }
  });
  return b;
}
