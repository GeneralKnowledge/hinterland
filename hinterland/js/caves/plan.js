// Drawing up a cave: passages between named places, from which under.js has its rock and its ways, and what lies in it. No drawing here, and
// nothing of the game: only numbers, in metres from the cave's first mouth, x to the east, y up, z to the south.
import { Under } from 'base/under.js';
import { hash } from 'base/random.js';

export class Plan {
  constructor(seed) {
    Object.assign(this, {
      seed,
      nodes: {},
      links: [],
      parts: [],
      doors: [],
      drips: [],
      stream: [],
      pools: [],
    });
    this.places = []; // what others may ask for: { kind, at, ... }, see caves.js
  }
  // yaw: which way one looks going in, 0 along +z.
  door(id, x, y, z, yaw, w, tall) {
    const d = { id, x, y, z, yaw, w, tall, z0: 0 },
      s = Math.sin(yaw),
      c = Math.cos(yaw),
      out = [x - s * 4, y, z - c * 4],
      in1 = [x + s * 3, y, z + c * 3];
    this.doors.push(d);
    this.nodes[id] = [x, y, z];
    this.parts.push({ a: out, b: in1, w, h: tall, node: id });
    return this;
  }
  hall(id, x, y, z, w, h, d) {
    this.nodes[id] = [x, y, z];
    this.parts.push({ at: [x, y, z], w, h, d, node: id });
    return this;
  }
  spot(id, x, y, z) {
    this.nodes[id] = [x, y, z];
    return this;
  }
  // From one place to another by way of `by`: [[x, y, z, w, h], ...], w and h where they change. how: { w, h, box }.
  way(a, b, { w, h, box = false, by = [] }) {
    const pts = [this.nodes[a], ...by, this.nodes[b]],
      l = { a, b, w: 1e9, h: 1e9, pts: pts.map(p => p.slice(0, 3)) },
      long = pts.map((p, i) => (i ? Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1], p[2] - pts[i - 1][2]) : 0)); // prettier-ignore
    l.long = long.reduce((s, v) => s + v, 0);
    let s = 0,
      W = w,
      H = h;
    for (let i = 1; i < pts.length; i++) {
      const w1 = pts[i][3] ?? W,
        h1 = pts[i][4] ?? H,
        t = s;
      s += long[i] / l.long;
      this.parts.push({
        a: pts[i - 1].slice(0, 3),
        b: pts[i].slice(0, 3),
        w: W,
        h: H,
        w1,
        h1,
        box,
        link: [l, t, s],
      });
      l.w = Math.min(l.w, 2 * W, 2 * w1);
      l.h = Math.min(l.h, H, h1);
      W = w1;
      H = h1;
    }
    this.links.push(l);
    return this;
  }
  heap(x, y, z, r, h) {
    this.parts.push({ heap: [x, y, z], r, h });
    return this;
  }
  drip(x, y, z, r, n, size = 1) {
    this.drips.push({ at: [x, y, z], r, n, size });
    return this;
  }
  place(kind, x, y, z, more = {}) {
    this.places.push({ kind, at: [x, y, z], ...more });
    return this;
  }
  // The space itself. Made once, when somebody first comes near.
  get under() {
    if (!this.made && this.stream.length) {
      // the water runs in a bed of its own, and in curves
      const l = this.stream,
        fine = [];
      l.forEach((p, i) => {
        const q = l[i + 1];
        if (!q) return fine.push(p);
        const o = l[i - 1] ?? p,
          r = l[i + 2] ?? q,
          n = Math.max(2, Math.round(Math.hypot(q[0] - p[0], q[2] - p[2]) / 1.3));
        for (let k = 0; k < n; k++) {
          const t = k / n;
          fine.push(p.map((v, j) => (j === 0 || j === 2 ? 0.5 * (2 * v + (q[j] - o[j]) * t + (2 * o[j] - 5 * v + 4 * q[j] - r[j]) * t * t + (3 * v - o[j] - 3 * q[j] + r[j]) * t ** 3) : v + (q[j] - v) * t))); // prettier-ignore
        }
      });
      this.stream = fine;
      fine.forEach((p, i) => {
        const q = fine[i + 1];
        if (q) this.parts.push({ a: [p[0], p[1] - 0.22, p[2]], b: [q[0], q[1] - 0.22, q[2]], w: p[3], w1: q[3], h: 1.2, bed: true }); // prettier-ignore
      });
      for (const o of this.pools)
        this.parts.push({ a: [o.at[0] - 0.2, o.at[1] - (o.deep ?? 0.4), o.at[2]], b: [o.at[0] + 0.2, o.at[1] - (o.deep ?? 0.4), o.at[2]], w: o.r, h: 1.6, bed: true }); // prettier-ignore
    }
    return (this.made ??= new Under({ ...this, rough: this.rough ?? 1 }));
  }
}

