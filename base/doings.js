// What animals do with themselves: a few poses for each thing, laid over whatever fourlegs.js makes of them, and slid into and out of.
// An animal says `doing` (one of DOINGS), `did` (seconds since it began), `long` (how many it takes, if it ends) and `side` (1 to its right, -1 to its left).
// Lengths are in heights of its withers, angles in radians; forward is minus z. How each is really done, and by whom: base/ANIMALS.md.
const { sin, cos, max, min, abs, atan2, hypot, PI } = Math,
  soft = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, // prettier-ignore
  wave = (t, hz) => sin(t * hz * 2 * PI),
  hump = (a, b, x) => soft(a, (a + b) / 2, x) * soft(b, (a + b) / 2, x);
// x, z: the body moved; chest, rump: higher or lower; roll, wag, arch, hips, front: the back; low: the head lowered as well; neck, nape, head, tilt, look: the
// head; jaw; ears: turned out; back: laid back; tail: raised; sweep: to one side; lie: lying down; over: turned on its back; step: how much higher it lifts its feet;
// feet: right fore, left fore, right hind, left hind, each [aside, up, back, held there 0..1, rolled, folded at the wrist, blade swung]
const PARTS = ['x', 'z', 'chest', 'rump', 'roll', 'wag', 'arch', 'hips', 'front', 'low', 'neck', 'nape', 'head', 'tilt', 'look', 'jaw', 'ears', 'back', 'tail', 'sweep', 'lie', 'over', 'step']; // prettier-ignore
export const none = () => ({ ...Object.fromEntries(PARTS.map(k => [k, 0])), feet: [0, 1, 2, 3].map(() => [0, 0, 0, 0, 0, 0, 0]) }); // prettier-ignore
const at = (i, p) => { const l = []; l[i] = p; return l; }, // prettier-ignore
  down = (o, to = 1) => max(0, to - (o.low ?? 0)), // whoever moves it may have lowered its head already
  chews = t => ({ jaw: 0.13 * max(0, wave(t, 1.25)), tilt: 0.035 * wave(t + 0.12, 1.25) }),
  hind = side => (side > 0 ? 2 : 3),
  fore = side => (side > 0 ? 0 : 1);

