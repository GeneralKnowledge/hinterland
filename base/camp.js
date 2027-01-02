// The camp of people who live in the wild: where things are round their fire, and what their work leaves standing there: the frame a kill hangs from, the
// beam for scraping hides, hides on frames, the wood pile. Everything is [x, z] in metres from the fire, turned with the camp; [x, z, yaw] says which way
// something faces, or how somebody stands at it (a body looks along (-sin yaw, -cos yaw)).
// Who does what there is in campday.js. works.js draws the fire, the shelters and the skins to sit on.
import { WOOD, EARTH, DAUB, STONE, BURNT } from './homes.js';
import { drum } from './homestead.js';
import { stick } from './goods.js';
import { hung } from './camptools.js';
import { hash } from './random.js';

const { sin, cos, max, min, hypot, atan2, PI, ceil } = Math;
// Where they sleep, [x, z, turned], in the order in which the shelters went up. site: which camp it is, from siteOf(): the first put theirs up where they
// liked it, the others where there was still room, and nobody moves house because one more has come.
export const siteOf = o => Math.round(o.x ?? 0) * 7 + Math.round(o.z ?? 0) * 13;
export const dens = (many, site = 0) => {
  const H = (i, k) => hash(site + i * 31, k, 866),
    sides = [0, 1, 2, 3, 4, 5].sort((p, q) => H(p, 1) - H(q, 1));
  return sides.slice(0, max(2, min(6, ceil(many / 2)))).map(q => {
    const a = 0.55 + q * 0.92 + 0.24 * H(q, 2),
      d = 9.8 + 1.8 * H(q, 3);
    return [sin(a) * d, cos(a) * d, a];
  });
};
// Where they drum.
export const DRUMS = [
  [0.9, 6.3],
  [-0.9, 6.6],
];
// At work outside the ring of shelters, on the side where the post stands and nobody sleeps.
export const AT = {
  kill: [-6.2, 13.6, 0.35], // the frame it hangs from, and which way that runs
  beam: [-1.6, 15.6, 0.2],
  pile: [4.4, 14.4, 0.4],
  // seats for whoever sews: two trunks
  trunks: [
    [0.9, 12.6, -0.15],
    [-3.2, 11.9, 0.35],
  ],
  frames: [
    [-10.2, 14.6, -0.7],
    [-9.2, 17.2, -0.35],
    [-6.4, 18.3, 0.05],
  ],
  skins: [2.2, 17, 0.1], // where water hangs
};
// Where somebody stands who works at one of them, d in front of its middle and u along it, looking at it.
export const by = ([x, z, a], d = 0.6, u = 0) => [
  x + cos(a) * u - sin(a) * d,
  z - sin(a) * u - cos(a) * d,
  a + PI,
];
// Somebody on a trunk, u along it, looking at the fire's side.
export const onTrunk = (k, u) => {
  const [x, z, a] = AT.trunks[k];
  return [x + cos(a) * u, z - sin(a) * u, a];
};
// The way from one place of the camp to another, round the fire and between the shelters: the points in between.
export function way([x0, z0], [x1, z1], many, site) {
  const l = [],
    r0 = hypot(x0, z0),
    r1 = hypot(x1, z1),
    ring = 8.6;
  if (r0 > ring !== r1 > ring) {
    // in or out: through the gap that is nearest to where the other end is
    const a = r0 > r1 ? atan2(x0, z0) : atan2(x1, z1),
      d = dens(many, site).map(([x, z]) => atan2(x, z)),
      s = [...d].sort((p, q) => p - q),
      gaps = s.map((p, i) => (i + 1 < s.length ? (p + s[i + 1]) / 2 : (p + s[0] + 2 * PI) / 2)),
      off = g => Math.abs(atan2(sin(g - a), cos(g - a))),
      g = gaps.sort((p, q) => off(p) - off(q))[0];
    const out = [sin(g) * 12.6, cos(g) * 12.6],
      into = [sin(g) * 8.2, cos(g) * 8.2];
    return r0 > r1
      ? [...way([x0, z0], out, many, site), out, into, ...way(into, [x1, z1], many, site)]
      : [...way([x0, z0], into, many, site), into, out, ...way(out, [x1, z1], many, site)];
  }
  const inner = r0 <= ring,
    keep = inner ? 3.7 : 12.9,
    dx = x1 - x0,
    dz = z1 - z0,
    q = dx * dx + dz * dz || 1,
    k = max(0, min(1, -(x0 * dx + z0 * dz) / q)),
    near = hypot(x0 + dx * k, z0 + dz * k);
  if (near >= keep - 0.3 || k <= 0.02 || k >= 0.98) return l;
  // round it, a stretch of an arc at a time
  const a0 = atan2(x0, z0);
  let turn = atan2(x1, z1) - a0;
  turn = atan2(sin(turn), cos(turn));
  if (Math.abs(turn) < 0.5) return l;
  const n = ceil(Math.abs(turn) / 0.6);
  for (let i = 1; i < n; i++)
    l.push([sin(a0 + (turn * i) / n) * (keep + 0.3), cos(a0 + (turn * i) / n) * (keep + 0.3)]);
  return l;
}

