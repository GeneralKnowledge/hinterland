// What animals do with themselves: a few poses for each thing, laid over whatever fourlegs.js makes of them, and slid into and out of.
// An animal says `doing` (one of DOINGS), `did` (seconds since it began), `long` (how many it takes, if it ends) and `side` (1 to its right, -1 to its left).
// Lengths are in heights of its withers, angles in radians; forward is minus z. How each is really done, and by whom: base/ANIMALS.md.
const { sin, cos, max, min, abs, atan2, hypot, PI } = Math,
  cap = (v, a, b) => max(a, min(b, v)),
  soft = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, // prettier-ignore
  wave = (t, hz) => sin(t * hz * 2 * PI),
  hump = (a, b, x) => soft(a, (a + b) / 2, x) * soft(b, (a + b) / 2, x);
// x, z: the body moved; chest, rump: higher or lower; roll, wag, arch, hips, front: the back; low: the head lowered as well; neck, nape, head, tilt, look: the
// head; jaw; ears: turned out; back: laid back; tail: raised; sweep: to one side; lie: lying down; over: turned on its back; step: how much higher it lifts its feet;
// feet: right fore, left fore, right hind, left hind, each [aside, up, back, held there 0..1, rolled, folded at the wrist, blade swung]
const PARTS = ['x', 'z', 'chest', 'rump', 'roll', 'wag', 'arch', 'hips', 'front', 'low', 'neck', 'nape', 'head', 'tilt', 'look', 'jaw', 'ears', 'back', 'tail', 'sweep', 'lie', 'over', 'step']; // prettier-ignore
export const none = () => ({ ...Object.fromEntries(PARTS.map(k => [k, 0])), feet: [0, 1, 2, 3].map(() => [0, 0, 0, 0, 0, 0, 0]) }); // prettier-ignore
const at = (i, p) => { const l = []; l[i] = p; return l; }, // prettier-ignore
  down = (lo, to = 1) => max(0, to - lo), // lo: how far whoever moves it has lowered its head already
  chews = t => ({ jaw: 0.13 * max(0, wave(t, 1.25)), tilt: 0.035 * wave(t + 0.12, 1.25) }),
  hind = side => (side > 0 ? 2 : 3),
  fore = side => (side > 0 ? 0 : 1);