// each: (t: seconds since it began, { o, side, soft: paws, not hooves, cat, long }) => what of the pose it changes
export const DOINGS = {
  // tearing off mouthfuls, now to one side and now to the other
  graze: (t, { o }) => ({ low: down(o), look: 0.26 * sin(t * 0.55) + 0.05 * sin(t * 1.9), head: 0.05 * max(0, wave(t, 0.9)) * soft(-0.3, 0.6, sin(t * 0.8)), jaw: 0.12 * max(0, wave(t, 1.5)), ears: 0.2 * sin(t * 0.7) }), // prettier-ignore
  browse: (t, { o }) => ({ low: -0.28 - (o.low ?? 0), nape: 0.1, head: 0.28 + 0.07 * max(0, wave(t, 0.7)), look: 0.2 * sin(t * 0.8), ...chews(t), z: -0.03 }), // prettier-ignore
  // hoofed animals suck with closed lips; dogs and cats lap, and go down in front for it
  drink: (t, { o, soft: paws, cat }) => ({ low: down(o), chest: paws ? -0.1 : -0.02, front: paws ? -0.05 : 0, head: paws ? 0.02 * wave(t, 2.6) : 0.018 * wave(t, 0.8), jaw: paws ? 0.12 + 0.1 * wave(t, cat ? 3.6 : 2.6) : 0.02, ears: 0.5 + 0.2 * sin(t * 1.1), back: 0.15 }), // prettier-ignore
  look: (t, { o, side }) => ({ low: -0.12 - 0.6 * (o.low ?? 0), look: o.look ? 0 : -side * 0.85, ears: -0.3 }),
  listen: (t, { o }) => ({ low: -0.17 - 0.8 * (o.low ?? 0), look: 0.12 * soft(0.8, 1.1, t) - 0.3 * soft(2.2, 2.5, t), ears: -0.5, back: -0.12, tilt: 0.06 * soft(1.2, 1.5, t) }), // prettier-ignore
  chew: t => chews(t),
  // the hind foot to the neck; dogs and cats sit down to it
  scratch: (t, { side, soft: paws, deep, end }) => {
    const e = soft(0.25, 0.7, t) * end(0.35),
      beat = wave(t, paws ? 5 : 3.6) * e;
    return { ...(paws ? SIT(0.85, deep) : {}), look: -side * (paws ? 0.55 : 1.35) * e, low: (paws ? 0.18 : 0.3) * e, tilt: -side * 0.45 * e, roll: -side * 0.1 * e + 0.015 * beat, arch: 0.12 * e, wag: side * 0.12 * e, feet: at(hind(side), [side * (0.09 + 0.02 * beat), (paws ? 0.72 : 0.56) + 0.05 * beat, (paws ? -0.7 : -0.62) + 0.045 * beat, e, -0.9, 0, 0]) }; // prettier-ignore
  },
  lick: (t, { side, end }) => {
    const e = soft(0, 0.6, t) * end(0.5);
    return { look: -side * 2.0 * e, low: (0.24 + 0.05 * wave(t, 1.1)) * e, head: 0.12 * wave(t, 1.1) * e, wag: side * 0.16 * e, roll: side * 0.05 * e, jaw: 0.1 * e };
  },
  // it begins at the head and runs back to the tail
  shake: (t, { end }) => {
    const e = d => soft(d, d + 0.15, t) * soft(1.35 + d, 0.85 + d, t) * end(0.2);
    return { tilt: 0.42 * wave(t, 4.6) * e(0), look: 0.1 * wave(t + 0.05, 4.6) * e(0), ears: 0.9 * wave(t + 0.04, 4.6) * e(0), low: 0.12 * e(0), roll: 0.15 * wave(t - 0.07, 4.6) * e(0.12), sweep: 0.5 * wave(t - 0.1, 4.6) * e(0.25), chest: -0.02 * e(0) }; // prettier-ignore
  },
  // down in front with the rump in the air, as dogs and cats do; a hoofed one leans forward and pushes a hind leg out behind
  stretch: (t, { side, soft: paws, long = 3.2 }) => {
    const e = soft(0, 0.8, t) * soft(long, long - 0.7, t);
    return paws
      ? { chest: -0.32 * e, rump: 0.02 * e, z: 0.1 * e, arch: -0.16 * e, front: 0.1 * e, neck: 0.35 * e, nape: 0.25 * e, jaw: 0.9 * hump(0.9, long - 0.5, t), back: 0.3 * e, tail: 0.25 * e, feet: [[0, 0, -0.17 * e, e, 0, 0, 0.3 * e], [0, 0, -0.17 * e, e, 0, 0, 0.3 * e], , ,] } // prettier-ignore
      : { chest: -0.03 * e, arch: -0.12 * e, neck: -0.15 * e, nape: -0.1 * e, head: 0.35 * e, z: -0.05 * e, tail: 0.3 * e, feet: at(hind(side), [0, 0.03 * e, 0.24 * e, e, -0.5 * e, 0, 0]) }; // prettier-ignore
  },
  yawn: (t, { long = 2.2 }) => {
    const e = hump(0, long, t);
    return { jaw: 1.05 * e, low: -0.16 * e, head: 0.22 * e, back: 0.45 * e, tilt: 0.08 * e };
  },
  sniff: (t, { o }) => ({ low: down(o, 0.93), look: 0.3 * sin(t * 1.1) + 0.12 * sin(t * 2.7), head: 0.03 * wave(t, 3.4), ears: -0.2, tail: 0.1 }), // prettier-ignore
  // scraping snow or earth away with one forefoot
  paw: (t, { o, side, end }) => {
    const e = soft(0, 0.3, t) * end(0.3),
      u = (t * 1.15) % 1,
      up = hump(0, 0.5, u),
      far = lerp(0.1, -0.2, soft(0.05, 0.42, u)) + 0.3 * soft(0.45, 0.95, u);
    return { low: max(0, 0.45 - (o.low ?? 0)) * e, chest: -0.015 * up * e, look: -side * 0.15 * e, feet: at(fore(side), [0, 0.13 * up * e, far * e, e, -0.4 * up, 0.9 * up * e, 0]) }; // prettier-ignore
  },
  // horns or antlers up and down on a trunk
  rub: (t, { o, side }) => ({ low: max(0, 0.42 - (o.low ?? 0)) + 0.13 * wave(t, 0.75), head: -0.38, look: -side * 0.1 + 0.1 * wave(t, 0.75), tilt: side * 0.22 * wave(t + 0.2, 0.75), chest: -0.03, z: -0.03 * wave(t, 0.75) }), // prettier-ignore
  // the nose to somebody: o.at says where
  nuzzle: (t, { o, H, tall }) => {
    const p = o.at,
      e = soft(0, 0.7, t);
    if (!p) return { low: 0.35 * e, look: 0.4 * e + 0.12 * wave(t, 0.5) };
    const c = cos(o.yaw), s = sin(o.yaw), X = p.x - o.x, Z = p.z - o.z, // prettier-ignore
      x = c * X - s * Z,
      z = s * X + c * Z,
      high = (p.y - o.y) / (o.size ?? 1);
    return { look: max(-1.9, min(1.9, atan2(-x, -z))) * e + 0.07 * wave(t, 0.55), low: (max(-0.2, min(1, (tall - high) / tall)) - (o.low ?? 0) + 0.04 * wave(t, 0.8)) * e, tilt: 0.16 * wave(t, 0.4) * e, ears: 0.3 * e, jaw: 0.05 * e, z: -0.04 * min(1, max(0, hypot(x, z) / H - 0.8)) * e }; // prettier-ignore
  },
  // under the mother, pushing upwards now and then for more
  suckle: t => {
    const butt = hump(0, 0.35, (t * 0.55) % 1);
    return { low: 0.12, neck: 0.12, nape: 0.35, head: 0.75 + 0.2 * butt, z: -0.07 * butt, chest: -0.05 + 0.03 * butt, front: -0.05, jaw: 0.08 + 0.05 * wave(t, 1.8), sweep: 0.7 * wave(t, 3.2), tail: 0.4 }; // prettier-ignore
  },
  sit: (t, { soft: paws, deep, end }) => (paws ? SIT(soft(0, 0.9, t) * end(0.7), deep) : { low: -0.05 }),
  // on its back, squirming from one side to the other
  roll: (t, { side, end }) => {
    const e = soft(0.6, 1.5, t) * end(1);
    return { lie: soft(0, 0.8, t) * end(0.3), over: side * (2.75 + 0.4 * wave(t, 0.7)) * e, arch: 0.12 * wave(t, 1.4) * e, look: 0.4 * wave(t, 0.7) * e, wag: 0.12 * wave(t + 0.2, 1.4) * e, jaw: 0.15 * e }; // prettier-ignore
  },
  liedown: (t, { long = 2.4 }) => ({ lie: min(1, t / long), low: 0.25 * hump(0, long, t) }),
  getup: (t, { long = 1.9 }) => ({ lie: max(0, 1 - t / long), neck: -0.3 * hump(0, long * 0.8, t) }),
  // through water: feet high, head and tail out of it
  wade: (t, { o }) => ({ step: 0.9, low: -0.08 - 0.5 * (o.low ?? 0), tail: 0.3, ears: -0.2 }),
  // a bear at the shallows: it waits with its head over the water, throws itself on what comes by, and lifts it out
  fish: (t, { o, long = 6 }) => {
    const u = t / long,
      dive = soft(0.6, 0.66, u) * soft(0.8, 0.72, u),
      has = soft(0.72, 0.8, u) * soft(1, 0.93, u);
    return { low: (0.55 - (o.low ?? 0)) * (1 - dive) * (1 - has) + dive * (1.05 - (o.low ?? 0)), look: 0.25 * sin(t * 0.9) * (1 - dive), chest: -0.16 * dive - 0.02, z: -0.14 * dive, jaw: 0.75 * dive * soft(0.74, 0.7, u) + 0.22 * has, ears: -0.3 * (1 - dive), tilt: 0.3 * wave(t, 3) * has * soft(0.92, 0.82, u), feet: dive > 0.02 ? [[0, 0.1 * dive * soft(0.68, 0.64, u), -0.16 * dive, dive, 0, 0, 0], [0, 0.1 * dive * soft(0.68, 0.64, u), -0.16 * dive, dive, 0, 0, 0], , ,] : [] }; // prettier-ignore
  },
  // low to the ground, the head level with the back, nothing moving that need not
  stalk: (t, { o }) => ({ chest: -0.13, rump: -0.08, low: 0.32 - 0.5 * (o.low ?? 0), head: 0.12, ears: -0.45, tail: -0.1, step: -0.25 }),
};
const lerp = (a, b, t) => a + (b - a) * t,
  // the rump on the ground (deep: how far down that is), the back steep, the forelegs straight
  SIT = (e, deep) => ({ rump: -deep * e, z: 0.05 * e, hips: 0.18 * e, arch: 0.06 * e, neck: 0.1 * e, tail: 0.5 * e, chest: 0.01 * e, feet: [[0, 0, 0.1 * e, 0, 0, 0, 0], [0, 0, 0.1 * e, 0, 0, 0, 0], [0.035 * e, 0, -0.17 * e, 0, 0, 0, 0], [-0.035 * e, 0, -0.17 * e, 0, 0, 0, 0]] }); // prettier-ignore
