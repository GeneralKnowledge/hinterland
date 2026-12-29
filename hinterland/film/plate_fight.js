// A man in full plate goes down a corridor, a two-handed sword in one hand, and those who should keep him out. Pure sums (base/staging.js), as duel_fight.js.
// Here it is the other way about than there: he does not get out of the way of anything. What they do to him comes first and is let glance off him, wherever he
// is by then; and what he does to them is planned from where he puts his feet, because nothing stops those.
//
// [to the right, up, forwards] as he looks down the corridor, 0 where it begins; seconds from when he stands in its gate. hinterland/tests/plate.test.mjs measures
// whether every blow arrives.
import { Keys, Man, Shot, Fling, aim, ahead, add, sub, dot, cross, unit, smooth } from 'base/staging.js';
import { outfit, KIT } from 'base/clothes.js';
import { WEAR } from 'base/crowd.js';
import { suit } from 'base/suit.js';
const { sin, cos, atan2, PI } = Math,
  RAD = PI / 180;
export const LONG = 21, // the corridor
  HALF = 2.25;
export const T = {
  walk: 1.0,
  bolt: 2.3, // let go
  one: 4.75, // the first big swing
  spear: 6.45,
  two: 7.05, // and back again
  sword: 8.8, // on his shoulder
  grab: 9.25,
  lift: 9.85,
  slam: 10.75,
  floor: 11.12,
  chest: 12.45, // his boot
  helm: 13.95,
  butt: 14.6,
  flat: 15.35,
  mace: 16.1,
  three: 18.0, // the overhead one
  bolt2: 20.55,
  last: 24.9,
  end: 28,
};
const yawTo = (a, b) => atan2(b[0] - a[0], b[1] - a[1]) / RAD,
  dir = (az, el) => [sin(az * RAD) * cos(el * RAD), sin(el * RAD), cos(az * RAD) * cos(el * RAD)],
  UP = [0, 1, 0];
// A fist on a long arm r from its own shoulder, and the blade in it; both as [degrees to the right of ahead, degrees up], as the chest is turned.
const arc = (t, [a, e], [b, f], r = 0.5, more) => ({
  t,
  at: add([0.18, 0, 0], dir(a, e), r),
  way: dir(b, f),
  ...more,
});
const STAND = { L: [-0.15, 0.06], R: [0.16, -0.06] };