// each: (t: seconds since it began, { o, side, soft: paws, not hooves, cat, long }) => what of the pose it changes
export const DOINGS = {
  // tearing off mouthfuls, now to one side and now to the other
  graze: (t, { o, lo }) => ({ low: down(lo), look: 0.26 * sin(t * 0.55) + 0.05 * sin(t * 1.9), head: 0.05 * max(0, wave(t, 0.9)) * soft(-0.3, 0.6, sin(t * 0.8)), jaw: 0.12 * max(0, wave(t, 1.5)), ears: 0.2 * sin(t * 0.7) }), // prettier-ignore
  browse: (t, { o, lo }) => ({ low: -0.28 - lo, nape: 0.1, head: 0.28 + 0.07 * max(0, wave(t, 0.7)), look: 0.2 * sin(t * 0.8), ...chews(t), z: -0.03 }), // prettier-ignore
  // hoofed animals suck with closed lips; dogs and cats lap, and go down in front for it
  drink: (t, { o, lo, soft: paws, cat }) => ({ low: down(lo), chest: paws ? -0.1 : -0.02, front: paws ? -0.05 : 0, head: paws ? 0.02 * wave(t, 2.6) : 0.018 * wave(t, 0.8), jaw: paws ? 0.12 + 0.1 * wave(t, cat ? 3.6 : 2.6) : 0.02, ears: 0.5 + 0.2 * sin(t * 1.1), back: 0.15 }), // prettier-ignore
  look: (t, { o, lo, side }) => ({ low: -0.12 - 0.6 * lo, look: o.look ? 0 : -side * 0.85, ears: -0.3 }),
  listen: (t, { o, lo }) => ({ low: -0.17 - 0.8 * lo, look: 0.12 * soft(0.8, 1.1, t) - 0.3 * soft(2.2, 2.5, t), ears: -0.5, back: -0.12, tilt: 0.06 * soft(1.2, 1.5, t) }), // prettier-ignore
  chew: t => chews(t),
  // the hind foot to the neck; dogs and cats sit down to it
  scratch: (t, { side, soft: paws, deep, end }) => {
    const e = soft(0.25, 0.7, t) * end(0.35),
      beat = wave(t, paws ? 5 : 3.6) * e;
    return { ...(paws ? SIT(0.85, deep) : {}), look: -side * (paws ? 0.55 : 1.35) * e, low: (paws ? 0.18 : 0.3) * e, tilt: -side * 0.45 * e, roll: -side * 0.1 * e + 0.015 * beat, arch: 0.12 * e, wag: side * 0.12 * e, feet: at(hind(side), [side * (0.09 + 0.02 * beat), (paws ? 0.72 : 0.56) + 0.05 * beat, (paws ? -0.7 : -0.62) + 0.045 * beat, e, -0.9, 0, 0]) }; // prettier-ignore
  },
  lick: (t, { side, end }) => {
    const e = soft(0, 0.6, t) * end(0.5);
    return {
      look: -side * 2.0 * e,
      low: (0.24 + 0.05 * wave(t, 1.1)) * e,
      head: 0.12 * wave(t, 1.1) * e,
      wag: side * 0.16 * e,
      roll: side * 0.05 * e,
      jaw: 0.1 * e,
    };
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
  sniff: (t, { o, lo }) => ({ low: down(lo, 0.93), look: 0.3 * sin(t * 1.1) + 0.12 * sin(t * 2.7), head: 0.03 * wave(t, 3.4), ears: -0.2, tail: 0.1 }), // prettier-ignore
  // scraping snow or earth away with one forefoot
  paw: (t, { o, lo, side, end }) => {
    const e = soft(0, 0.3, t) * end(0.3),
      u = (t * 1.15) % 1,
      up = hump(0, 0.5, u),
      far = lerp(0.1, -0.2, soft(0.05, 0.42, u)) + 0.3 * soft(0.45, 0.95, u);
    return { low: max(0, 0.45 - lo) * e, chest: -0.015 * up * e, look: -side * 0.15 * e, feet: at(fore(side), [0, 0.13 * up * e, far * e, e, -0.4 * up, 0.9 * up * e, 0]) }; // prettier-ignore
  },
  // horns or antlers up and down on a trunk
  rub: (t, { o, lo, side }) => ({ low: max(0, 0.42 - lo) + 0.13 * wave(t, 0.75), head: -0.38, look: -side * 0.1 + 0.1 * wave(t, 0.75), tilt: side * 0.22 * wave(t + 0.2, 0.75), chest: -0.03, z: -0.03 * wave(t, 0.75) }), // prettier-ignore
  // the nose to somebody: o.at says where
  nuzzle: (t, { o, lo, H, tall }) => {
    const p = o.at,
      e = soft(0, 0.7, t);
    if (!p) return { low: 0.35 * e, look: 0.4 * e + 0.12 * wave(t, 0.5) };
    const c = cos(o.yaw),
      s = sin(o.yaw),
      X = p.x - o.x,
      Z = p.z - o.z, // prettier-ignore
      x = c * X - s * Z,
      z = s * X + c * Z,
      high = (p.y - o.y) / (o.size ?? 1);
    return { look: max(-1.9, min(1.9, atan2(-x, -z))) * e + 0.07 * wave(t, 0.55), low: (max(-0.2, min(1, (tall - high) / tall)) - lo + 0.04 * wave(t, 0.8)) * e, tilt: 0.16 * wave(t, 0.4) * e, ears: 0.3 * e, jaw: 0.05 * e, z: -0.04 * min(1, max(0, hypot(x, z) / H - 0.8)) * e }; // prettier-ignore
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
  wade: (t, { o, lo }) => ({ step: 0.9, low: -0.08 - 0.5 * lo, tail: 0.3, ears: -0.2 }),
  // a bear at the shallows: it waits with its head over the water, throws itself on what comes by, and lifts it out
  fish: (t, { lo, long = 6 }) => {
    const u = t / long,
      dive = soft(0.6, 0.66, u) * soft(0.8, 0.72, u),
      has = soft(0.72, 0.8, u) * soft(1, 0.93, u);
    return { low: (0.55 - lo) * (1 - dive) * (1 - has) + dive * (1.05 - lo), look: 0.25 * sin(t * 0.9) * (1 - dive), chest: -0.16 * dive - 0.02, z: -0.14 * dive, jaw: 0.75 * dive * soft(0.74, 0.7, u) + 0.22 * has, ears: -0.3 * (1 - dive), tilt: 0.3 * wave(t, 3) * has * soft(0.92, 0.82, u), feet: dive > 0.02 ? [[0, 0.1 * dive * soft(0.68, 0.64, u), -0.16 * dive, dive, 0, 0, 0], [0, 0.1 * dive * soft(0.68, 0.64, u), -0.16 * dive, dive, 0, 0, 0], , ,] : [] }; // prettier-ignore
  },
  // low to the ground, the head level with the back, nothing moving that need not
  // Two that mean it (beastfight.js). Stiff on its legs, the lips up; o.turns: to which side it holds its head, -1 to 1; o.gives: it has had enough
  snarls: (t, { lo, side }) => ({ low: 0.1 - lo, nape: 0.12, head: -0.06 + 0.02 * wave(t, 9), jaw: 0.34 + 0.1 * wave(t, 7) + 0.25 * max(0, wave(t, 0.8)), back: 0.7, ears: 0.4, chest: -0.05, rump: 0.02, z: -0.04 + 0.012 * wave(t, 5), arch: 0.07, tail: 0.35, sweep: 0.12 * wave(t, 2.2), look: 0.06 * sin(t * 2.3) }), // prettier-ignore
  // up on its hind legs against the other one, its forelegs round it, its mouth now on this side of the neck and now on that
  grapples: (t, { o }) => {
    const s = o.turns ?? 0,
      p = i => [0.03 + 0.03 * wave(t + 0.3 * i, 1.7), 0.62 + 0.1 * wave(t + 0.4 * i, 1.9), -0.34 + 0.07 * wave(t + 0.27 * i, 2.3), 1, -0.4, 0.5, 0]; // prettier-ignore
    return { look: -0.75 * s, tilt: 0.5 * s, neck: 0.12 + 0.12 * wave(t, 1.3), nape: 0.2, head: 0.1 + 0.16 * wave(t, 2.1), jaw: 0.55 + 0.45 * wave(t, 2.7), ears: 0.5, back: 0.8, roll: 0.12 * s, wag: 0.1 * wave(t, 1.1), tail: 0.2, sweep: 0.35 * wave(t, 1.6), feet: [p(0), p(1), , ,] }; // prettier-ignore
  },
  // it has the other one by the neck and does not let go
  shakes: (t, { side, lo }) => {
    const e = soft(0.1, 0.35, t) * (0.45 + 0.55 * soft(-0.2, 0.5, wave(t, 0.55)));
    return { low: 0.48 - lo, look: -side * 0.15 + 0.42 * wave(t, 3.7) * e, tilt: side * 0.35 + 0.4 * wave(t + 0.06, 3.7) * e, jaw: 0.3, ears: 0.6, back: 0.9, chest: -0.09, rump: 0.02, z: 0.06, arch: 0.08, wag: 0.09 * wave(t - 0.05, 3.7) * e, tail: 0.3, sweep: 0.3 * wave(t, 1.8), step: 0.2 }; // prettier-ignore
  },
  heldby: (t, { side, lo }) => ({ low: 0.34 - lo + 0.08 * wave(t, 1.9), look: side * 0.8 + 0.18 * wave(t, 2.9), tilt: side * 0.55, jaw: 0.6 + 0.35 * wave(t, 2.4), ears: 0.8, back: 1, chest: -0.14, rump: 0.03 * wave(t, 1.4), z: 0.12 + 0.03 * wave(t, 2.9), roll: side * 0.16, wag: side * 0.16 + 0.1 * wave(t, 1.5), tail: -0.2, step: 0.3 }), // prettier-ignore
  standsover: (t, { side, lo }) => ({ low: 0.74 - lo + 0.05 * wave(t, 2.2), look: side * 0.2 + 0.24 * wave(t, 3.1) * soft(-0.2, 0.5, wave(t, 0.5)), tilt: side * 0.25, jaw: 0.32, ears: 0.6, back: 0.9, chest: -0.08, arch: 0.1, tail: 0.35, sweep: 0.3 * wave(t, 1.4) }), // prettier-ignore
  // on its back under the other one: it fights with its feet, or no longer
  pinned: (t, { side, o }) => {
    const e = soft(0, 0.45, t),
      w = 1 - 0.85 * (o.gives ?? 0);
    return { lie: soft(0, 0.3, t), over: side * (2.45 + 0.2 * w * wave(t, 1.3)) * e, look: 0.3 * w * wave(t, 1.9), neck: -0.75 * e, nape: -0.7 * e, head: -0.35 * e, jaw: 0.15 + 0.45 * w * max(0, wave(t, 2.1)), back: 1, ears: 0.8, arch: 0.1 * w * wave(t, 1.1), wag: 0.12 * w * wave(t, 1.6), tail: -0.6, sweep: 0.2 * wave(t, 1.2) }; // prettier-ignore
  },
  stiffens: (t, { lo }) => ({ low: -0.14 - lo, head: 0.06, jaw: 0.3 + 0.12 * wave(t, 2.6), ears: -0.2, tail: 0.5, sweep: 0.2 * wave(t, 1.6), chest: 0.01 }), // prettier-ignore
  cowers: (t, { side, lo }) => ({ low: 0.3 - lo, look: side * 0.5, rump: -0.17, chest: -0.1, arch: 0.2, ears: 0.8, back: 1, tail: -0.9, z: 0.05, chew: 0, tilt: side * 0.12, wag: 0.01 * wave(t, 8) }), // prettier-ignore
  stalk: (t, { o, lo }) => ({
    chest: -0.13,
    rump: -0.08,
    low: 0.32 - 0.5 * lo,
    head: 0.12,
    ears: -0.45,
    tail: -0.1,
    step: -0.25,
  }),
};
const lerp = (a, b, t) => a + (b - a) * t,
  // the rump on the ground (deep: how far down that is), the back steep, the forelegs straight
  SIT = (e, deep) => ({ rump: -deep * e, z: 0.05 * e, hips: 0.18 * e, arch: 0.06 * e, neck: 0.1 * e, tail: 0.5 * e, chest: 0.01 * e, feet: [[0, 0, 0.1 * e, 0, 0, 0, 0], [0, 0, 0.1 * e, 0, 0, 0, 0], [0.035 * e, 0, -0.17 * e, 0, 0, 0, 0], [-0.035 * e, 0, -0.17 * e, 0, 0, 0, 0]] }); // prettier-ignore
const kept = () => ({ was: {}, off: {}, vel: {} });
const rest = { pose: none(), still: false, held: false };
// S: what fourlegs.js keeps for each animal. Gives the pose at this moment, on its way from the last thing to this one.
export function doing(o, S, t, dt, rig) {
  const f = DOINGS[o.doing],
    a = S.act;
  if (!f && !a) return rest;
  const A = (S.act ??= { name: null, since: t, pose: none(), mem: kept(), legs: [0, 1, 2, 3].map(kept) });
  // something else, or the same from the beginning
  if (A.name !== (f ? o.doing : null) || o.did < A.did - 0.3) Object.assign(A, { name: f ? o.doing : null, since: t, from: o.did === undefined ? t : null }); // prettier-ignore
  A.did = o.did;
  let some = 0;
  const began = o.did ?? t - A.from,
    long = o.long && o.long < 90 ? o.long : undefined,
    // each at its own pace, and no two in step, unless it has to be done by a certain time
    did = long
      ? began
      : began * S.own.tempo + (/graze|drink|chew|suckle|browse|sniff/.test(o.doing) ? (o.seed ?? 0) * 17 : 0),
    to = f
      ? f(did, { o, lo: S.low, side: o.side ?? ((o.seed ?? 0) * 10) % 2 < 1 ? (o.side ?? 1) : -1, soft: rig.like !== 'hoof', cat: rig.H < 0.35, long, H: rig.H, tall: rig.nose[1], deep: rig.J.thigh0[1] / rig.H - 0.33, end: s => (long ? soft(long, long - s, did) : 1) }) // prettier-ignore
      : {},
    P = A.pose,
    first = A.since === t,
    // What it was at and how fast that went is not given up at once: the difference to the new thing dies away, without a jolt (inertialisation, Bollo 2018).
    w = 4.1 * min(1.5, S.own.tempo / sqrt(sqrt(rig.H * (o.size ?? 1)))),
    since = max(0, t - A.since),
    fades = exp(-w * since),
    each = (q, k, m, goal) => {
      const old = q[k];
      if (first) {
        m.off[k] = old - goal;
        m.vel[k] = dt > 0 ? cap((old - (m.was[k] ?? old)) / dt, -6, 6) : 0;
      }
      m.was[k] = old;
      q[k] = goal + (m.off[k] + (m.vel[k] + w * m.off[k]) * since) * fades;
      some += abs(q[k]);
    };
  for (const k of PARTS) each(P, k, A.mem, to[k] ?? 0);
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 7; j++) each(P.feet[i], j, A.legs[i], to.feet?.[i]?.[j] ?? 0);
  if (!f && some < 0.004 && since > 0.2) {
    S.act = null;
    return rest;
  }
  A.held = P.feet.some(q => q[3] > 0.05);
  return A;
}
const { exp, sqrt } = Math;