// The one great cave of the valley, behind the cliff in its west wall, half way between Cinder and the ring in the wood. Rain sinks into the
// shelf of rock above and comes together under it. Once the stream left by the upper mouths; then the river cut the valley deeper, the
// stream found a way ten metres lower, and the old one was left dry. Now it goes down through a pool that nobody can follow it into, and only
// runs out of the lower mouth when it has rained for days.
//                  heights over the lower mouth
export const RIVER = { x: -553, y: 32.4, z: -755 };
export function oldRiver() {
  const p = new Plan(77);
  p.door('low', -2.6, 0, 0.2, -1.501, 1.9, 2.3)
    .door('high', 1.5, 10.8, 77.6, -1.319, 1.2, 2.4)
    .door('side', -11.6, 5.5, -49.2, -1.691, 0.95, 1.5);
  // the stream's level
  p.spot('fork', -20, 0.5, -3)
    .way('low', 'fork', { w: 1.9, h: 2.3, by: [[-9, 0.2, 2, 1.7, 2.6]] })
    .hall('sump', -25, -0.5, -13, 4.2, 3.4, 4.4)
    .way('fork', 'sump', { w: 1.5, h: 2.5 })
    .spot('bend', -41, 1.2, 2)
    .way('fork', 'bend', { w: 1.35, h: 4.2, box: true, by: [[-30, 0.8, 5, 1.2, 4.6]] })
    .hall('hall', -77, 2.6, 20, 14, 15, 17)
    .way('bend', 'hall', {
      w: 1.2,
      h: 4.6,
      box: true,
      by: [
        [-49, 1.6, 10, 1.1, 5],
        [-58, 2, 9, 1.6, 4],
        [-66, 2.4, 16, 2.2, 5],
      ],
    });
  // the old level: rounder, dry, with sand and clay on its floor
  p.heap(-69, 2.6, 33, 12, 7.1)
    .spot('ledge', -67, 9.6, 34)
    .way('hall', 'ledge', {
      w: 3,
      h: 8,
      by: [
        [-75.3, 2.4, 22.8, 3, 8],
        [-72.1, 6.4, 27.9, 3, 6],
        [-69.6, 9.6, 32, 2.6, 4.5],
      ],
    }) // prettier-ignore
    .hall('dome', -31, 9.6, 43, 7.5, 7, 6)
    .way('ledge', 'dome', {
      w: 2.2,
      h: 3.4,
      by: [
        [-57, 10.2, 41, 1.5, 2.6],
        [-46, 10, 38, 1.3, 2.2],
      ],
    })
    .way('dome', 'high', {
      w: 1.6,
      h: 2.8,
      by: [
        [-22, 10.4, 52, 0.75, 1.25],
        [-15, 10.6, 57, 1.5, 2.4],
        [-8, 10.7, 70, 1.3, 2.3],
      ],
    })
    .spot('over', -37, 10.4, 4)
    .way('dome', 'over', {
      w: 1.5,
      h: 2.5,
      by: [
        [-27, 10.2, 27, 1.6, 2.6],
        [-31, 10.5, 14, 1.2, 2.1],
      ],
    }) // prettier-ignore
    .hall('den', -30, 7.2, -36, 4.5, 3, 3.6)
    .way('over', 'den', {
      w: 1.3,
      h: 2.2,
      by: [
        [-41, 9.8, -9, 1.7, 2.6],
        [-37, 8.4, -24, 0.9, 1.6],
      ],
    })
    .way('den', 'side', { w: 1.1, h: 1.7, by: [[-20, 6.2, -46, 0.8, 1.3]] });
  // where people have stayed, out of sight of both mouths, with a crack over it that takes the smoke
  p.hall('camp', -52, 10.6, 54, 4.4, 2.9, 3.8).way('camp', 'dome', { w: 1.1, h: 1.9, by: [[-43, 10.4, 51, 0.8, 1.5]] }); // prettier-ignore
  // beyond the hall, on hands and knees, to where the drops have never been disturbed
  p.hall('white', -101, 4.4, 41, 8, 6.5, 7).way('hall', 'white', {
    w: 1.1,
    h: 1.8,
    by: [
      [-89, 3.4, 32, 0.75, 1.3],
      [-94, 4.2, 36, 0.8, 1.3],
    ],
  });
  // what lies in it: blocks that have come down, and in the camp what the last who slept there left
  p.boulders = [
    [-69, 5, 31, 10.5, 60, 1.5],
    [-84, 2.7, 28, 5, 12, 1.3],
    [-45, 1.4, 6, 2, 4, 0.6],
    [-31, 9.6, 46, 5, 9, 0.7],
    [-5, 0.1, 0, 1.4, 5, 0.4],
    [-40, 9.8, -12, 1.5, 5, 0.5],
    [-22, 0.2, -13, 2.4, 6, 0.6],
  ];
  p.camp = { at: [-52.5, 10.6, 54.5], yaw: 0.6 };
  p.bones = [[-32, 7.2, -37]];
  // and what only somebody small gets through: water's old side ways
  p.way('sump', 'den', { w: 0.45, h: 0.95, by: [[-31, 1.6, -21], [-29, 4.6, -28]] }) // prettier-ignore
    .way('bend', 'over', { w: 0.42, h: 0.95, by: [[-46, 4.2, -5], [-47, 8, 2, 0.4, 0.95]] }) // prettier-ignore
    .way('camp', 'ledge', { w: 0.4, h: 0.95, by: [[-59, 10.8, 49]] })
    .way('white', 'hall', { w: 0.4, h: 0.95, by: [[-104, 5.4, 27], [-95, 5, 17], [-90.5, 3, 18]] }); // prettier-ignore
  // two holes high in a wall, where somebody small can lie and look down on whoever comes in, each with its own way out behind
  p.hall('loft', -99, 9.2, 9, 1.7, 1.4, 1.7)
    .spot('loft hole', -89.5, 9.4, 13)
    .way('loft', 'loft hole', { w: 0.4, h: 0.95 })
    .way('loft', 'white', { w: 0.42, h: 0.95, by: [[-107, 8, 17], [-108, 6, 29]] }) // prettier-ignore
    .hall('attic', -53, 14, 64.5, 1.6, 1.3, 1.6)
    .spot('attic hole', -52.6, 12.5, 57)
    .way('attic', 'attic hole', { w: 0.4, h: 0.95 })
    .way('attic', 'ledge', { w: 0.42, h: 0.95, by: [[-61, 13.4, 60], [-66, 11.2, 47]] }); // prettier-ignore
  // water
  p.stream = [
    [-85, 2.5, 14, 1.3, 0.9],
    [-81, 2.47, 15.2, 1.1, 0.5],
    [-73, 2.42, 14, 0.9, 0.3],
    [-66, 2.25, 15.6, 0.8, 0.4],
    [-58, 1.88, 9.2, 0.8, 0.3],
    [-49, 1.48, 9.8, 0.65, 0.45],
    [-41, 1.06, 1.8, 0.7, 0.35],
    [-30, 0.66, 4.8, 0.7, 0.3],
    [-21, 0.36, -3, 0.9, 0.35],
    [-23.5, -0.3, -9, 1.0, 0.8],
    [-25, -0.62, -12, 1.2, 0.3],
  ];
  p.falls = [{ at: [-85, 2.45, 13.8], h: 13.4, w: 0.8 }];
  p.pools = [
    { at: [-26, -0.64, -14], r: 3.4, deep: 0.36 },
    { at: [-85, 2.5, 13.8], r: 2.6, deep: 0.4 },
    { at: [-103, 4.32, 43.5], r: 2.6 },
  ];
  p.drip(-80, 3, 27, 6, 26, 1.7)
    .drip(-71, 3, 11, 4, 9, 1.4)
    .drip(-101, 5, 41, 7, 90, 1.2)
    .drip(-33, 10, 44, 4.5, 22, 1)
    .drip(-41, 10, -8, 2, 10, 0.7)
    .drip(-27, 0, -12, 2.5, 8, 0.7)
    .drip(-14, 10.6, 58, 2, 6, 0.5);
  p.place('den', -31, 7.2, -36.5, { w: 4.5, dry: 0.8 })
    .place('camp', -52.5, 10.6, 54.5, { w: 4.4, dry: 1 })
    .place('cave', -31, 15, 43, { roof: true })
    .place('cave', -78, 16, 22, { roof: true })
    .place('nook', -99, 9.2, 9, { w: 1.7, dry: 0.9 })
    .place('nook', -53, 14, 64.5, { w: 1.6, dry: 1 })
    .place('lookout', -90.5, 9.4, 12.6, { w: 0.4, dry: 0.9 })
    .place('lookout', -52.6, 12.6, 58, { w: 0.4, dry: 1 })
    .place('water', -72, 2.7, 15)
    .place('mouth', -2.5, 0, 0, { dry: 0.3 })
    .place('mouth', 1, 10.8, 76, { dry: 0.9 });
  p.hash = (i, k) => hash(i, k, 77);
  return p;
}