export function fight() {
  const men = {},
    of = (n, up = 0.6) => ({ to: men[n], up });

  // ================================================================ those in the corridor; they look at him: face 180
  // ---- the first: he runs in with his sword over his head, and is thrown against the wall
  const K1 = new Keys(),
    a = T.one;
  K1.key(-1, { p: [0.45, 11.6], h: 0.92, face: 180, lean: [0.02, 0], bend: [4, 0, 8], L: [-0.16, 0.14], R: [0.18, -0.12] })
    .key(2.5, { h: 0.9, bend: [6, 0, 8] })
    .go(2.75, a - 0.3, [0.12, 5.85], { clip: 'jog', wide: 1.35, slow: 0, speed: 0.5, lean: [0.12, 0], fade: [0.3, 0.16] })
    .key(a - 0.13, { p: [0.1, 5.5], h: 0.93, face: 180, lean: [0.02, 0], bend: [-14, 0, 14], at: true, L: [0.24, 5.2], R: [-0.06, 5.95], long: 0.15 })
    .key(a, { p: [0.07, 5.36], h: 0.91, lean: [0.06, 0], bend: [-4, 0, 4] })
    .key(a + 0.07, { p: [-0.08, 5.4], h: 0.9, lean: [0.0, 0.16], bend: [12, 14, -14], head: [10, -14, 0] })
    .key(a + 0.24, { p: [-0.72, 5.52], h: 0.88, face: 138, lean: [-0.12, 0.34], bend: [16, 16, -18], head: [14, -10, 20], L: 'free', R: 'free', long: 0.1 })
    .key(a + 0.46, { p: [-1.52, 5.62], h: 0.84, face: 104, lean: [-0.2, 0.1], bend: [6, 6, -4], head: [16, 0, 0], at: true, L: [-1.1, 5.35, 0.1], R: [-1.3, 5.8, 0.06], long: 0.1 })
    .key(a + 0.54, { p: [-1.86, 5.62], h: 0.82, face: 92, lean: [-0.04, 0], bend: [-6, 0, 0], head: [-18, 0, 0], at: true, L: [-1.42, 5.4], R: [-1.5, 5.8], long: 0.08 })
    .key(a + 0.8, { h: 0.74, lean: [-0.05, 0.02], bend: [4, 0, 0], head: [16, 0, 8] })
    .key(a + 1.7, { drop: 1, p: [-1.84, 5.6], h: 0.13, face: 88, lean: [-0.2, 0.06], bend: [20, 6, 0], head: [34, 10, 0], at: true, L: [-0.98, 5.38, 0.04], R: [-1.02, 5.86, 0.04], long: 0.8 }); // prettier-ignore
  const one = (men.one = new Man('one', K1, {
    alive: [[-9, 1], [2.7, 0], [a + 2, 0]],
    jolts: [{ t: a, bend: [10, 10, -10], head: [12, -14, 0] }, { t: a + 0.54, bend: [-10, 0, 0], head: [-24, 0, 0], k: 8 }, { t: a + 1.7, head: [14, 0, 0] }],
    arms: {
      R: [
        { t: -1, at: [0.3, -0.36, 0.26], way: [0.05, 0.5, 0.86] }, { t: 2.7, at: [0.3, -0.36, 0.26], way: [0.05, 0.5, 0.86] },
        { t: 3.4, at: [0.36, 0.06, 0.1], way: [0.15, 0.95, -0.2], w: 0.9 }, { t: a - 0.45, at: [0.36, 0.1, 0.1], way: [0.15, 0.95, -0.2] },
        { t: a - 0.14, at: [0.22, 0.42, 0.02], way: [0.1, 0.5, -0.86], pole: [0.8, 0.3, 0.5] }, { t: a, at: [0.2, 0.36, 0.2], way: [0.0, 0.9, 0.1], pole: [0.85, 0, 0.3] },
        { t: a + 0.12, at: [0.42, 0.2, 0.3], way: [0.3, 0.9, 0.2] }, { t: a + 0.4, at: [0.52, 0.04, 0.24], way: [0.4, 0.8, 0.3] }, { t: a + 0.6, at: [0.42, -0.3, 0.12], way: [0.2, 0.2, 0.9] },
        { t: a + 1.7, at: [0.32, -0.5, 0.1], way: [0.2, -0.2, 0.9] },
      ],
      L: [
        { t: -1, free: true }, { t: a - 0.5, at: [-0.3, -0.2, 0.3], way: [0.3, 0.7, 0.5], w: 0 }, { t: a - 0.14, at: [-0.3, 0.06, 0.4], way: [0.3, 0.7, 0.5] },
        { t: a + 0.1, at: [-0.2, -0.1, 0.42], way: [0.5, 0.7, 0.3] }, { t: a + 0.45, at: [-0.5, 0.06, 0.2], way: [-0.2, 0.9, 0.2] }, { t: a + 0.8, at: [-0.14, -0.24, 0.26], way: [0.8, 0.4, 0] },
        { t: a + 1.7, at: [-0.16, -0.36, 0.24], way: [0.8, 0.2, 0.2] },
      ],
    },
  })); // prettier-ignore

  // ---- the second: a spear, held in both hands
  const K2 = new Keys(),
    b = T.spear,
    c = T.two;
  K2.key(-1, { p: [-0.5, 12.6], h: 0.92, face: 180, lean: [0.03, 0], bend: [4, 0, 26], L: [-0.14, 0.24], R: [0.18, -0.2] })
    .key(3.6, { h: 0.9 })
    .go(3.9, b - 0.62, [0.2, 8.35], { clip: 'jog', wide: 1.1, slow: 0.3, speed: 0.5, lean: [0.1, 0], fade: [0.3, 0.25] })
    .key(b - 0.3, { p: [0.22, 8.2], h: 0.9, face: 184, lean: [0.0, 0], bend: [0, 0, 34], at: true, L: [0.36, 7.9], R: [0.02, 8.5], long: 0.25 })
    .key(b, { p: [0.2, 7.7], h: 0.84, face: 182, lean: [0.2, 0], bend: [8, 0, 10], at: true, L: [0.34, 7.3], long: 0.22 })
    .key(b + 0.2, { p: [0.2, 7.74], h: 0.85, lean: [0.14, -0.04], bend: [6, 0, 4] })
    .key(c - 0.14, { p: [0.2, 7.86], h: 0.9, lean: [-0.06, 0], bend: [-6, 0, 10], head: [-4, 0, 0] })
    .key(c, { p: [0.2, 7.9], h: 0.9, lean: [-0.1, 0], bend: [-6, 0, 6] })
    .key(c + 0.08, { p: [0.34, 7.95], h: 0.89, lean: [-0.06, -0.2], bend: [8, -14, 20], head: [6, 16, -10] })
    .key(c + 0.26, { p: [0.86, 8.12], h: 0.78, face: 220, lean: [-0.1, -0.5], bend: [10, -16, 20], head: [10, 14, 0], L: 'free', R: 'free', long: 0.1 })
    .key(c + 0.52, { drop: 1, p: [1.3, 8.35], h: 0.17, up: unit([0.75, 0.12, 0.6]), front: unit([-0.4, 0.55, 0.5]), bend: [8, 0, 0], head: [10, 0, 0] })
    .key(c + 0.7, { drop: 1, p: [1.38, 8.4], h: 0.14, up: unit([0.6, 0.03, 0.8]), front: unit([-0.35, 0.92, 0.3]), bend: [2, 0, 0], head: [2, 10, 20] })
    .key(c + 1.1, { at: true, L: [0.95, 7.62, 0.05], R: [0.72, 7.95, 0.04], long: 0.5 }); // prettier-ignore
  const two = (men.two = new Man('two', K2, {
    alive: [[-9, 1], [3.8, 0], [c, 0]],
    jolts: [{ t: b, bend: [-9, 0, 0], head: [6, 0, 0], k: 9 }, { t: c, bend: [0, -14, 14], head: [0, 18, 0] }, { t: c + 0.6, head: [16, 0, 0], bend: [-6, 0, 0] }],
  })); // prettier-ignore
  // where the spear points: at the middle of the breastplate, and then past his ribs, where the plate sends it
  const G = [0, 1.22, 0]; // the place on his chest, put right when he is there
  const shaft = t => {
    const back = smooth((t - (b - 0.62)) / 0.25) * (1 - smooth((t - (b - 0.16)) / 0.16)),
      r = two.shown(t, [0.2, -0.28 + 0.03 * back, 0.1 - 0.2 * back + 0.22 * smooth((t - b + 0.14) / 0.14) * (1 - smooth((t - b - 0.3) / 0.3))]), // prettier-ignore
      off = smooth((t - b) / 0.12),
      goal = add(G, [-0.46, 0.1, -0.5], off),
      far = unit(sub(goal, r)),
      low = two.shown(t, [-0.16, 0.42, 0.9], true),
      k = smooth((t - 4.6) / 0.9);
    return { at: r, way: unit(add(low.map(v => v * (1 - k)), far, k)) };
  }; // prettier-ignore
  const holds2 = { by: (_, t) => ({ ...shaft(t), pole: [-0.6, -0.6, 0.5] }) },
    front2 = { by: (_, t) => { const s = shaft(t); return { at: add(s.at, s.way, 0.34), way: s.way, pole: [0.5, -0.9, 0] }; } }; // prettier-ignore
  two.arms = {
    R: [{ t: -9, ...holds2 }, { t: c - 0.02, ...holds2 }, { t: c + 0.12, at: [0.46, 0.0, 0.3], way: [0.2, 0.9, 0.2] }, { t: c + 0.45, at: [0.5, 0.2, 0.2], way: [0.2, 0.9, 0.2] }, { t: c + 0.75, at: [0.5, 0.16, 0.0], way: [0.2, 0.9, 0] }],
    L: [{ t: -9, ...front2 }, { t: c - 0.02, ...front2 }, { t: c + 0.12, at: [-0.3, 0.1, 0.42], way: [0, 0.9, 0.3] }, { t: c + 0.45, at: [-0.4, 0.0, 0.3], way: [0, 0.9, 0.3] }, { t: c + 0.8, at: [-0.34, -0.3, 0.2], way: [0.4, 0.8, 0] }],
  }; // prettier-ignore

  // ---- the third: a sword on his shoulder, and what comes of it
  const K3 = new Keys(),
    d = T.sword,
    g = T.grab,
    l = T.lift,
    s = T.slam,
    f = T.floor;
  K3.key(-1, { p: [0.3, 13.7], h: 0.92, face: 180, lean: [0.02, 0], bend: [4, 0, 6], ...STAND })
    .key(5.2, { h: 0.9 })
    .go(5.6, d - 0.42, [0.0, 9.65], { clip: 'jog', wide: 1.1, slow: 0.25, speed: 0.5, lean: [0.1, 0], fade: [0.3, 0.2] })
    .key(d - 0.18, { p: [0.0, 9.4], h: 0.93, face: 178, lean: [0.0, 0], bend: [-14, 0, 14], at: true, L: [0.16, 9.1], R: [-0.16, 9.75], long: 0.2 })
    .key(d, { p: [0.0, 9.22], h: 0.87, face: 176, lean: [0.12, 0], bend: [10, 0, -8] })
    .key(d + 0.12, { p: [0, 9.2], h: 0.88, lean: [0.08, 0], bend: [6, 0, -4] })
    // the hand is at his throat
    .key(g - 0.05, { p: [0, 9.2], h: 0.92, face: 178, lean: [-0.02, 0], bend: [-2, 0, 2] })
    .key(g + 0.06, { p: [0, 9.24], h: 0.93, lean: [-0.08, 0], bend: [-4, 0, 0], head: [-14, 0, 0] })
    .key(g + 0.35, { p: [0, 9.2], h: 0.98, lean: [-0.06, 0], bend: [-6, 0, 2], head: [-18, 0, 0], at: true, L: [0.1, 9.1, 0.02], R: [-0.1, 9.28, 0.04], long: 0.25 })
    .key(l, { p: [-0.02, 9.16], h: 1.16, face: 180, lean: [-0.05, 0.02], bend: [4, 0, -4], head: [-20, 0, 0], L: 'free', R: 'free' })
    .key(l + 0.3, { p: [0.0, 9.15], h: 1.18, lean: [-0.05, -0.03], bend: [8, -4, 6], head: [-20, 0, 0] })
    .key(l + 0.6, { p: [-0.01, 9.15], h: 1.18, lean: [-0.05, 0.03], bend: [4, 4, -6], head: [-20, 0, 0] })
    .key(s, { p: [0.0, 9.12], h: 1.2, lean: [-0.04, 0], bend: [4, 0, 0], head: [-18, 0, 0] })
    .key(s + 0.2, { p: [0.02, 9.3], h: 0.86, up: unit([0, 0.72, 0.7]), front: unit([0, 0.7, -0.72]), bend: [16, 0, 0], head: [6, 0, 0] })
    .key(f, { p: [0.03, 9.42], h: 0.15, up: [0, 0.04, 1], front: [0, 1, 0], bend: [4, 0, 0], head: [12, 0, 0] })
    .key(f + 0.12, { p: [0.03, 9.44], h: 0.18, bend: [-8, 0, 0], head: [-10, 0, 0] })
    .key(f + 0.3, { p: [0.03, 9.44], h: 0.13, bend: [0, 0, 0], head: [2, 0, 10], at: true, L: [0.34, 8.74, 0.04], R: [-0.3, 8.72, 0.04], long: 0.3 })
    // he is not dead, and sees the boot
    .key(T.chest - 0.3, { h: 0.13, bend: [8, 0, 0], head: [24, 0, 4] })
    .key(T.chest, { h: 0.13, bend: [2, 0, 0], head: [10, 0, 0] })
    .key(T.chest + 0.14, { h: 0.12, bend: [18, 0, 0], head: [26, 0, 0], at: true, L: [0.3, 8.86, 0.1], R: [-0.24, 8.84, 0.12], long: 0.14 })
    .key(T.chest + 0.6, { bend: [6, 0, 0], head: [6, 0, 20] })
    .key(T.chest + 1.1, { bend: [0, 0, 0], head: [-6, 0, 46], at: true, L: [0.34, 8.62, 0.03], R: [-0.32, 8.6, 0.03], long: 0.5 }); // prettier-ignore
  // his neck, and what holds on to the wrist there
  const three = (men.three = new Man('three', K3, {
      alive: [[-9, 1], [5.4, 0], [f + 0.5, 1.6], [T.chest, 0]],
      jolts: [{ t: d, bend: [8, 0, 0], head: [6, 0, 0], k: 9 }, { t: g, head: [-14, 0, 0], k: 8 }, { t: f, bend: [-8, 0, 0], head: [22, 0, 0] }, { t: T.chest, bend: [12, 0, 0], head: [16, 0, 0], k: 7 }],
    })), // prettier-ignore
    neck = t => three.shown(t, [0, 0.09, 0.075]),
    grips = k => ({ by: (m, t) => ({ at: m.shown(t, [0.05 * k, 0.03, 0.27]), way: m.shown(t, [-0.9 * k, 0.3, 0.2], true), pole: m.shown(t, [0.9 * k, -0.4, 0], true) }) }); // prettier-ignore
  three.arms = {
    R: [
      { t: -1, at: [0.3, -0.36, 0.26], way: [0.05, 0.5, 0.86] }, { t: d - 0.7, at: [0.34, -0.1, 0.2], way: [0.1, 0.9, 0.2] },
      { t: d - 0.18, at: [0.2, 0.42, 0.0], way: [0.1, 0.4, -0.9], pole: [0.8, 0.3, 0.5] }, { t: d, cut: true }, { t: d + 0.1, at: [0.1, 0.16, 0.5], way: [0.3, 0.8, 0.5], pole: [0.8, -0.2, 0.3] },
      { t: g, at: [0.4, 0.05, 0.36], way: [0.4, 0.8, 0.3] }, { t: g + 0.22, at: [0.46, -0.1, 0.2], way: [0.5, 0.6, 0.4] }, { t: g + 0.5, ...grips(1) }, { t: s + 0.1, ...grips(1) },
      { t: f, at: [0.5, 0.14, 0.12], way: [0.2, 0.9, 0] }, { t: f + 0.3, at: [0.56, 0.04, -0.02], way: [0.2, 0.9, 0] }, { t: T.chest - 0.3, at: [0.4, -0.1, 0.36], way: [-0.2, 0.9, 0.3] },
      { t: T.chest + 0.1, at: [0.3, -0.2, 0.44], way: [-0.2, 0.9, 0.3] }, { t: T.chest + 0.8, at: [0.56, -0.02, -0.02], way: [0.2, 0.9, 0] },
    ],
    L: [
      { t: -1, free: true }, { t: d - 0.6, at: [-0.3, -0.2, 0.3], way: [0.3, 0.7, 0.5], w: 0 }, { t: d - 0.2, at: [-0.3, 0.06, 0.4], way: [0.3, 0.7, 0.5] },
      { t: g - 0.05, at: [-0.34, -0.2, 0.26], way: [0.3, 0.7, 0.5] }, { t: g + 0.25, ...grips(-1) }, { t: s + 0.1, ...grips(-1) },
      { t: f, at: [-0.5, 0.1, 0.12], way: [-0.2, 0.9, 0] }, { t: f + 0.3, at: [-0.54, 0.1, -0.02], way: [-0.2, 0.9, 0] }, { t: T.chest - 0.3, at: [-0.3, -0.2, 0.4], way: [0.2, 0.9, 0.3] },
      { t: T.chest + 0.1, at: [-0.24, -0.24, 0.46], way: [0.2, 0.9, 0.3] }, { t: T.chest + 0.9, at: [-0.5, -0.24, 0.0], way: [-0.2, 0.9, 0] },
    ],
  }; // prettier-ignore

  // ---- the fourth: he hits the helmet as hard as he can, and gets it back
  const K4 = new Keys(),
    e = T.helm,
    h = T.butt;
  K4.key(-1, { p: [-0.55, 14.6], h: 0.92, face: 176, lean: [0.02, 0], bend: [4, 0, -10], ...STAND })
    .key(9.5, { h: 0.92 })
    .key(10.4, { p: [-0.35, 13.6], h: 0.91, face: 178, at: true, L: [-0.2, 13.4], R: [-0.5, 13.8], long: 0.5 })
    // back, a step at a time, as the other one comes over
    .key(12.6, { p: [-0.3, 13.6], h: 0.9, lean: [-0.05, 0], bend: [2, 0, 4] })
    .key(e - 0.25, { p: [-0.16, 13.25], h: 0.92, face: 176, lean: [0, 0], bend: [-8, 0, 34], at: true, L: [-0.04, 12.95], R: [-0.36, 13.55], long: 0.3 })
    .key(e, { p: [-0.1, 13.02], h: 0.88, face: 180, lean: [0.1, 0], bend: [6, 0, -14] })
    .key(e + 0.12, { p: [-0.09, 13.02], h: 0.89, lean: [0.05, 0], bend: [4, 0, -6] })
    .key(h - 0.12, { p: [-0.04, 12.98], h: 0.93, face: 180, lean: [-0.04, 0], bend: [-4, 0, 0], head: [4, 0, 0] })
    .key(h, { p: [-0.02, 12.96], h: 0.93, lean: [-0.02, 0], bend: [0, 0, 0], head: [6, 0, 0] })
    // like a tree
    .key(h + 0.1, { p: [-0.03, 13.06], h: 0.93, lean: [-0.14, 0], bend: [-16, 0, 0], head: [-34, 0, 0] })
    .key(h + 0.4, { p: [-0.12, 13.24], h: 0.82, lean: [-0.62, 0.04], bend: [-4, 0, 0], head: [-14, 0, 0] })
    .key(T.flat - 0.02, { drop: 1, p: [-0.22, 13.62], h: 0.14, up: unit([-0.1, 0.05, 1]), front: [0, 1, 0], bend: [0, 0, 0], head: [10, 0, 0], at: true, L: [0.02, 12.84, 0.05], R: [-0.3, 12.8, 0.05], long: 0.4 })
    .key(T.flat + 0.6, { p: [-0.23, 13.64], h: 0.13, head: [-4, 0, -30] }); // prettier-ignore
  const four = (men.four = new Man('four', K4, {
    alive: [[-9, 1.4], [e - 0.3, 0], [h, 0]],
    jolts: [{ t: e, bend: [-9, 0, 0], head: [8, 0, 0], k: 9 }, { t: h, head: [-36, 0, 0], bend: [-10, 0, 0], k: 6 }, { t: T.flat, head: [20, 0, 0], bend: [-8, 0, 0] }],
    arms: {
      R: [
        { t: -1, at: [0.3, -0.36, 0.26], way: [0.05, 0.5, 0.86] }, { t: 10, at: [0.26, -0.24, 0.36], way: [-0.05, 0.7, 0.7] }, { t: 13.2, at: [0.26, -0.24, 0.36], way: [-0.05, 0.7, 0.7] },
        { t: e - 0.25, at: [0.42, 0.24, -0.06], way: [0.5, 0.6, -0.6], pole: [0.8, 0.1, -0.3] }, { t: e, cut: true }, { t: e + 0.1, at: [0.34, 0.1, 0.44], way: [0.5, 0.7, 0.4], pole: [0.8, -0.3, 0.2] },
        { t: h - 0.1, at: [0.42, -0.1, 0.3], way: [0.4, 0.8, 0.4] }, { t: h + 0.14, at: [0.5, 0.0, 0.34], way: [0.2, 0.9, 0.3] }, { t: h + 0.45, at: [0.56, 0.1, 0.24], way: [0.2, 0.9, 0.2] }, { t: T.flat, at: [0.56, 0.06, 0.0], way: [0.2, 0.9, 0] },
      ],
      L: [
        { t: -1, free: true }, { t: e - 0.5, at: [-0.3, -0.2, 0.3], way: [0.3, 0.7, 0.5], w: 0 }, { t: e - 0.2, at: [-0.34, -0.1, 0.34], way: [0.3, 0.7, 0.5] },
        { t: h - 0.2, at: [-0.26, -0.12, 0.4], way: [0.3, 0.8, 0.3] }, { t: h + 0.14, at: [-0.48, 0.06, 0.34], way: [-0.2, 0.9, 0.3] }, { t: h + 0.45, at: [-0.56, 0.1, 0.24], way: [-0.2, 0.9, 0.2] }, { t: T.flat, at: [-0.54, 0.04, 0.0], way: [-0.2, 0.9, 0] },
      ],
    },
  })); // prettier-ignore

  // ---- the fifth: a mace, from the side, while he is not looking
  const K5 = new Keys(),
    m = T.mace,
    n = T.three,
    LIES = [1.18, 13.35],
    turned = yawTo([1.0, 13.0], [0.12, 12.35]) + 360;
  K5.key(-1, { p: [0.95, 15.6], h: 0.92, face: 184, lean: [0.02, 0], bend: [4, 0, 0], ...STAND })
    .key(14.2, { h: 0.9 })
    .go(14.5, m - 0.32, [1.08, 13.15], { clip: 'jog', wide: 1.1, slow: 0.2, speed: 0.5, lean: [0.1, 0], fade: [0.3, 0.2] })
    .key(m - 0.16, { p: [1.05, 13.0], h: 0.94, face: turned, lean: [0, 0], bend: [-12, 0, 24], at: true, L: [0.88, 12.75], R: [1.3, 13.2], long: 0.18 })
    .key(m, { p: [0.95, 12.93], h: 0.89, lean: [0.12, 0], bend: [10, 0, -12] })
    .key(m + 0.14, { p: [0.96, 12.95], h: 0.9, lean: [0.05, 0], bend: [4, 0, -4] })
    // nothing. He sees the helmet turn
    .key(m + 0.75, { p: [1.0, 13.02], h: 0.91, lean: [-0.03, 0], bend: [-2, 0, 0] })
    .key(m + 1.2, { p: [1.12, 13.2], h: 0.9, lean: [-0.08, 0], bend: [-4, 0, 6], at: true, L: [0.98, 13.0], R: [1.34, 13.44], long: 0.3 })
    .key(n - 0.12, { p: [1.14, 13.2], h: 0.86, lean: [-0.14, 0], bend: [-6, 0, 4], head: [-16, 0, 0] })
    .key(n, { p: [1.14, 13.2], h: 0.85, lean: [-0.14, 0], bend: [-6, 0, 0], head: [-14, 0, 0] })
    // it goes through what he holds up, and him
    .key(n + 0.08, { p: [1.14, 13.22], h: 0.8, lean: [0.05, 0.03], bend: [26, 4, 0], head: [24, 0, 0] })
    .key(n + 0.34, { p: [1.15, 13.2], h: 0.5, lean: [0.1, 0.04], bend: [26, 6, 0], head: [30, 0, 0], at: true, L: [1.12, 13.5, 0.05], R: [1.42, 13.46, 0.05], long: 0.2 })
    .key(n + 0.85, { p: [1.15, 13.2], h: 0.47, lean: [0.16, 0.08], bend: [22, 8, 0], head: [34, 0, 0] })
    .key(n + 1.35, { drop: 1, p: LIES, h: 0.15, up: unit([-0.2, 0.05, -0.98]), front: unit([-0.75, -0.6, 0.2]), bend: [10, 0, 0], head: [10, 0, 20], at: true, L: [1.3, 14.02, 0.06], R: [1.62, 13.9, 0.05], long: 0.4 }); // prettier-ignore
  const five = (men.five = new Man('five', K5, {
    alive: [[-9, 1], [14.4, 0], [m + 0.3, 2.4], [n, 0]],
    jolts: [{ t: m, bend: [-12, 0, 0], head: [10, 0, 0], k: 8 }, { t: n, bend: [16, 0, 0], head: [20, 0, 0] }, { t: n + 1.35, head: [12, 0, 0] }],
    arms: {
      R: [
        { t: -1, at: [0.3, -0.36, 0.26], way: [0.05, 0.6, 0.8] }, { t: 15, at: [0.36, 0.0, 0.16], way: [0.1, 0.95, 0.0] },
        { t: m - 0.17, at: [0.3, 0.42, -0.06], way: [0.2, 0.5, -0.85], pole: [0.8, 0.3, 0.3] }, { t: m, cut: true }, { t: m + 0.12, at: [0.26, 0.24, 0.42], way: [0.4, 0.8, 0.3], pole: [0.8, -0.3, 0.2] },
        { t: m + 0.8, at: [0.3, -0.14, 0.34], way: [0.1, 0.9, 0.4] }, { t: n - 0.35, at: [0.26, 0.02, 0.38], way: [-0.2, 0.95, 0.1] }, { t: n - 0.08, at: [0.2, 0.38, 0.32], way: [-0.96, 0.25, 0.0], pole: [0.8, -0.3, 0.2] }, { t: n, at: [0.2, 0.34, 0.34], way: [-0.96, 0.2, 0.0], pole: [0.8, -0.3, 0.2] },
        { t: n + 0.14, at: [0.4, -0.2, 0.36], way: [0.2, 0.6, 0.6] }, { t: n + 0.5, at: [0.3, -0.5, 0.1], way: [0.1, -0.2, 0.9] }, { t: n + 1.4, at: [0.34, 0.1, 0.24], way: [0.1, 0.9, 0.2] },
      ],
      L: [
        { t: -1, free: true }, { t: m - 0.3, at: [-0.3, -0.1, 0.34], way: [0.3, 0.7, 0.5] }, { t: m + 0.8, at: [-0.26, -0.1, 0.4], way: [0.2, 0.9, 0.3] },
        { t: n - 0.08, at: [-0.16, 0.3, 0.36], way: [0.3, 0.9, 0.2], pole: [-0.8, -0.3, 0.2] }, { t: n + 0.14, at: [-0.3, -0.2, 0.36], way: [0.2, 0.7, 0.5] }, { t: n + 0.5, at: [-0.2, -0.46, 0.14], way: [0.4, 0, 0.9] }, { t: n + 1.4, at: [-0.28, 0.0, 0.3], way: [-0.1, 0.9, 0.2] },
      ],
    },
  })); // prettier-ignore

  // ---- the last: he has a crossbow, and the door behind him is shut
  const K6 = new Keys(),
    z = T.last,
    q = T.bolt2,
    DOOR = LONG - 0.46;
  K6.key(-1, { p: [0.42, 18.7], h: 0.92, face: 206, lean: [0.0, 0], bend: [4, 0, -24], L: [-0.2, 0.12], R: [0.22, -0.12] })
    .key(T.bolt, { h: 0.9, bend: [5, 0, -24], lean: [0.03, 0] })
    .key(T.bolt + 0.12, { h: 0.91, bend: [0, 0, -20], lean: [-0.03, 0] })
    // he makes it ready again: a foot in the stirrup, and his back
    .key(3.4, { h: 0.9, bend: [10, 0, 0], face: 186 })
    .key(4.4, { h: 0.82, bend: [44, 0, 0], lean: [0.24, 0], head: [-10, 0, 0], L: [-0.14, 0.24] })
    .key(6.4, { h: 0.84, bend: [40, 0, 0], lean: [0.2, 0], head: [-14, 0, 0] })
    .key(8.6, { h: 0.9, bend: [10, 0, 0], lean: [0.02, 0], head: [0, 0, 0] })
    .key(16.5, { p: [0.42, 19.1], h: 0.92, bend: [8, 0, 0], L: [-0.2, 0.12], R: [0.2, -0.12] })
    .key(q - 1.0, { h: 0.91, face: 206, bend: [4, 0, -22] })
    .key(q, { h: 0.89, bend: [5, 0, -24], lean: [0.03, 0] })
    .key(q + 0.12, { h: 0.91, bend: [0, 0, -20], lean: [-0.03, 0] })
    // it did nothing
    .key(q + 0.7, { h: 0.9, p: [0.42, 19.12], face: 190, bend: [-2, 0, 0], lean: [-0.08, 0] })
    .key(q + 1.15, { p: [0.3, 19.55], h: 0.9, face: 280, lean: [0.06, 0], bend: [6, 0, 20], at: true, L: [0.2, 19.8], R: [0.42, 19.3], long: 0.35 })
    .key(q + 1.55, { p: [0.12, DOOR - 0.36], h: 0.92, face: 357, lean: [0.1, 0], bend: [2, 0, 0], at: true, L: [-0.06, DOOR - 0.34], R: [0.26, DOOR - 0.5], long: 0.3 })
    .key(z - 1.75, { p: [0.12, DOOR - 0.34], h: 0.9, face: 360, lean: [0.12, 0], bend: [4, 0, 6] })
    // he hears him behind him, turns, and his knees give way
    .key(z - 1.3, { p: [0.1, DOOR - 0.24], h: 0.9, face: 180, lean: [-0.06, 0], bend: [-2, 0, 0], at: true, L: [0.24, DOOR - 0.52], R: [-0.08, DOOR - 0.46], long: 0.35 })
    .key(z - 0.75, { p: [0.1, DOOR - 0.2], h: 0.62, face: 180, lean: [-0.1, 0], bend: [8, 0, 0], head: [-16, 0, 0], at: true, L: [0.3, DOOR - 0.62], R: [-0.12, DOOR - 0.6], long: 0.3 })
    .key(z - 0.25, { p: [0.1, DOOR - 0.18], h: 0.3, lean: [-0.12, 0], bend: [16, 0, 0], head: [-20, 0, 0] })
    .key(z, { p: [0.1, DOOR - 0.18], h: 0.24, bend: [16, 0, 0], head: [-16, 0, 0] })
    .key(z + 0.12, { p: [0.12, DOOR - 0.18], h: 0.18, lean: [-0.06, 0.1], bend: [28, 6, 0], head: [30, 0, 0] })
    .key(z + 0.9, { p: [0.12, DOOR - 0.18], h: 0.13, lean: [-0.1, 0.2], bend: [22, 12, 0], head: [34, 10, 0], at: true, L: [0.42, DOOR - 1.0, 0.04], R: [-0.1, DOOR - 1.04, 0.04], long: 0.5 }); // prettier-ignore
  const six = (men.six = new Man('six', K6, {
    alive: [[-9, 1], [T.bolt - 0.8, 0.2], [3, 1.4], [16, 2.2], [q - 0.5, 0.6], [q + 0.4, 2.6], [z, 0]],
    jolts: [{ t: T.bolt, bend: [-6, 0, 0], k: 10 }, { t: q, bend: [-6, 0, 0], k: 10 }, { t: z, bend: [16, 0, 0], head: [22, 0, 0] }],
  })); // prettier-ignore

  // ================================================================ the man in plate
  const K = new Keys();
  // his feet: [when, right, forwards, up], one after the other; and the middle of him between them unless a key says otherwise
  K.key(-1, { p: [0, -0.35], h: 0.945, face: 0, lean: [0, 0], bend: [0, 0, 0], L: [-0.17, 0.05], R: [0.18, -0.05] })
    .key(T.walk - 0.1, { h: 0.945, bend: [0, 0, 0], face: 0 })
    .go(T.walk, a - 0.62, [0, 3.72], { clip: 'walk', wide: 1.15, slow: 0.3, speed: 0.4, lean: [0.03, 0], h: 0.94, foot: 0.05, fade: [0.35, 0.25] })
    // ---- from the right to the left, with everything he has
    .key(a - 0.34, { p: [0.03, 3.78], h: 0.9, face: 14, lean: [-0.06, 0.04], bend: [-6, 0, 40], at: true, L: [-0.18, 4.0], R: [0.22, 3.5], long: 0.25 })
    .key(a - 0.12, { p: [-0.02, 3.98], h: 0.87, face: 6, lean: [0.06, 0], bend: [0, 0, 26], at: true, L: [-0.26, 4.46], long: 0.2 })
    .key(a, { p: [-0.04, 4.1], h: 0.86, face: -4, lean: [0.12, -0.02], bend: [6, 0, -4] })
    .key(a + 0.13, { p: [-0.06, 4.2], h: 0.86, face: -14, lean: [0.14, -0.05], bend: [10, 0, -30] })
    .key(a + 0.34, { p: [-0.03, 4.32], h: 0.88, face: -18, lean: [0.08, -0.03], bend: [8, 0, -40], at: true, R: [0.2, 4.7], long: 0.3 })
    // ---- on; the spear is only something that touches him on the way
    .key(a + 0.95, { p: [0.0, 4.92], h: 0.93, face: -10, lean: [0.03, 0], bend: [4, 0, -32], at: true, L: [-0.18, 5.4], long: 0.45 })
    .key(b, { p: [0.0, 5.62], h: 0.92, face: -8, lean: [0.05, 0], bend: [4, 0, -34], at: true, R: [0.2, 5.95], long: 0.45 })
    .key(b + 0.12, { p: [0.0, 5.72], h: 0.92, face: -10, lean: [0.02, 0], bend: [2, 0, -40] })
    // ---- and back again, from the left to the right
    .key(c - 0.2, { p: [-0.04, 6.16], h: 0.88, face: -16, lean: [0.03, -0.03], bend: [2, 0, -46], at: true, L: [-0.2, 6.55], long: 0.4 })
    .key(c, { p: [0.0, 6.44], h: 0.87, face: 0, lean: [0.1, 0], bend: [4, 0, -4] })
    .key(c + 0.14, { p: [0.03, 6.55], h: 0.87, face: 10, lean: [0.1, 0.05], bend: [4, 0, 26] })
    .key(c + 0.36, { p: [0.04, 6.7], h: 0.9, face: 14, lean: [0.04, 0.02], bend: [0, 0, 32], at: true, R: [0.22, 7.0], long: 0.32 })
    .key(c + 1.05, { p: [0.02, 7.25], h: 0.94, face: 6, lean: [0.03, 0], bend: [2, 0, 10], at: true, L: [-0.17, 7.65], long: 0.5 })
    // ---- a sword on his shoulder. He takes that one by the throat
    .key(d, { p: [0.0, 7.95], h: 0.93, face: 2, lean: [0.03, 0], bend: [2, 0, 6], at: true, R: [0.2, 8.05], long: 0.5 })
    .key(d + 0.1, { p: [0.0, 8.0], h: 0.92, face: 2, lean: [0.02, -0.03], bend: [2, -4, 6] })
    .key(g, { p: [-0.02, 8.44], h: 0.92, face: 8, lean: [0.07, 0], bend: [2, 0, 24], at: true, L: [-0.2, 8.62], long: 0.32 })
    .key(g + 0.3, { p: [-0.02, 8.52], h: 0.9, face: 8, lean: [0.03, 0], bend: [0, 0, 22] })
    .key(l, { p: [-0.02, 8.54], h: 0.95, face: 6, lean: [-0.05, 0.02], bend: [-8, 0, 20], head: [-6, 0, 0], at: true, R: [0.24, 8.14], long: 0.3 })
    .key(s - 0.12, { p: [-0.02, 8.54], h: 0.95, face: 6, lean: [-0.06, 0.02], bend: [-10, 0, 20], head: [-8, 0, 0] })
    .key(s + 0.2, { p: [0.0, 8.82], h: 0.78, face: 4, lean: [0.45, 0], bend: [16, 0, 16], head: [0, 0, 0], at: true, L: [-0.3, 9.2], long: 0.24 })
    .key(f, { p: [0.02, 9.26], h: 0.52, face: 2, lean: [0.95, 0], bend: [26, 0, 12], head: [-10, 0, 0], at: true, R: [0.3, 8.72, 0.04], long: 0.24 })
    .key(f + 0.3, { p: [0.02, 9.26], h: 0.53, face: 2, lean: [0.85, 0], bend: [24, 0, 10], head: [-8, 0, 0] })
    // ---- and gets up, and goes on, over him
    .key(T.chest - 0.62, { p: [-0.04, 9.22], h: 0.86, face: 0, lean: [0.14, 0], bend: [10, 0, 4], head: [0, 0, 0] })
    .key(T.chest - 0.25, { p: [-0.05, 9.3], h: 0.93, lean: [0.04, 0], bend: [6, 0, 2], at: true, R: [0.12, 9.55, 0.42], long: 0.3 })
    .key(T.chest, { p: [-0.01, 9.5], h: 0.97, lean: [0.07, 0], bend: [8, 0, 0], at: true, R: [0.05, 9.82, 0.17], long: 0.2 })
    .key(T.chest + 0.32, { p: [0.02, 9.8], h: 1.08, lean: [0.04, 0], bend: [4, 0, 0], at: true, L: [-0.2, 9.9, 0.4], long: 0.34 })
    .key(T.chest + 0.7, { p: [0.0, 10.3], h: 0.95, lean: [0.05, 0], bend: [4, 0, 4], at: true, L: [-0.18, 10.72], long: 0.36 })
    .key(T.chest + 1.2, { p: [0, 11.05], h: 0.94, lean: [0.03, 0], bend: [2, 0, 6], at: true, R: [0.18, 11.4], long: 0.42 })
    // ---- a sword on his helmet, and what he does with the helmet
    .key(e, { p: [-0.02, 11.66], h: 0.93, face: 0, lean: [0.03, 0], bend: [2, 0, 10], at: true, L: [-0.2, 12.0], long: 0.42 })
    .key(e + 0.12, { p: [-0.02, 11.74], h: 0.92, lean: [0.0, 0.03], bend: [0, 3, 10] })
    .key(h - 0.24, { p: [-0.03, 12.2], h: 0.93, face: 0, lean: [-0.1, 0], bend: [-14, 0, 10], head: [-16, 0, 0], at: true, R: [0.18, 12.32], long: 0.3 })
    .key(h, { p: [-0.03, 12.5], h: 0.91, face: 0, lean: [0.24, 0], bend: [18, 0, 6], head: [22, 0, 0], at: true, L: [-0.22, 12.62], long: 0.22 })
    .key(h + 0.12, { p: [-0.03, 12.52], h: 0.91, lean: [0.24, 0], bend: [18, 0, 6], head: [20, 0, 0] })
    .key(h + 0.6, { p: [0.0, 12.36], h: 0.945, lean: [0, 0], bend: [0, 0, 6], head: [0, 0, 0] })
    // ---- a mace on it, from the side. He looks round
    .key(m, { p: [0.0, 12.34], h: 0.945, face: 0, lean: [0, 0], bend: [0, 0, 4] })
    .key(m + 0.1, { p: [-0.02, 12.34], h: 0.94, lean: [0, -0.05], bend: [0, -6, 4], head: [2, -8, -6] })
    .key(m + 0.6, { p: [0.0, 12.34], h: 0.945, lean: [0, 0], bend: [0, 0, 4], head: [0, 0, 0] })
    .key(n - 0.9, { p: [0.02, 12.34], h: 0.945, face: 10, bend: [0, 0, 6] })
    // ---- from as high as the vault, straight down
    .key(n - 0.36, { p: [0.0, 12.26], h: 0.95, face: 42, lean: [-0.08, 0], bend: [-16, 0, 26], at: true, R: [-0.02, 12.0], L: [-0.08, 12.52], long: 0.35 })
    .key(n - 0.14, { p: [0.08, 12.36], h: 0.95, face: 46, lean: [0.0, 0], bend: [-10, 0, 14], at: true, L: [0.16, 12.76], long: 0.2 })
    .key(n, { p: [0.14, 12.42], h: 0.88, face: 46, lean: [0.14, 0], bend: [14, 0, -4] })
    .key(n + 0.13, { p: [0.17, 12.45], h: 0.82, face: 44, lean: [0.26, 0], bend: [26, 0, -10] })
    .key(n + 0.6, { p: [0.17, 12.45], h: 0.84, face: 40, lean: [0.18, 0], bend: [18, 0, -8] })
    .key(n + 1.15, { p: [0.12, 12.46], h: 0.945, face: 10, lean: [0, 0], bend: [0, 0, 4], at: true, R: [0.26, 12.3], long: 0.4 })
    .go(n + 1.3, z - 1.45, [0.12, 18.75], { clip: 'walk', wide: 1.15, slow: 0.35, speed: 0.4, lean: [0.03, 0], h: 0.94, foot: 0.3, fade: [0.35, 0.3] })
    // ---- the last one
    .key(z - 1.2, { p: [0.12, 18.8], h: 0.945, face: 0, lean: [0, 0], bend: [4, 0, 0], at: true, L: [-0.06, 18.95], R: [0.3, 18.7], long: 0.25 })
    .key(z - 0.34, { p: [0.1, 18.78], h: 0.95, face: 6, lean: [-0.08, 0], bend: [-16, 0, 26] })
    .key(z - 0.14, { p: [0.1, 18.9], h: 0.93, face: 4, lean: [0.02, 0], bend: [-8, 0, 14], at: true, L: [-0.1, 19.32], long: 0.2 })
    .key(z, { p: [0.1, 19.04], h: 0.84, face: 2, lean: [0.24, 0], bend: [20, 0, -6] })
    .key(z + 0.12, { p: [0.1, 19.08], h: 0.8, face: 0, lean: [0.32, 0], bend: [28, 0, -12] })
    .key(z + 0.8, { p: [0.1, 19.08], h: 0.82, lean: [0.24, 0], bend: [22, 0, -10] })
    .key(z + 1.6, { p: [0.08, 19.02], h: 0.945, lean: [0, 0], bend: [2, 0, 0], at: true, R: [0.28, 18.92], long: 0.45 }); // prettier-ignore
  const hero = (men.hero = new Man('hero', K, {
    alive: [[-9, 0.7], [T.walk, 0.2], [f + 0.2, 1.2], [T.chest, 0.3], [m + 0.2, 0.8], [n - 0.4, 0], [z + 0.5, 1.4]],
    jolts: [
      { t: a, bend: [0, 0, 5], k: 10 }, { t: b, bend: [-3, 0, -4], k: 11 }, { t: c, bend: [0, 0, -5], k: 10 }, { t: d, bend: [3, 5, 0], head: [4, 6, 0], k: 11 }, { t: f, bend: [7, 0, 0], head: [8, 0, 0], k: 9 },
      { t: T.chest, bend: [-3, 0, 0], k: 10 }, { t: e, head: [0, 10, 14], bend: [0, 3, 0], k: 10 }, { t: h, bend: [-7, 0, 0], head: [-8, 0, 0], k: 10 }, { t: m, head: [4, -14, -12], bend: [0, -4, 0], k: 10 }, { t: n, bend: [-5, 0, 0], k: 10 }, { t: z, bend: [-5, 0, 0], k: 10 },
    ],
  })); // prettier-ignore

  // his sword: it hangs from his hand, point nearly on the floor, except when it does not
  const DRAG = { at: [0.31, -0.55, 0.06], way: unit([0.16, -0.62, 0.76]), pole: [0.5, -0.4, -0.8] },
    over = (t, k = 1) => [
      { ...arc(t - 0.7, [50, -30], [40, 10], 0.46) }, { ...arc(t - 0.42, [70, 55], [150, 62], 0.5, { pole: [0.8, 0.2, 0.3] }) }, { ...arc(t - 0.26, [60, 66], [172, 40], 0.5, { pole: [0.8, 0.3, 0.4] }) },
      { ...arc(t - 0.1, [24, 60], [0, 84], 0.55, { pole: [0.8, 0, 0.4] }) }, { ...arc(t, [2, 8], [-2, 14 * k], 0.56, { pole: [0.8, -0.4, 0.1] }) }, { ...arc(t + 0.12, [-12, -38], [-8, -34], 0.54, { pole: [0.8, -0.4, 0] }) },
    ]; // prettier-ignore
  hero.arms = {
    R: [
      { t: -1, ...DRAG }, { t: a - 0.95, ...DRAG },
      // from the right to the left
      arc(a - 0.62, [70, -24], [96, 14], 0.5), arc(a - 0.36, [98, 14], [150, 40], 0.52, { pole: [0.5, -0.6, -0.6] }), arc(a - 0.22, [92, 16], [140, 22], 0.54, { pole: [0.5, -0.6, -0.6] }),
      arc(a - 0.09, [56, 10], [72, 8], 0.56, { pole: [0.7, -0.6, 0] }), arc(a, [12, 2], [-3, 2], 0.57, { pole: [0.8, -0.5, 0.2] }), arc(a + 0.1, [-26, -8], [-52, -4], 0.54, { pole: [0.6, -0.6, 0.4] }),
      arc(a + 0.24, [-52, -14], [-104, 0], 0.44, { pole: [0.6, -0.7, 0.4] }), arc(a + 0.42, [-56, -18], [-118, 8], 0.42, { pole: [0.6, -0.7, 0.4] }),
      // it stays there while he walks
      arc(a + 1.0, [-44, -34], [-92, 20], 0.42, { pole: [0.7, -0.7, 0.2] }), arc(b, [-44, -34], [-94, 20], 0.42, { pole: [0.7, -0.7, 0.2] }), arc(c - 0.3, [-54, -16], [-124, 12], 0.44, { pole: [0.6, -0.7, 0.4] }),
      // and back
      arc(c - 0.18, [-50, -10], [-108, 6], 0.46, { pole: [0.6, -0.7, 0.4] }), arc(c - 0.07, [-18, 0], [-52, 6], 0.55, { pole: [0.7, -0.6, 0.4] }), arc(c, [18, 8], [6, 10], 0.57, { pole: [0.8, -0.5, 0.2] }),
      arc(c + 0.1, [54, 14], [62, 16], 0.56, { pole: [0.7, -0.6, 0] }), arc(c + 0.24, [84, 10], [112, 20], 0.52, { pole: [0.6, -0.6, -0.4] }), arc(c + 0.5, [80, -20], [100, 0], 0.48, { pole: [0.6, -0.5, -0.6] }),
      { t: c + 1.05, ...DRAG }, { t: g, at: [0.4, -0.5, -0.02], way: unit([0.4, -0.55, 0.6]) }, { t: s, at: [0.42, -0.48, -0.02], way: unit([0.4, -0.55, 0.6]) },
      { t: f - 0.05, at: [0.5, -0.12, 0.02], way: unit([0.86, 0.3, 0.3]) }, { t: f + 0.4, at: [0.5, -0.12, 0.02], way: unit([0.86, 0.3, 0.3]) }, { t: T.chest, at: [0.4, -0.5, 0.06], way: unit([0.4, -0.3, 0.8]) },
      { t: T.chest + 0.8, ...DRAG }, { t: h - 0.2, at: [0.4, -0.5, 0.0], way: unit([0.3, -0.6, 0.6]) }, { t: h + 0.2, at: [0.4, -0.5, 0.0], way: unit([0.3, -0.6, 0.6]) }, { t: h + 0.8, ...DRAG }, { t: n - 1.1, ...DRAG },
      ...over(n), arc(n + 0.35, [-12, -50], [-6, -46], 0.54, { pole: [0.8, -0.4, 0] }), { t: n + 1.3, ...DRAG }, { t: z - 1.1, ...DRAG },
      ...over(z, -1.6), arc(z + 0.5, [-10, -46], [-6, -40], 0.54, { pole: [0.8, -0.4, 0] }), { t: z + 1.6, ...DRAG },
    ],
    L: [
      { t: -1, free: true }, { t: a - 0.5, at: [-0.34, -0.3, 0.28], way: [0.1, 0.4, 0.9], w: 0 }, { t: a - 0.2, at: [-0.36, -0.1, 0.36], way: [0.1, 0.6, 0.8] }, { t: a + 0.15, at: [-0.44, -0.28, -0.04], way: [-0.4, 0.2, 0.9] },
      { t: a + 0.9, at: [-0.3, -0.48, 0.12], way: [0, 0.2, 0.98] }, { t: b, at: [-0.3, -0.48, 0.12], way: [0, 0.2, 0.98] }, { t: c - 0.1, at: [-0.34, -0.36, 0.2], way: [0, 0.4, 0.9] }, { t: c + 0.2, at: [-0.42, -0.24, 0.1], way: [-0.3, 0.4, 0.9] },
      { t: c + 1.1, at: [-0.3, -0.5, 0.1], way: [0, 0.2, 0.98] }, { t: d + 0.05, at: [-0.3, -0.48, 0.14], way: [0, 0.3, 0.95] }, { t: g - 0.16, at: [-0.26, -0.1, 0.4], way: [0.5, 0.8, 0.3], pole: [-0.7, -0.6, 0] },
      { t: g, throat: true }, { t: f + 0.35, throat: true }, { t: f + 0.75, at: [-0.34, -0.42, 0.26], way: [0.2, 0.4, 0.9] }, { t: T.chest, at: [-0.4, -0.44, 0.08], way: [0, 0.2, 0.98] }, { t: T.chest + 0.8, at: [-0.3, -0.52, 0.08], way: [0, 0.2, 0.98] },
      { t: e + 0.1, at: [-0.3, -0.5, 0.1], way: [0, 0.2, 0.98] }, { t: h - 0.24, collar: true }, { t: h + 0.03, collar: true }, { t: h + 0.35, at: [-0.34, -0.3, 0.36], way: [0.2, 0.5, 0.9] }, { t: h + 0.9, at: [-0.29, -0.54, 0.06], way: [0, 0.1, 0.98] },
      { t: n - 0.8, at: [-0.29, -0.54, 0.06], way: [0, 0.1, 0.98] }, { t: n - 0.2, at: [-0.38, -0.1, 0.34], way: [0, 0.6, 0.8] }, { t: n + 0.1, at: [-0.42, -0.4, 0.0], way: [-0.2, 0.2, 0.95] }, { t: n + 1.2, at: [-0.29, -0.54, 0.06], way: [0, 0.1, 0.98] }, { t: n + 1.6, free: true },
      { t: z - 1.2, free: true }, { t: z - 0.2, at: [-0.38, -0.1, 0.34], way: [0, 0.6, 0.8] }, { t: z + 0.1, at: [-0.42, -0.4, 0.0], way: [-0.2, 0.2, 0.95] }, { t: z + 1.5, at: [-0.29, -0.54, 0.06], way: [0, 0.1, 0.98] },
    ].map(k => k.throat ? { t: k.t, by: (_, t) => ({ at: neck(t), way: unit([0.95, 0.3, 0]), pole: [-0.8, -0.5, -0.1] }) } : k.collar ? { t: k.t, by: (_, t) => ({ at: four.shown(t, [0.12, 0.02, 0.14]), way: unit([0.9, 0.4, 0]), pole: [-0.7, -0.7, 0] }) } : k),
  }; // prettier-ignore

  // ================================================================ what is thrown at him, and where it lands
  // ---- three blows: the place each arrives at is on him, and the hand that strikes is put where the blade reaches it
  const on = (man, t, part, off, way, reach) => {
    // off: from the middle of that part, as the world lies; way: which way the weapon points when it lands; reach: how far along it that is
    const place = add(hero.part(t, part).at, off),
      dir = unit(way),
      hand = add(place, dir, -reach);
    man.arms = armsOf(man, man.hands, k => (k.cut ? { t: k.t, at: man.seen(k.t, hand), way: man.seen(k.t, dir, true), pole: [0.85, 0, 0.3] } : k)); // prettier-ignore
    return place;
  };
  const onShoulder = on(three, d, 'armL', [-0.03, 0.1, 0.02], [-0.12, 0.05, -1], 0.62),
    onHelm = on(four, e, 'head', [-0.1, 0.2, 0.05], [0.35, 0.16, -1], 0.66),
    onSide = on(five, m, 'head', [0.1, 0.2, 0.03], [-0.86, 0.12, -0.5], 0.55);
  const plate = hero.part(b, 'chest').at;
  G.splice(0, 3, plate[0] + 0.06, plate[1] + 0.2, plate[2] + 0.16);

  // ---- the two bolts
  const held = t => {
    // at the shoulder, pointed at him; or low, or down with its nose on the floor
    const up = line([[-1, 0.75], [0.6, 1], [T.bolt + 0.5, 1], [3.3, 0], [q - 1.6, 0], [q - 0.8, 1], [9e9, 1]], t),
      down = line([[3.2, 0], [4.2, 1], [6.6, 1], [7.6, 0]], t),
      s6 = six.shown(t, [0.12, 0.02, 0.2]),
      goal = hero.part(Math.max(t, 0.5), t < 10 ? 'chest' : 'head').at,
      w1 = unit(sub(add(goal, [0, t < 10 ? 0.16 : 0.14, 0]), s6)),
      w0 = six.shown(t, [-0.3, 0.1, 0.9], true),
      low = six.shown(t, [0.12, -0.3, 0.26]),
      foot = [0.46, 0.46, 18.36],
      at = add(low.map(v => v * (1 - up)), s6, up);
    return { at: at.map((v, i) => v * (1 - down) + foot[i] * down), way: unit(add(add(w0.map(v => v * (1 - up)), w1, up).map(v => v * (1 - down)), [0.02, -1, -0.12], down)) };
  }; // prettier-ignore
  const drops = q + 0.75, // it falls from his hands
    stock = { by: (_, t) => ({ ...held(t), pole: [-0.7, -0.6, 0.2] }) },
    fore = {
      by: (_, t) => {
        const h = held(t);
        return { at: add(add(h.at, h.way, 0.2), [0, -0.02, 0]), way: h.way, pole: [0.6, -0.8, 0] };
      },
    },
    string = {
      by: (_, t) => {
        const h = held(t),
          u = line(
            [
              [4.3, 0],
              [4.6, 0.02],
              [6.2, 0.24],
              [6.6, 0.24],
            ],
            t,
          );
        return {
          at: add(add(h.at, h.way, 0.24 - u), [0.0, 0.02, 0.03]),
          way: [-1, 0.1, 0.1],
          pole: [0.6, 0.4, 0.6],
        };
      },
    },
    pound = (t, k) => ({
      t,
      world: true,
      at: [0.12 - 0.17 * k, 1.52, DOOR - 0.02],
      way: [0, 1, 0.1],
      pole: [-k, -0.6, -0.2],
    }),
    lifts = (t, k) => ({
      t,
      world: true,
      at: [0.12 - 0.2 * k, 1.66, DOOR - 0.3],
      way: [0, 1, -0.2],
      pole: [-k, -0.6, -0.2],
    }),
    beats = [1.75, 2.07, 2.38, 2.68].map(v => q + v).filter(t => t < z - 1.7);
  six.arms = {
    R: [
      { t: -9, ...stock }, { t: drops, ...stock }, { t: drops + 0.3, at: [0.36, -0.2, 0.3], way: [0, 0.8, 0.5] }, ...beats.flatMap((t, i) => (i % 2 ? [] : [lifts(t - 0.13, -1), pound(t, -1)])),
      { t: z - 1.2, at: [0.34, -0.1, 0.26], way: [0.2, 0.9, 0.2] }, { t: z - 0.5, at: [0.16, 0.2, 0.4], way: [-0.5, 0.8, 0.1] }, { t: z - 0.04, at: [0.12, 0.26, 0.38], way: [-0.6, 0.8, 0.1] }, { t: z + 0.14, at: [0.3, -0.2, 0.34], way: [0, 0.6, 0.6] }, { t: z + 0.9, at: [0.32, -0.48, 0.12], way: [0, 0, 1] },
    ],
    L: [
      { t: -9, ...fore }, { t: 4.0, ...fore }, { t: 4.4, ...string }, { t: 6.4, ...string }, { t: 7.4, ...fore }, { t: drops, ...fore }, { t: drops + 0.3, at: [-0.36, -0.1, 0.3], way: [0, 0.8, 0.5] }, ...beats.flatMap((t, i) => (i % 2 ? [lifts(t - 0.13, 1), pound(t, 1)] : [])),
      { t: z - 1.2, at: [-0.36, -0.1, 0.26], way: [-0.2, 0.9, 0.2] }, { t: z - 0.5, at: [-0.12, 0.24, 0.42], way: [0.5, 0.8, 0.1] }, { t: z - 0.04, at: [-0.1, 0.3, 0.4], way: [0.6, 0.8, 0.1] }, { t: z + 0.14, at: [-0.3, -0.2, 0.32], way: [0, 0.6, 0.6] }, { t: z + 0.9, at: [-0.3, -0.5, 0.1], way: [0, 0, 1] },
    ],
  }; // prettier-ignore
  const shoots = (t0, part, off, plateWay, sweep) => {
    const h = held(t0),
      tip = add(h.at, h.way, 0.38);
    let hit = t0 + 0.3,
      goal;
    for (let i = 0; i < 6; i++) {
      goal = add(hero.part(hit, part).at, off);
      hit = t0 + Math.hypot(...sub(goal, tip)) / 52;
    }
    const s = new Shot(t0, tip, aim(tip, goal, 52).v, 0.4),
      way = s.glance(hit, unit(plateWay), sweep, 0.42);
    return { s, hit, goal, way };
  };
  const bolt1 = shoots(T.bolt, 'chest', [0.07, 0.2, 0.16], [-0.75, 0.6, 0.3], [2.6, 3.4, 1.5]),
    bolt2 = shoots(q, 'head', [0.05, 0.22, 0.12], [0.2, 0.9, 0.5], [-2.2, 5.0, -4.5]);
  T.hit1 = bolt1.hit;
  T.hit2 = bolt2.hit;
  hero.jolts.push(
    { t: T.hit1, bend: [-3, 0, 3], k: 12 },
    { t: T.hit2, head: [-14, 0, 0], bend: [-2, 0, 0], k: 10 },
  );

  // ================================================================ where they look
  one.looks = [
    { t: -1, ...of('hero') },
    { t: a, ...of('hero') },
    { t: a + 0.12, to: null },
  ];
  two.looks = [
    { t: -1, ...of('hero') },
    { t: c, ...of('hero') },
    { t: c + 0.12, to: null },
  ];
  three.looks = [{ t: -1, ...of('hero') }, { t: g + 0.1, ...of('hero') }, { t: g + 0.3, to: null }, { t: T.chest - 0.75, to: null }, { t: T.chest - 0.45, ...of('hero') }, { t: T.chest, ...of('hero') }, { t: T.chest + 0.15, to: null }]; // prettier-ignore
  four.looks = [
    { t: -1, ...of('hero') },
    { t: h - 0.02, ...of('hero') },
    { t: h + 0.08, to: null },
  ];
  five.looks = [
    { t: -1, ...of('hero') },
    { t: n, ...of('hero') },
    { t: n + 0.1, to: null },
  ];
  six.looks = [
    { t: -1, ...of('hero') }, { t: 3, ...of('hero') }, { t: 3.6, to: [0.5, 0.3, 18.3] }, { t: 5.2, to: [0.5, 0.3, 18.3] }, { t: 5.5, ...of('hero') }, { t: 5.9, to: [0.5, 0.3, 18.3] }, { t: 7.4, ...of('hero') },
    { t: q + 1.0, ...of('hero') }, { t: q + 1.35, to: [0.1, 1.5, LONG + 1] }, { t: z - 1.75, to: [0.1, 1.5, LONG + 1] }, { t: z - 1.45, ...of('hero') }, { t: z, ...of('hero') }, { t: z + 0.1, to: null },
  ]; // prettier-ignore
  hero.looks = [
    { t: -1, to: [0, 1.5, 20] }, { t: a - 0.5, ...of('one') }, { t: a + 0.3, ...of('one') }, { t: a + 0.8, ...of('two') }, { t: c + 0.4, ...of('two') }, { t: c + 0.9, ...of('three') },
    { t: f + 0.6, to: three, up: 0.3 }, { t: T.chest - 0.1, to: [0, 1.5, 20] }, { t: e - 0.5, ...of('four') }, { t: h + 0.35, ...of('four') }, { t: T.flat + 0.1, to: four, up: 0 }, { t: m + 0.1, to: four, up: 0 },
    { t: m + 0.85, ...of('five') }, { t: n + 0.4, ...of('five') }, { t: n + 1.2, to: five, up: 0 }, { t: n + 1.6, ...of('six') }, { t: z + 0.6, to: six, up: 0.3 }, { t: z + 2, to: six, up: 0.3 }, { t: z + 2.5, to: [0.1, 1.5, 24] },
  ]; // prettier-ignore

  // ================================================================ weapons, and where they come to lie
  const hand = (m, i = 1) => t => m.at(t).hands[i],
    falls = (h, t0, dt, to, way, turns = 1, more = {}) => new Fling(t0, h(t0), t0 + dt, { to: [to[0], 0.025, to[1]], way: unit([way[0], 0, way[1]]), turns, deep: 0, long: 0.93, edge: [way[1], 0, -way[0]], ...more }), // prettier-ignore
    sword1 = falls(hand(one), a + 0.09, 0.62, [-0.9, 7.6], [0.5, 1], 1),
    spear = new Fling(c + 0.03, { ...shaft(c + 0.03), edge: [1, 0, 0] }, c + 0.8, { to: [1.75, 0.025, 6.4], way: unit([0.35, 0, -1]), turns: 0, deep: 0, long: 1.44, balance: 0.3 }),
    sword3 = falls(hand(three), g + 0.28, 0.5, [-1.0, 9.9], [-0.7, 0.8], 0),
    sword4 = falls(hand(four), h + 0.08, 0.6, [-1.35, 14.3], [-0.3, 1], 1),
    mace = falls(hand(five), n + 0.04, 0.5, [1.95, 12.5], [0.6, -0.8], 0, { long: 0.68, balance: 0.4 }),
    bow = new Fling(drops, { ...held(drops), edge: [0, 0.2, 1] }, drops + 0.42, { to: [0.72, 0.03, 18.75], way: unit([0.5, 0, -0.8]), edge: [0.8, 0, 0.5], turns: 0, deep: 0, long: 0.4, balance: 0.05 }); // prettier-ignore
  const things = t => {
    const o = [
        { kind: 'long', id: 'his', ...hand(hero)(t) },
        { kind: 'sword', id: 's1', ...(t < sword1.t0 ? hand(one)(t) : sword1.at(t)) },
        { kind: 'spear', id: 'sp', ...(t < spear.t0 ? { ...shaft(t), edge: [1, 0, 0] } : spear.at(t)) },
        { kind: 'sword', id: 's3', ...(t < sword3.t0 ? hand(three)(t) : sword3.at(t)) },
        { kind: 'sword', id: 's4', ...(t < sword4.t0 ? hand(four)(t) : sword4.at(t)) },
        { kind: 'mace', id: 'ma', ...(t < mace.t0 ? hand(five)(t) : mace.at(t)) },
      ],
      x = t < drops ? held(t) : bow.at(t),
      r = t < drops ? unit(cross(UP, x.way)) : x.edge,
      back = line([[T.bolt, 1], [T.bolt + 0.02, 0], [4.6, 0.02], [6.2, 1], [q, 1], [q + 0.02, 0]], t);
    o.push({ kind: 'crossbow', id: 'xb', at: x.at, way: x.way, edge: r, k: back });
    const lies = [[-9, T.bolt, bolt1], [7.6, q, bolt2]]; // prettier-ignore
    lies.forEach(([from, t0, b], i) => {
      if (t < from) return;
      if (t >= t0) o.push({ kind: 'bolt', id: 'b' + i, ...b.s.at(t) });
      else o.push({ kind: 'bolt', id: 'b' + i, at: add(add(x.at, x.way, -0.02), cross(r, x.way), 0.034), way: x.way, edge: r });
    });
    return o;
  }; // prettier-ignore
  const his = hand(hero),
    tip = t => add(his(t).at, his(t).way, 1.16),
    bursts = [
      [T.hit1, bolt1.goal, bolt1.way, 1], [b, [...G], [-0.8, 0.4, -0.3], 1], [d, onShoulder, [-0.6, 0.6, 0.3], 1], [e, onHelm, [-0.7, 0.6, 0.2], 1], [m, onSide, [0.7, 0.6, 0.2], 1], [T.hit2, bolt2.goal, bolt2.way, 1],
      [n + 0.13, [tip(n + 0.13)[0], 0.05, tip(n + 0.13)[2]], [0.3, 0.8, 0.3], 1],
    ]; // prettier-ignore
  const marks = [T.hit1, a, a + 0.54, b, c, d, g, s + 0.2, f, T.chest, e, h, m, n, T.hit2, z];
  for (const k in men) men[k].soften(marks);
  const mouths = {
    one: [[2.4, -0.6], [3.0, 0.5], [a - 0.5, 0.7], [a - 0.1, 1], [a + 0.1, 0.9], [a + 0.6, 0.6], [a + 1.4, 0.25]],
    two: [[3.6, -0.7], [b - 0.3, -0.8], [b, 0.7], [b + 0.35, 0.4], [c, 0.5], [c + 0.08, 0.95], [c + 0.8, 0.3]],
    three: [[5.4, -0.7], [d - 0.3, 0.3], [d, 0.9], [d + 0.2, 0.3], [g, 0.5], [g + 0.1, 0.8], [l, 0.6], [s, 0.7], [f, 0.95], [f + 0.6, 0.35], [T.chest - 0.2, 0.7], [T.chest + 0.06, 1], [T.chest + 0.8, 0.3]],
    four: [[9, 0], [10, 0.25], [13, 0.2], [e - 0.2, -0.9], [e, 0.8], [e + 0.3, 0.25], [h - 0.1, 0.5], [h + 0.05, 0.9], [T.flat, 0.4]],
    five: [[14, -0.7], [m - 0.3, 0.2], [m, 0.9], [m + 0.25, 0.1], [m + 0.9, 0.35], [n - 0.2, 0.85], [n + 0.06, 1], [n + 0.6, 0.3]],
    six: [[T.bolt, -0.8], [T.hit1 + 0.1, -0.2], [T.hit1 + 0.4, 0.3], [q, -0.8], [T.hit2 + 0.3, 0.5], [q + 1.6, 0.7], [z - 1.4, 0.6], [z - 0.5, 0.8], [z - 0.05, 1], [z + 0.2, 0.7], [z + 1, 0.3]],
  }; // prettier-ignore
  return { T, men, things, bursts, mouths, bolt1, bolt2, G, neck, onShoulder, onHelm, onSide, shaft, beats, DOOR, tip }; // prettier-ignore
}
const line = (l, t) => {
  let i = 0;
  while (i < l.length - 1 && l[i + 1][0] <= t) i++;
  const [a, b] = [l[i], l[i + 1]];
  return !b || t <= a[0] ? a[1] : a[1] + (b[1] - a[1]) * smooth((t - a[0]) / (b[0] - a[0]));
};
// The keys of somebody's arms again, some of them changed: what depends on where the body is can only be asked once the body is there.
function armsOf(_, [L, R], f) {
  const back = l => l.map(({ v, go, fixed, ...o }) => (void v, go, fixed, f(o)));
  return { L: back(L), R: back(R) };
}
(void ahead, dot);