const rest = { pose: none(), still: false, held: false };
// S: what fourlegs.js keeps for each animal. Gives the pose at this moment, on its way from the last thing to this one.
export function doing(o, S, t, dt, rig) {
  const f = DOINGS[o.doing],
    a = S.act;
  if (!f && !a) return rest;
  const A = (S.act ??= { name: null, since: t, pose: none() });
  if (A.name !== (f ? o.doing : null)) Object.assign(A, { name: f ? o.doing : null, since: t, from: o.did === undefined ? t : null }); // prettier-ignore
  const began = o.did ?? t - A.from,
    long = o.long && o.long < 90 ? o.long : undefined,
    // each at its own pace, and no two in step, unless it has to be done by a certain time
    did = long ? began : began * S.own.tempo + (/graze|drink|chew|suckle|browse|sniff/.test(o.doing) ? (o.seed ?? 0) * 17 : 0),
    to = f
      ? f(did, { o, side: o.side ?? ((o.seed ?? 0) * 10) % 2 < 1 ? (o.side ?? 1) : -1, soft: rig.like !== 'hoof', cat: rig.H < 0.35, long, H: rig.H, tall: rig.nose[1], deep: rig.J.thigh0[1] / rig.H - 0.33, end: s => (long ? soft(long, long - s, did) : 1) }) // prettier-ignore
      : {},
    // slowly away from the last thing; once it is in it, exactly
    e = 1 - exp(-dt * (f ? lerp(4, 60, soft(0.1, 0.7, t - A.since)) : 5)),
    P = A.pose;
  let some = 0;
  for (const k of PARTS) {
    P[k] += ((to[k] ?? 0) - P[k]) * e;
    some += abs(P[k]);
  }
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 7; j++) {
      P.feet[i][j] += ((to.feet?.[i]?.[j] ?? 0) - P.feet[i][j]) * e;
      some += abs(P.feet[i][j]);
    }
  if (!f && some < 0.004) {
    S.act = null;
    return rest;
  }
  A.held = P.feet.some(q => q[3] > 0.05);
  return A;
}
const { exp } = Math;