const w = { mat: WOOD, solid: false };
// The work of the camp as it stands at one moment. o: { kill: null | 'whole' | 'skinned', racks: [0 .. 1, how far each hide is on its way to leather],
// wood: 0 .. 4, how high the pile is, beam: whether a hide lies on it, skins: whether they keep hides at all }. pelt: from works.js.
export function yard(b, o, h, pelt) {
  const put =
    ([x, z, a]) =>
    (u, v, d) => [x + cos(a) * u + sin(a) * d, h(x, z) + v, z - sin(a) * u + cos(a) * d];
  let at = put(AT.kill);
  for (const s of [-1, 1]) {
    for (const d of [-0.5, 0.5]) stick(b, at(s * 1.25, -0.2, d), at(s * 1.2, 2.2, -d * 0.12), 0.045);
  }
  stick(b, at(-1.55, 2.0, 0), at(1.55, 2.0, 0), 0.04);
  if (o.kill) {
    const [x, , z] = at(0, 0, 0),
      a = AT.kill[2] + PI / 2,
      y = h(x, z) + 1.93,
      turn = ([p, q, r]) => [x + cos(a) * p + sin(a) * r, y + q, z - sin(a) * p + cos(a) * r];
    hung(
      new Proxy(b, {
        get: (t, k) =>
          k === 'hex' ? (c, m) => t.hex(c.map(turn), m) : typeof t[k] === 'function' ? t[k].bind(t) : t[k],
      }),
      { skinned: o.kill === 'skinned' },
    );
  }
  // the beam: a trunk on two legs, its low end away from whoever scrapes
  at = put(AT.beam);
  drum(b, at(0, 0.88, -0.45), at(0, 0.12, 1.15), 0.12, { ...w, thin: 0.9 }, 8);
  for (const s of [-1, 1]) stick(b, at(s * 0.05, 0.8, -0.25), at(s * 0.42, -0.15, -0.32), 0.045);
  if (o.beam) {
    // over it, its two sides hanging down
    const c = (u, t) => at(u * 0.55, 1.03 - 0.72 * t - 0.62 * u * u, -0.45 + 1.4 * t);
    for (const u of [-1, -0.45, 0.45])
      for (const t of [0, 0.5]) {
        const v = u === -0.45 ? 0.45 : u < 0 ? -0.45 : 1,
          l = [c(u, t), c(v, t), c(v, t + 0.5), c(u, t + 0.5)];
        b.hex([...l, ...l.map(p => [p[0], p[1] + 0.03, p[2]])], { mat: DAUB, solid: false, seed: 0.8 });
      }
  }
  for (const t of AT.trunks) {
    const q = put(t);
    drum(b, q(-1.25, 0.2, 0), q(1.25, 0.21, 0), 0.2, { ...w, thin: 0.9 }, 9);
  }
  // hides on frames of poles: pale when they are new, brown when they are done
  if (o.skins !== false)
    AT.frames.forEach((t, i) => {
      const k = o.racks?.[i],
        q = put(t);
      if (k === undefined && i > (o.racks?.length ?? 0)) return;
      for (const s of [-1, 1]) stick(b, q(s * 0.95, -0.2, 0.12), q(s * 0.86, 2.15, -0.1), 0.042);
      for (const v of [0.22, 2.0]) stick(b, q(-1.1, v, 0), q(1.1, v, 0), 0.035);
      if (k === undefined) return;
      pelt(b, (u, v, d) => q(u, 1.12 - v, d), 0.92, k < 0.34 ? DAUB : EARTH);
      for (const s of [-1, 1])
        for (const v of [0.45, 1.65])
          stick(b, q(s * 0.6, v, 0.02), q(s * 0.92, v + (v < 1 ? -0.1 : 0.1), 0.02), 0.008);
    });
  // the pile: sticks laid between four stakes
  at = put(AT.pile);
  for (const s of [-1, 1])
    for (const d of [-0.42, 0.42]) stick(b, at(s * 0.85, -0.2, d), at(s * 0.88, 1.25, d), 0.035);
  for (let i = 0; i < 6 + 13 * (o.wood ?? 0); i++) {
    const r = q => hash(i, q, 1972),
      y = 0.05 + 0.021 * i,
      d = (r(1) - 0.5) * 0.72;
    stick(b, at(-1.05 - 0.25 * r(2), y + 0.05 * r(3), d), at(1.0 + 0.3 * r(4), y + 0.05 * r(5), d + 0.1 * (r(6) - 0.5)), 0.022 + 0.022 * r(7), { ...w, seed: r(8) }); // prettier-ignore
  }
  // the block one splits on, and what lies round it
  at = put([AT.pile[0] + 1.9, AT.pile[1] + 0.9, 0.3]);
  drum(b, at(0, -0.1, 0), at(0, 0.45, 0), 0.24, w, 9);
  for (let i = 0; i < 7; i++) b.block(...at(1.6 * hash(i, 9, 1972) - 0.8, 0, 1.4 * hash(i, 10, 1972) - 0.7), 0.05, 0.025, 0.12, { mat: i % 3 ? WOOD : BURNT, yaw: i, solid: false }); // prettier-ignore
  // where the water hangs
  at = put(AT.skins);
  for (const s of [-1, 1]) stick(b, at(s * 0.7, -0.2, 0), at(s * 0.7, 1.45, 0), 0.04);
  stick(b, at(-0.95, 1.38, 0), at(0.95, 1.38, 0), 0.033);
  for (const u of [-0.35, 0.05, 0.4]) {
    stick(b, at(u, 1.36, 0), at(u, 1.15, 0), 0.008);
    drum(b, at(u, 1.17, 0), at(u, 0.82, 0), 0.085, { mat: EARTH, solid: false, thin: 1.25 }, 7);
  }
  b.block(...at(0, -0.05, 0.1), 0.4, 0.12, 0.34, { mat: STONE, yaw: 0.6, solid: false });
}