// The other kinds, one plan for each spot: how wide and how high their mouths are, and how many of each hundred are of that kind.
//   shelter  a hard bed of rock over a soft one: a roof, and dry ground under it. Nobody goes in, there is no in
//   den      a hole a bear can use, and somebody on hands and knees
//   dry      a room or two that water left long ago. Where people stay
//   crack    for whoever is as tall as a child of two
export const KINDS = {
  river: { w: 1.9, tall: 2.3, share: 0 },
  shelter: { w: 2.6, tall: 2.3, share: 46 },
  den: { w: 0.62, tall: 1.22, share: 20 },
  dry: { w: 0.85, tall: 1.9, share: 14 },
  crack: { w: 0.4, tall: 0.95, share: 20 },
};
export function small(kind, yaw, seed) {
  const p = new Plan(seed),
    { w, tall } = KINDS[kind],
    h = i => hash(seed, i, 2208),
    s = Math.sin(yaw),
    c = Math.cos(yaw),
    at = (x, y, z) => [x * c + z * s, y, -x * s + z * c]; // z: how far in
  p.door('mouth', 0, 0, 0, yaw, w, tall);
  const side = h(1) < 0.5 ? -1 : 1;
  if (kind === 'den') {
    const l = 3.4 + 1.4 * h(2),
      e = at(side * (0.8 + h(3)), -0.15, l + 1);
    p.hall('den', ...e, 1.7 + 0.5 * h(4), 1.5 + 0.3 * h(5), 1.7 + 0.5 * h(6)).way('mouth', 'den', {
      w,
      h: tall,
    });
    p.place('den', ...e, { w: 1.8, dry: 0.9 });
    if (h(16) < 0.5) p.bones = [e];
  } else if (kind === 'crack') {
    const l = 7 + 6 * h(2),
      e = at(side * (2 + 3 * h(3)), 0.8 + 1.5 * h(7), l);
    p.hall('nook', ...e, 1.6 + h(4), 1.4 + 0.5 * h(5), 1.5 + h(6)).way('mouth', 'nook', { w, h: tall, by: [at(-side * 1.2, 0.5, l * 0.45)] }); // prettier-ignore
    p.place('nook', ...e, { w: 1.6, dry: 0.7 });
  } else {
    const l = 7 + 5 * h(2),
      e = at(side * (1 + 3 * h(3)), 0.3 + 0.6 * h(7), l),
      r = 2.8 + 1.8 * h(4);
    p.hall('room', ...e, r, 2.6 + 1.4 * h(5), 2.6 + 1.6 * h(6)).way('mouth', 'room', { w, h: tall, by: [[...at(-side * 0.8, 0.1, l * 0.4), 0.9, 1.8]] }); // prettier-ignore
    p.place('camp', ...e, { w: r, dry: 0.95 });
    p.boulders = [[...e, r * 0.9, 5, 0.5]];
    if (h(17) < 0.4)
      p.camp = { at: at(side * (1 + 3 * h(3)) + 0.4, 0.3 + 0.6 * h(7), l + 0.6), yaw: 6 * h(18) };
    if (h(8) < 0.55) {
      const q = at(side * (5 + 5 * h(9)), 0.6 + 2 * h(10), l + 5 + 5 * h(11));
      const t = (r + 0.4) / Math.hypot(q[0] - e[0], q[2] - e[2]); // level as far as the wall, and only then up
      p.hall('back', ...q, 2 + 2 * h(12), 2.2 + 2 * h(13), 2 + 2 * h(14)).way('room', 'back', { w: 0.8, h: 1.6, by: t < 0.7 ? [[e[0] + (q[0] - e[0]) * t, e[1] + 0.05, e[2] + (q[2] - e[2]) * t]] : [] }); // prettier-ignore
      p.drip(q[0], q[1] + 0.3, q[2], 2, 12 + Math.floor(12 * h(15)), 0.8);
      p.place('cave', q[0], q[1] + 2.2, q[2], { roof: true });
    }
  }
  p.place('mouth', ...at(0, 0, -1.5), { dry: 0.8 });
  return p;
}
