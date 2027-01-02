// One kind, many shapes: a greyhound, a mastiff and whatever comes of the two are the same skin over the same bones, and every bone is drawn out or thickened in its
// own way. So a breed costs no skin of its own and no picture of its own, and whatever stands between two breeds is a body as good as either.
//
//   coded({ legs, muzzle, ears, tail, chest, heavy, hair })   each from -1 to 1, and 0 for the kind as it was drawn: the short word an animal carries as `shape`
//   shaped(rig, word)                                   that rig (quadrupeds.js) with its joints where they then are, which is all fourlegs.js needs to walk it, and for the skin
//     S: what is done to each bone's piece of skin, before it is turned: [aside, up, up with along, along], and at: where its joint then is, seen from there
//     turn: bones that stand otherwise than they were drawn (an ear that hangs, or stands up)
//
//   legs: short or long      muzzle: short and deep, or long and narrow      ears: long and hanging, small and laid back, upright      tail: short and up, or long and low
//   chest: a level belly, or a deep breast and a drawn-up loin      heavy: thin bones and a fine head, or thick ones, a thick neck and a broad head
//   hair: up to 0 as it was drawn, then a fringe here and there, and at 1 as shaggy as it gets
// A kind that differs less than dogs do says so: varies: { legs: 0.5 ... } in menagerie.js.
// It always stands as high at the withers as before (that is what `size` is for), and with the soles of its feet on the ground.
import { AT } from './rig.js';

const { min, max, round, hypot, sin, cos } = Math,
  PARTS = ['legs', 'muzzle', 'ears', 'tail', 'chest', 'heavy', 'hair'],
  soft = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, // prettier-ignore
  // how much of it where it is less, and where it is more, than ordinary
  by = (v, less, more) => 1 + v * (v < 0 ? less : more);
export const coded = o => PARTS.map(k => round(17 * (1 + max(-1, min(1, o[k] ?? 0)))).toString(36)).join('');
export const decoded = w => Object.fromEntries(PARTS.map((k, i) => [k, parseInt(w[i] ?? 'h', 36) / 17 - 1]));

// along: how much longer in the direction a to b; thick: how much thicker across it; side: and to the sides
const drawn = (a, b, along, thick, side = thick) => {
    const l = hypot(b[1] - a[1], b[2] - a[2]) || 1,
      y = (b[1] - a[1]) / l,
      z = (b[2] - a[2]) / l,
      k = along - thick;
    return [side, thick + k * y * y, k * y * z, thick + k * z * z];
  },
  over = ([x, a, b, c], [p, q, r]) => [x * p, a * q + b * r, b * q + c * r],
  plus = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  less = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