export const worn = (id, trade, kit, main, trim) => {
  const o = outfit(id, { trade, sex: 0, rank: 0.3 }),
    root = c => [16, 8, 0].reduce((s, b) => s * 256 + Math.round(255 * Math.sqrt((((c >> b) & 255) / 255) ** 2.2)), 0);
  return [kit, root(main), root(trim), o.fit[3]];
}; // prettier-ignore
// The guard of a house all wear its red, each in his own way; the man in plate is dark all over.
export const DRESS = {
  hero: { folk: 0, tone: 0.5, build: -0.5, fit: worn(11, 'hunter', KIT.leather, 0x3a3c42, 0x34363c), suit: suit() },
  one: { folk: 1, tone: 0.3, build: 0.4, wear: WEAR.scar, fit: worn(23, 'soldier', KIT.leather + KIT.strips, 0x8a2f24, 0x3c2a20) },
  two: { folk: 2, tone: 0.7, build: -0.2, wear: WEAR.helmet, fit: worn(35, 'soldier', KIT.leather + KIT.strips, 0x7a3126, 0x54422e) },
  three: { folk: 3, tone: 0.15, build: 0.1, fit: worn(52, 'soldier', KIT.cowl + KIT.leather, 0x94402c, 0x2e2621) },
  four: { folk: 1, tone: 0.9, build: 0.7, fit: worn(61, 'soldier', KIT.leather + KIT.strips + KIT.pouch, 0x6e2b28, 0x6a5236) },
  five: { folk: 2, tone: 0.45, build: 0.5, wear: WEAR.helmet, fit: worn(77, 'soldier', KIT.leather, 0x8c3a22, 0x453526) },
  six: { folk: 3, tone: 0.25, build: -0.4, fit: worn(88, 'hunter', KIT.coif + KIT.leather + KIT.pouch, 0x7c3a2e, 0xa08a62) },
}; // prettier-ignore