export function shaped(rig, word) {
  const { J, H } = rig,
    { varies } = rig,
    { legs, muzzle, ears, tail, chest, heavy, hair } = Object.fromEntries(Object.entries(decoded(word)).map(([k, v]) => [k, v * (varies?.[k] ?? 1)])), // prettier-ignore
    S = {},
    N = {},
    hang = (b, of) => (N[b] = plus(N[of], over(S[of], less(J[b], J[of]))));
  // ---- the trunk, from the back down: the breast deepens, the loin is drawn up
  const fur = soft(0.06, 0.85, hair), // there is more of a shaggy one than there is under it
    wide = by(heavy, 0.1, 0.14) * (1 + 0.1 * fur);
  S.chest = [wide, by(chest, 0.1, 0.17) * by(heavy, 0.03, 0.08), 0, 1];
  S.loin = [
    wide * by(chest, -0.05, -0.12),
    by(chest, -0.1, -0.2) * by(heavy, 0.03, 0.1),
    0,
    by(legs, -0.06, 0.03),
  ];
  S.pelvis = [wide * by(chest, 0, -0.03), by(chest, -0.05, -0.1) * by(heavy, 0.03, 0.06), 0, 1];
  // ---- legs: how long is asked of the forelegs, and the hind ones are as long as it takes
  const bone = by(heavy, 0.24, 0.38) * by(legs, -0.06, -0.1),
    foot = by(heavy, 0.28, 0.3),
    long = by(legs, 0.34, 0.15),
    FORE = ['blade', 'arm', 'fore', 'cannon', 'hoof'],
    HIND = ['thigh', 'shin', 'shank', 'toe'],
    leg = (ns, i, along) =>
      ns.forEach((b, j) => {
        const last = j === ns.length - 1,
          flesh = (bone + wide) / 2; // the upper part is muscle
        S[b + i] = last ? [foot, foot, 0, foot] : drawn(J[b + i], J[ns[j + 1] + i], along, j < (ns === FORE ? 2 : 1) ? flesh : bone); // prettier-ignore
      });
  leg(FORE, 0, long);
  const top = foot * J.hoof0[1] + long * (J.blade0[1] - J.hoof0[1]);
  N.chest = less([0, top, J.blade0[2]], over(S.chest, less(J.blade0, J.chest)));
  N.chest[0] = 0;
  N.loin = less(N.chest, over(S.loin, less(J.chest, J.loin)));
  // the back of a runner is bent like a bow
  N.loin[1] += 0.03 * H * max(0, chest);
  hang('pelvis', 'loin');
  N.pelvis[1] -= 0.012 * H * max(0, chest);
  hang('thigh0', 'pelvis');
  const back = (N.thigh0[1] - foot * J.toe0[1]) / (J.thigh0[1] - J.toe0[1]);
  for (const i of [0, 1]) {
    leg(FORE, i, long);
    leg(HIND, i, back);
    hang('blade' + i, 'chest');
    hang('thigh' + i, 'pelvis');
    for (const ns of [FORE, HIND]) {
      for (let j = 1; j < ns.length; j++) hang(ns[j] + i, ns[j - 1] + i);
      const tip = (ns === FORE ? 'tipF' : 'tipH') + i;
      N[tip] = plus(N[ns.at(-1) + i], over(S[ns.at(-1) + i], less(J[tip], J[ns.at(-1) + i])));
    }
  }
  // ---- neck and head
  const thick = by(heavy, 0.17, 0.42) * (1 + 0.2 * fur),
    neck = by(legs, 0.2, 0.12) * by(heavy, -0.06, -0.08),
    head = by(heavy, 0.06, 0.24),
    skull = head * by(heavy, 0.12, 0.2) * by(muzzle, -0.06, -0.06);
  S.neck = drawn(J.neck, J.nape, neck, thick);
  S.nape = drawn(J.nape, J.head, neck, thick);
  S.head = [skull, head, 0, head];
  hang('neck', 'chest');
  hang('nape', 'neck');
  hang('head', 'nape');
  hang('snout', 'head');
  hang('jaw', 'head');
  const far = head * by(muzzle, 0.55, 0.3),
    deep = head * by(muzzle, -0.14, -0.16) * by(heavy, 0.04, 0.08),
    broad = skull * by(muzzle, -0.24, -0.14);
  S.snout = drawn(J.snout, rig.nose, far, deep, broad);
  // the jaw ends where the muzzle ends
  const reach = b => hypot(rig.nose[1] - J[b][1], rig.nose[2] - J[b][2]),
    end = (reach('snout') * far + (reach('jaw') - reach('snout')) * head) / reach('jaw');
  S.jaw = drawn(J.jaw, plus(J.jaw, less(rig.nose, J.snout)), end, deep, broad);
  // ---- ears: 0 as they were drawn, then small and laid back, and at last standing up
  const ear = ears < 0 ? 1 - 0.8 * ears : 1 - 0.34 * soft(0, 0.5, ears) + 0.3 * soft(0.6, 1, ears),
    up = 2.35 * soft(0.35, 0.95, ears),
    laid = 0.9 * soft(0.05, 0.45, ears) * (1 - soft(0.5, 0.8, ears)),
    turn = {};
  for (const [i, s] of [
    [0, 1],
    [1, -1],
  ]) {
    // prettier-ignore
    S['ear' + i] = [ear * head, ear * head, 0, ear * head];
    hang('ear' + i, 'head');
    if (!rig.pricked && (up || laid)) turn['ear' + i] = quat([-laid, 0, s * up]);
  }
  // ---- tail
  const l = by(tail, 0.45, 0.25),
    t = by(heavy, 0.16, 0.2) * by(tail, -0.1, -0.22) * (1 + 0.7 * fur);
  S.tail = drawn(J.tail, J.tail2, l, t);
  S.tail2 = drawn(J.tail2, J.tail3, l, t);
  S.tail3 = S.tail2;
  hang('tail', 'pelvis');
  hang('tail2', 'tail');
  hang('tail3', 'tail2');
  // ---- all of it again as high as it was
  const withers = N.chest[1] + S.chest[1] * (H - J.chest[1]),
    k = H / withers,
    at = {};
  for (const b in N) N[b] = N[b].map(v => v * k);
  for (const b in AT) at[b] = over((S[b] = S[b].map(v => v * k)), J[b]);
  const low = (b, y) => N[b][1] + S[b][1] * (y - J[b][1]),
    deepest = low('chest', rig.keel.chest),
    // it lies on its breast with its back as level as ever, however far its belly is drawn up
    keel = { ...rig.keel, chest: deepest, belly: deepest + (rig.keel.belly - rig.keel.chest), low: min(deepest, low('loin', rig.keel.belly)), wide: rig.keel.wide * S.chest[0] }; // prettier-ignore
  return {
    ...rig,
    J: N,
    S,
    at,
    turn,
    keel,
    hair: fur,
    nose: plus(N.snout, over(S.snout, less(rig.nose, J.snout))),
    // a long tail is carried low
    goes: rig.goes.tail && !rig.pricked ? { ...rig.goes, tail: rig.goes.tail.map(v => v - 1.1 * max(0, tail)) } : rig.goes, // prettier-ignore
  };
}
function quat([x, y, z]) {
  const [a, b, c] = [sin(x / 2), sin(y / 2), sin(z / 2)],
    [d, e, f] = [cos(x / 2), cos(y / 2), cos(z / 2)];
  return [a * e * f + d * b * c, d * b * f - a * e * c, d * e * c + a * b * f, d * e * f - a * b * c];
}
