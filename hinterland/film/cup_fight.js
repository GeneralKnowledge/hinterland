// The yard before an inn, a man on the bench with a cup, six who have come for him, and a seventh who comes too late. Pure sums (base/staging.js), as duel_fight.js.
// He never hurries and never does two things where one will do: each of them is let come, and what they do is used. So here everything is planned round where he
// is, and the next one's feet are put where his blade will be.
//
// [to the right, up, forwards] as seen from the inn, whose wall is at 0; seconds. hinterland/tests/cup.test.mjs measures whether every blow arrives.
import * as THREE from 'base/vendor/three.module.min.js';
import {
  Keys,
  Man,
  Fling,
  Tumble,
  ahead,
  add,
  sub,
  unit,
  smooth,
  rot,
  own,
  about,
  times,
  turnTo,
} from 'base/staging.js';
import { limbAt, out } from 'base/staged.js';
import { spurt, STUFF } from 'base/spray.js';
import { KINDS } from 'base/pieces.js';
import { KIT } from 'base/clothes.js';
import { AXE, SWORD, shape } from 'base/arms.js';
import { WEAR } from 'base/crowd.js';
import { worn } from './plate_fight.js';
const { sin, cos, atan2, PI, max, min, hypot, abs, round } = Math,
  RAD = PI / 180;
export const T = {
  sip: 1.2,
  down: 2.7, // the cup stands on the bench
  rise: 3.3,
  one: 5.2, // an axe in the bench
  cut: 5.78,
  parry: 7.3,
  spear: 8.0, // in the wrong one
  three: 8.95,
  first: 10.6, // two knives in the air
  second: 11.0,
  leg: 11.6,
  four: 12.45, // behind him, without looking
  c1: 14.0,
  c2: 14.45,
  c3: 14.9,
  five: 15.7,
  eased: 17.6,
  k1: 20.0,
  k2: 20.5,
  k3: 21.1,
  pommel: 22.35,
  slash: 22.95,
  drops: 24.5,
  kneels: 25.2,
  six: 26.4,
  stands: 29.8, // his sword, in the ground
  cup: 31.4,
  drinks: 32.2,
  catch: 34.5,
  belly: 35.2,
  face: 35.85,
  hands: 36.6, // and knees
  kick: 38.2,
  boot: 40.0,
  pours: 41.2,
  sits: 47.0,
  end: 50,
};
// high: its top, counted from the ground where he sits (seat), for the ground falls away a little towards its end; cup.test.mjs measures both
export const BENCH = { at: [1.45, 0.4], long: 2.0, high: 0.504, seat: [1.5, 0.42] },
  WELL = [-1.45, 8.35]; // the middle of it
const yawTo = (a, b) => atan2(b[0] - a[0], b[1] - a[1]) / RAD,
  dir = (az, el) => [sin(az * RAD) * cos(el * RAD), sin(el * RAD), cos(az * RAD) * cos(el * RAD)],
  UP = [0, 1, 0],
  world = (t, at, way, more) => ({ t, world: true, at, way: unit(way), ...more }),
  // a fist on a long arm from its own shoulder, and the blade in it: see plate_fight.js
  arc = (t, [a, e], [b, f], r = 0.5, more) => ({
    t,
    at: add([0.18, 0, 0], dir(a, e), r),
    way: dir(b, f),
    ...more,
  }),
  POLE = { pole: [0.8, -0.4, 0.1] },
  // from over the head straight down
  over = (t, az = 0, low = 0) => [
    arc(t - 0.4, [66, 52], [150, 62], 0.48, { pole: [0.8, 0.2, 0.3] }), arc(t - 0.22, [52, 64], [172, 48], 0.5, { pole: [0.8, 0.3, 0.4] }), arc(t - 0.09, [22 + az, 52], [az, 80], 0.55, { pole: [0.8, 0, 0.4] }),
    arc(t, [2 + az, 6 - low], [az - 2, 8 - low], 0.56, POLE), arc(t + 0.12, [az - 14, -36], [az - 12, -36], 0.53, POLE),
  ], // prettier-ignore
  REST = { at: [0.31, -0.53, 0.06], way: unit([0.1, -0.5, 0.85]), pole: [0.5, -0.4, -0.8] },
  READY = { at: [0.28, -0.28, 0.32], way: unit([-0.05, 0.72, 0.68]) },
  LOW = { at: [-0.3, -0.5, 0.1], way: [0, 0.1, 0.98] },
  LOWR = { at: [0.31, -0.5, 0.1], way: [0, 0.1, 0.98] },
  F = (a = 0.16, b = -0.16, w = 0.16) => ({ L: [-w, a], R: [w, b] }), // feet, as they face
  UPRIGHT = { lean: [0.02, 0], bend: [2, 0, 0] };

export function fight() {
  const men = {},
    of = (n, up = 0.6) => ({ to: men[n], up });

  // ================================================================ he
  const K = new Keys(),
    SEAT = { p: [1.5, 0.42], h: 0.57 };
  K.key(-2, { ...SEAT, face: 6, lean: [-0.04, 0], bend: [8, 0, 0], L: [-0.19, 0.5], R: [0.17, 0.44] })
    .key(2.2, { lean: [-0.02, 0], bend: [8, 0, 0] })
    .key(T.down, { lean: [0.05, 0.05], bend: [10, 6, 12] })
    .key(T.rise - 0.1, { lean: [0.06, 0], bend: [10, 0, 0] })
    .key(T.rise + 0.35, { p: [1.5, 0.6], h: 0.62, lean: [0.42, 0], bend: [16, 0, 0] })
    .key(T.rise + 0.95, { p: [1.5, 0.86], h: 0.945, face: 4, ...UPRIGHT, R: [0.17, 0.16], long: 0.4 })
    // the first: one step to the side, and what falls past him is a neck
    .key(T.one - 0.42, { p: [1.48, 0.88], h: 0.94, face: 6, ...UPRIGHT })
    .key(T.one - 0.06, { p: [0.6, 1.14], h: 0.92, face: 40, lean: [0.0, -0.04], bend: [0, 0, 14], L: [-0.24, 0.02], R: [0.14, 0.0], long: 0.3 })
    .key(T.cut - 0.2, { p: [0.44, 1.16], h: 0.94, face: 72, lean: [-0.03, 0], bend: [-8, 0, 20], L: [-0.16, 0.2], R: [0.18, -0.16], long: 0.28 })
    .key(T.cut, { p: [0.48, 1.16], h: 0.9, face: 82, lean: [0.14, 0], bend: [12, 0, -8] })
    .key(T.cut + 0.14, { p: [0.49, 1.16], h: 0.88, lean: [0.17, 0], bend: [16, 0, -14] })
    .key(T.cut + 0.6, { p: [0.42, 1.26], h: 0.93, face: 50, ...UPRIGHT, R: [0.17, 0.05], long: 0.35 })
    // the second and the third: what one of them does is of use against the other
    .key(6.85, { p: [0.12, 1.66], h: 0.93, face: -12, ...UPRIGHT, ...F(0.18, -0.16), long: 0.4 })
    .key(T.parry - 0.16, { p: [0.12, 1.7], h: 0.92, face: -14, lean: [0.02, 0], bend: [0, 0, 16] })
    .key(T.parry, { p: [0.12, 1.72], h: 0.91, face: -14, lean: [0.05, 0], bend: [2, 0, 4] })
    .key(T.parry + 0.3, { p: [-0.02, 1.78], h: 0.92, face: 6, lean: [0.02, -0.03], bend: [2, 0, 24], L: [-0.26, 0.02], long: 0.28 })
    .key(T.spear - 0.12, { p: [-0.42, 1.8], h: 0.91, face: 62, lean: [0.0, -0.05], bend: [2, 0, 16], ...F(0.12, -0.16, 0.18), long: 0.3 })
    .key(T.spear + 0.25, { p: [-0.44, 1.84], h: 0.93, face: 52, ...UPRIGHT })
    .key(T.three - 0.3, { p: [-0.36, 2.5], h: 0.94, face: 38, lean: [-0.02, 0], bend: [-6, 0, 24], L: [-0.14, 0.26], long: 0.4 })
    .key(T.three - 0.08, { p: [-0.26, 2.72], h: 0.93, face: 36, lean: [0.05, 0], bend: [-2, 0, 14], R: [0.18, 0.2], long: 0.28 })
    .key(T.three, { p: [-0.22, 2.78], h: 0.9, face: 36, lean: [0.12, 0], bend: [10, 0, -6] })
    .key(T.three + 0.14, { p: [-0.2, 2.8], h: 0.88, lean: [0.15, 0], bend: [14, 0, -24] })
    .key(T.three + 0.7, { p: [-0.22, 2.8], h: 0.94, face: 10, ...UPRIGHT, L: [-0.17, 0.06], long: 0.35 })
    // the fourth: two knives. He leans back from one, steps back from the other, and goes by
    .key(T.first - 0.3, { p: [-0.2, 2.8], h: 0.93, face: -38, ...UPRIGHT, ...F(0.14, -0.18), long: 0.4 })
    .key(T.first, { p: [-0.16, 2.74], h: 0.92, face: -42, lean: [-0.2, 0.02], bend: [-10, 0, 0], head: [-6, 0, 0] })
    .key(T.first + 0.2, { p: [-0.12, 2.68], h: 0.93, lean: [-0.06, 0], bend: [0, 0, 0], head: [0, 0, 0] })
    .key(T.second, { p: [0.04, 2.48], h: 0.92, face: -44, lean: [-0.18, -0.04], bend: [-8, 0, 0], R: [0.2, -0.2], long: 0.3 })
    .key(T.second + 0.25, { p: [0.06, 2.46], h: 0.93, face: -40, lean: [0, 0], bend: [0, 0, 20], L: [-0.18, 0.2], long: 0.24 })
    .key(T.leg - 0.12, { p: [-0.12, 2.7], h: 0.86, face: -34, lean: [0.12, 0.06], bend: [10, 4, 24], R: [0.24, 0.32], long: 0.26 })
    .key(T.leg, { p: [-0.2, 2.9], h: 0.8, face: -36, lean: [0.2, 0.1], bend: [14, 6, 2] })
    .key(T.leg + 0.16, { p: [-0.06, 3.2], h: 0.82, face: -26, lean: [0.16, 0.06], bend: [12, 4, -14], L: [-0.1, 0.42], long: 0.26 })
    .key(T.leg + 0.5, { p: [0.02, 3.78], h: 0.93, face: 18, lean: [0.03, 0], bend: [4, 0, 0], ...F(0.12, -0.12), long: 0.3 })
    .key(T.four - 0.2, { p: [0.02, 3.82], h: 0.94, face: 34, ...UPRIGHT })
    .key(T.four, { p: [-0.02, 3.74], h: 0.92, face: 34, lean: [-0.08, 0], bend: [0, 0, 8], R: [0.18, -0.22], long: 0.2 })
    .key(T.four + 0.45, { p: [-0.02, 3.76], h: 0.93, face: 32, lean: [-0.02, 0], bend: [0, 0, 4] })
    .key(T.four + 0.7, { p: [0.0, 3.84], h: 0.94, face: 4, ...UPRIGHT })
    // the fifth: three steps, three blows, all with one hand
    .key(T.c1 - 0.84, { p: [-0.16, 4.28], h: 0.94, face: -14, ...UPRIGHT, ...F(-0.1, 0.24), long: 0.34 })
    .key(T.c1 - 0.4, { p: [-0.42, 4.86], h: 0.93, face: -20, ...UPRIGHT, L: [-0.16, 0.2], long: 0.5 })
    .key(T.c1, { p: [-0.5, 5.02], h: 0.93, face: -20, lean: [0.04, 0], bend: [2, 0, 6], R: [0.17, 0.02], long: 0.3 })
    .key(T.c2, { p: [-0.62, 5.4], h: 0.93, face: -19, lean: [0.05, 0], bend: [2, 0, -4], L: [-0.17, 0.2], long: 0.32 })
    .key(T.c3, { p: [-0.74, 5.78], h: 0.93, face: -19, lean: [0.05, 0], bend: [2, 0, 6], R: [0.17, 0.18], long: 0.32 })
    .key(T.five - 0.24, { p: [-0.78, 5.9], h: 0.93, face: -20, lean: [-0.03, 0], bend: [-2, 0, 24], ...F(0.1, -0.16), long: 0.3 })
    .key(T.five, { p: [-0.9, 6.28], h: 0.9, face: -20, lean: [0.12, 0], bend: [6, 0, -8], R: [0.16, 0.34], long: 0.22 })
    .key(T.five + 0.5, { p: [-1.02, 6.6], h: 0.92, face: -20, lean: [0.06, 0], bend: [6, 0, 0], L: [-0.18, 0.1], long: 0.35 })
    .key(T.eased - 0.4, { p: [-1.02, 6.66], h: 0.62, face: -22, lean: [0.42, 0], bend: [18, 0, 0], head: [-6, 0, 0] })
    .key(T.eased + 0.3, { p: [-1.02, 6.66], h: 0.6, lean: [0.42, 0], bend: [18, 0, 0], head: [0, 0, 0] })
    .key(T.eased + 1.1, { p: [-0.9, 6.42], h: 0.94, face: 20, ...UPRIGHT, R: [0.17, 0.0], long: 0.4 })
    // the one who sent them. This one can do it
    .go(T.eased + 1.15, T.k1 - 0.45, [1.3, 6.25], { clip: 'walk', wide: 1.05, slow: 0.3, speed: 0.3, lean: [0.03, 0], h: 0.94, foot: 0.2, fade: [0.3, 0.25] })
    .key(T.k1 - 0.16, { p: [1.42, 6.24], h: 0.92, face: 86, lean: [0.03, 0], bend: [0, 0, 18], ...F(0.2, -0.18), long: 0.28 })
    .key(T.k1, { p: [1.46, 6.24], h: 0.91, face: 86, lean: [0.06, 0], bend: [4, 0, 2] })
    .key(T.k2 - 0.16, { p: [1.4, 6.22], h: 0.9, face: 84, lean: [0.0, 0], bend: [4, 0, -14], R: [0.2, -0.26], long: 0.25 })
    .key(T.k2, { p: [1.4, 6.22], h: 0.87, face: 84, lean: [0.08, 0], bend: [8, 0, -4] })
    .key(T.k3 - 0.2, { p: [1.46, 6.22], h: 0.93, face: 86, lean: [-0.02, 0], bend: [-2, 0, 20], L: [-0.18, 0.26], long: 0.25 })
    .key(T.k3, { p: [1.62, 6.22], h: 0.9, face: 88, lean: [0.12, 0], bend: [4, 0, 0], R: [0.2, -0.12], long: 0.25 })
    .key(T.k3 + 0.6, { p: [1.72, 6.22], h: 0.89, face: 90, lean: [0.18, 0], bend: [4, 0, 4] })
    .key(T.pommel - 0.18, { p: [1.68, 6.22], h: 0.9, face: 92, lean: [0.1, 0], bend: [0, 0, 26] })
    .key(T.pommel, { p: [1.84, 6.2], h: 0.92, face: 86, lean: [0.12, 0], bend: [4, 0, -14] })
    .key(T.slash - 0.22, { p: [1.9, 6.06], h: 0.92, face: 98, lean: [0.0, 0], bend: [0, 0, -30], R: [0.2, 0.2], long: 0.3 })
    .key(T.slash, { p: [2.3, 5.72], h: 0.87, face: 98, lean: [0.1, 0], bend: [6, 0, 2], L: [-0.14, 0.46], long: 0.3 })
    .key(T.slash + 0.16, { p: [2.75, 5.6], h: 0.86, face: 100, lean: [0.12, 0], bend: [6, 0, 30], R: [0.16, 0.5], long: 0.3 })
    .key(T.slash + 0.5, { p: [3.2, 5.52], h: 0.89, face: 100, lean: [0.05, 0], bend: [2, 0, 34], L: [-0.18, 0.18], long: 0.3 })
    .key(T.drops + 0.3, { p: [3.22, 5.52], h: 0.9, face: 100, lean: [0.03, 0], bend: [2, 0, 30] })
    // he waits until it is over, cleans the blade on his sleeve, and goes back to his cup
    .key(T.six - 0.6, { p: [3.22, 5.5], h: 0.94, face: 118, ...UPRIGHT, R: [0.17, -0.1], long: 0.5 })
    .key(T.six + 0.8, { p: [3.22, 5.5], h: 0.945, face: 138, ...UPRIGHT, L: [-0.17, 0.08], long: 0.5 })
    .go(T.six + 1.7, T.stands - 0.3, [2.9, 2.72], { clip: 'walk', wide: 1.05, slow: 0.4, speed: 0.4, lean: [0.03, 0], h: 0.94, foot: 0.15, fade: [0.35, 0.3] })
    .key(T.stands, { p: [2.88, 2.6], h: 0.9, face: 196, lean: [0.12, 0.05], bend: [10, 4, -10], ...F(0.16, -0.14), long: 0.28 })
    .key(T.stands + 0.3, { p: [2.86, 2.55], h: 0.92, lean: [0.08, 0.03], bend: [6, 2, -4] })
    .go(T.stands + 0.35, T.cup - 0.3, [1.92, 1.06], { clip: 'walk', wide: 1.0, slow: 0.35, speed: 0.35, lean: [0.03, 0], h: 0.94, foot: 0.4, fade: [0.25, 0.25] })
    .key(T.cup, { p: [1.88, 1.0], h: 0.88, face: 192, lean: [0.26, 0], bend: [18, 0, 0], ...F(0.12, -0.12), long: 0.25 })
    .key(T.cup + 0.6, { p: [1.94, 1.1], h: 0.945, face: 282, ...UPRIGHT, L: [-0.17, 0.05], R: [0.17, -0.05], long: 0.4 })
    .key(T.drinks, { p: [1.98, 1.2], h: 0.945, face: 352, lean: [-0.02, 0], bend: [0, 0, 0], L: [-0.17, 0.06], R: [0.17, -0.08], long: 0.45 })
    // the seventh: he puts nothing down for him
    .key(T.catch - 0.3, { p: [1.98, 1.3], h: 0.94, face: 350, ...UPRIGHT })
    .key(T.catch, { p: [1.98, 1.42], h: 0.93, face: 346, lean: [0.02, 0], bend: [0, 0, -22], ...F(-0.06, 0.2), long: 0.26 })
    .key(T.catch + 0.36, { p: [2.0, 1.44], h: 0.92, face: 350, lean: [0.0, 0.04], bend: [4, 0, 4] })
    .key(T.belly - 0.14, { p: [1.98, 1.46], h: 0.94, face: 348, lean: [-0.06, -0.03], bend: [2, 0, 6] })
    .key(T.belly, { p: [1.94, 1.6], h: 0.96, face: 348, lean: [-0.14, 0], bend: [16, 0, 0], R: [0.06, 0.42, 0.52], long: 0.2 })
    .key(T.belly + 0.26, { p: [1.92, 1.66], h: 0.93, lean: [0.02, 0], bend: [2, 0, 14], R: [0.18, -0.06], long: 0.24 })
    .key(T.face - 0.14, { p: [1.92, 1.68], h: 0.92, face: 352, lean: [0.0, 0], bend: [0, 0, 34] })
    .key(T.face, { p: [1.9, 1.82], h: 0.91, face: 346, lean: [0.12, 0], bend: [6, 0, -26], L: [-0.16, 0.24], long: 0.2 })
    .key(T.face + 0.5, { p: [1.9, 1.84], h: 0.94, face: 346, ...UPRIGHT, R: [0.16, -0.02], long: 0.35 })
    .key(T.kick - 0.9, { p: [1.88, 1.96], h: 0.945, face: 344, ...UPRIGHT })
    .key(T.kick - 0.5, { p: [1.84, 2.2], h: 0.945, face: 342, ...UPRIGHT, L: [-0.15, 0.16], long: 0.45 })
    .key(T.kick - 0.16, { p: [1.8, 2.3], h: 0.95, face: 342, lean: [-0.06, -0.03], bend: [4, 0, 6], R: [0.14, -0.3, 0.24], long: 0.24 })
    .key(T.kick, { p: [1.76, 2.42], h: 0.94, face: 342, lean: [-0.16, 0], bend: [10, 0, -8], R: [0.04, 0.6, 0.36], long: 0.15 })
    .key(T.kick + 0.4, { p: [1.74, 2.5], h: 0.94, face: 342, ...UPRIGHT, R: [0.17, 0.2], long: 0.32 })
    .key(T.boot - 0.6, { p: [1.6, 3.06], h: 0.94, face: 340, ...UPRIGHT, L: [-0.15, 0.12], long: 0.5 })
    .key(T.boot - 0.22, { p: [1.56, 3.1], h: 0.95, face: 338, lean: [-0.02, -0.03], bend: [4, 0, 0], R: [0.1, 0.4, 0.44], long: 0.32 })
    .key(T.boot, { p: [1.53, 3.2], h: 0.95, lean: [0.06, 0], bend: [8, 0, 0], R: [0.08, 0.5, 0.22], long: 0.2 })
    .key(T.pours - 0.3, { p: [1.53, 3.22], h: 0.94, lean: [0.12, 0], bend: [10, 0, 0], head: [10, 0, 0] })
    .key(T.pours + 1.4, { p: [1.53, 3.22], h: 0.94, lean: [0.12, 0], bend: [10, 0, 0], head: [10, 0, 0] })
    .key(T.pours + 1.9, { p: [1.6, 3.1], h: 0.945, face: 346, ...UPRIGHT, head: [0, 0, 0], R: [0.18, 0.0], long: 0.45 })
    .key(T.pours + 2.5, { p: [1.66, 3.0], h: 0.945, face: 440, ...UPRIGHT, L: [-0.17, 0.1], R: [0.17, -0.05], long: 0.45 })
    .go(T.pours + 2.55, T.sits - 0.95, [1.96, 0.95], { clip: 'walk', wide: 1.05, slow: 0.35, speed: 0.4, lean: [0.02, 0], h: 0.94, face: 532, foot: 0.1, fade: [0.3, 0.3] })
    .key(T.sits - 0.5, { p: [1.98, 0.82], h: 0.94, face: 712, ...UPRIGHT, L: [-0.18, 0.12], R: [0.18, 0.1], long: 0.4 })
    .key(T.sits - 0.12, { p: [1.98, 0.6], h: 0.66, lean: [0.36, 0], bend: [14, 0, 0] })
    .key(T.sits + 0.1, { p: [1.98, 0.43], h: 0.57, lean: [0.2, 0], bend: [12, 0, 0] })
    .key(T.sits + 1.0, { p: [1.98, 0.42], h: 0.57, lean: [-0.04, 0], bend: [8, 0, 0] }); // prettier-ignore
  const he = (men.he = new Man('he', K, {
    alive: [[-9, 0.8], [T.rise + 1, 0.4], [T.pommel, 0.2], [T.slash + 0.5, 1.3], [T.six + 1, 0.8], [T.boot, 0.9]],
    jolts: [
      { t: T.cut, bend: [-3, 0, 2], k: 11 }, { t: T.parry, bend: [-3, 0, 4], k: 12 }, { t: T.three, bend: [-2, 0, -4], k: 11 }, { t: T.leg, bend: [0, 0, -3], k: 11 }, { t: T.four, bend: [2, 0, 3], k: 11 },
      { t: T.c1, bend: [-2, 0, 3], k: 12 }, { t: T.c2, bend: [-2, 0, -3], k: 12 }, { t: T.c3, bend: [-2, 0, 3], k: 12 }, { t: T.five, bend: [-3, 0, 0], k: 11 }, { t: T.k1, bend: [-4, 0, 5], head: [2, 0, 0], k: 10 }, { t: T.k2, bend: [-4, 0, -5], k: 10 },
      { t: T.k3, bend: [-6, 0, 3], k: 9 }, { t: T.pommel, bend: [-3, 0, 4], k: 11 }, { t: T.slash, bend: [0, 0, -4], k: 11 }, { t: T.catch, bend: [-3, 0, 3], k: 11 }, { t: T.belly, bend: [-3, 0, 0], k: 11 }, { t: T.face, bend: [-3, 0, 4], k: 11 }, { t: T.kick, bend: [-3, 0, 0], k: 11 },
    ],
  })); // prettier-ignore

  // ================================================================ the six; they look at him: face 180
  // ---- the first: an axe over his head, and it goes into the bench
  const K1 = new Keys(),
    a = T.one,
    A = T.cut;
  K1.key(-2, { p: [2.0, 6.0], h: 0.93, face: 190, ...UPRIGHT, ...F(0.06, -0.08, 0.18) })
    .key(3.7, { h: 0.92, bend: [6, 0, 0] })
    .go(4.0, a - 0.3, [1.52, 2.1], { clip: 'jog', wide: 1.4, slow: 0, speed: 0.4, lean: [0.12, 0], fade: [0.25, 0.14] })
    .key(a - 0.16, { p: [1.50, 1.86], h: 0.93, face: 184, lean: [0.02, 0], bend: [-14, 0, 4], L: [-0.18, 0.3], R: [0.18, -0.2], long: 0.14 })
    .key(a, { p: [1.48, 1.5], h: 0.76, face: 184, lean: [0.5, 0], bend: [28, 0, 0], head: [-6, 0, 0], R: [0.2, 0.0], long: 0.14 })
    .key(a + 0.14, { p: [1.48, 1.48], h: 0.75, lean: [0.5, 0], bend: [26, 0, 0], head: [-10, 0, 0] })
    .key(a + 0.36, { p: [1.48, 1.52], h: 0.8, lean: [0.42, 0], bend: [20, 0, 4], head: [-8, 0, 0] }) // it will not come out
    .key(A, { p: [1.48, 1.5], h: 0.78, lean: [0.46, 0], bend: [22, 0, 2], head: [0, 0, 0] })
    .key(A + 0.12, { p: [1.48, 1.46], h: 0.7, lean: [0.62, 0], bend: [30, 0, 0], head: [26, 0, 0] })
    .key(A + 0.42, { p: [1.50, 1.24], h: 0.5, up: unit([0, 0.42, -0.9]), front: unit([0, -0.9, -0.42]), bend: [10, 0, 0], head: [16, 0, 0], L: 'free', R: 'free', long: 0.1 })
    .key(A + 0.62, { p: [1.50, 1.14], h: 0.42, up: unit([0, 0.22, -0.97]), front: unit([0, -0.97, -0.22]), bend: [2, 0, 0], head: [10, 0, 10], at: true, L: [1.66, 1.72, 0.05], R: [1.32, 1.76, 0.05], long: 0.2 })
    .key(A + 1.3, { p: [1.50, 1.12], h: 0.36, up: unit([0, 0.26, -0.96]), front: unit([0, -0.96, -0.26]), bend: [0, 0, 0], head: [16, 0, 24] }); // prettier-ignore
  const axe = t => {
    const s = smooth((t - 3.6) / 0.5),
      up = smooth((t - a + 0.75) / 0.4),
      down = min(1, max(0, (t - a + 0.17) / 0.17)) ** 1.6,
      m = one0.shown,
      low = [one0.shown(t, [0.24, -0.38, 0.3]), one0.shown(t, [-0.5, 0.72, 0.4], true)],
      hi = [one0.shown(t, [0.12, 0.42, -0.02]), one0.shown(t, [0.1, 0.5, -0.86], true)],
      hit = [add([1.44, 0.5, 0.44], unit([0.02, 0.5, 0.86]), 0.62), [-0.02, -0.5, -0.86]],
      u = (A0, B, k) => [0, 1].map(i => A0[i].map((v, c) => v * (1 - k) + B[i][c] * k));
    void (s, m);
    const [at, way] = u(u(low, hi, up), hit, down);
    return { at, way: unit(way) };
  }; // prettier-ignore
  const one0 = (men.one = new Man('one', K1, {
    alive: [[-9, 1], [3.9, 0], [A + 1, 0]],
    jolts: [{ t: a, bend: [-8, 0, 0], head: [10, 0, 0], k: 9 }, { t: A, head: [22, 0, 0], bend: [8, 0, 0], k: 8 }],
  })); // prettier-ignore
  one0.arms = {
    R: [{ t: -9, by: (_, t) => ({ ...axe(t), pole: [-0.8, -0.3, 0] }) }, { t: A + 0.02, by: (_, t) => ({ ...axe(t), pole: [-0.8, -0.3, 0] }) }, { t: A + 0.3, at: [0.3, 0.2, 0.3], way: [0, 0.9, 0.3] }, { t: A + 0.62, at: [0.42, 0.3, 0.1], way: [0.2, 0.9, 0] }, { t: A + 1.4, at: [0.44, 0.28, 0.14], way: [0.2, 0.9, 0] }],
    L: [{ t: -9, by: (_, t) => { const x = axe(t); return { at: add(x.at, x.way, 0.24), way: x.way, pole: [0.8, -0.4, 0] }; } }, { t: A + 0.02, by: (_, t) => { const x = axe(t); return { at: add(x.at, x.way, 0.24), way: x.way, pole: [0.8, -0.4, 0] }; } }, { t: A + 0.3, at: [-0.34, 0.1, 0.3], way: [0, 0.9, 0.3] }, { t: A + 0.62, at: [-0.4, 0.34, 0.12], way: [-0.2, 0.9, 0] }, { t: A + 1.4, at: [-0.36, 0.36, 0.16], way: [-0.2, 0.9, 0] }],
  }; // prettier-ignore

  // ---- the second: a sword; he is met, taken by the arm and put where the spear comes
  const K2 = new Keys(),
    b = T.parry,
    c = T.spear;
  K2.key(-2, { p: [-0.5, 5.6], h: 0.93, face: 176, ...UPRIGHT, ...F(0.08, -0.08) })
    .key(5.9, { p: [-0.5, 5.5], h: 0.91 })
    .go(6.1, b - 0.3, [-0.18, 3.2], { clip: 'jog', wide: 1.2, slow: 0.15, speed: 0.4, lean: [0.1, 0], fade: [0.3, 0.2] })
    .key(b - 0.17, { p: [-0.16, 3.1], h: 0.93, face: 170, lean: [0, 0], bend: [-10, 0, 20], L: [-0.17, 0.24], R: [0.17, -0.2], long: 0.18 })
    .key(b, { p: [-0.14, 2.96], h: 0.89, face: 168, lean: [0.12, 0], bend: [8, 0, -8] })
    .key(b + 0.22, { p: [-0.06, 2.8], h: 0.9, face: 168, lean: [0.16, 0.05], bend: [6, 0, -16] })
    // pulled past him
    .key(c - 0.2, { p: [0.3, 2.42], h: 0.89, face: 172, lean: [0.2, -0.04], bend: [4, 0, -10], ...F(0.24, -0.18), long: 0.26 })
    .key(c, { p: [0.4, 2.26], h: 0.91, face: 178, lean: [0.04, 0], bend: [-14, 0, 0], head: [-22, 0, 0], R: [0.17, 0.1], long: 0.16 })
    .key(c + 0.12, { p: [0.4, 2.2], h: 0.92, lean: [0.03, 0], bend: [-22, 0, 4], head: [-28, 0, 0] })
    .key(c + 0.7, { p: [0.4, 2.22], h: 0.8, lean: [0.06, 0], bend: [-6, 0, 0], head: [10, 0, 0] })
    .key(T.three + 0.06, { p: [0.4, 2.2], h: 0.72, lean: [0.12, 0], bend: [4, 0, 0], head: [22, 0, 0] })
    .key(T.three + 0.5, { p: [0.4, 2.08], h: 0.48, lean: [0.3, 0.04], bend: [18, 0, 0], head: [26, 0, 0], at: true, L: [0.55, 2.5, 0.06], R: [0.25, 2.56, 0.06], long: 0.3 })
    .key(T.three + 0.9, { p: [0.42, 1.98], h: 0.15, up: unit([0.12, 0.05, -1]), front: unit([-0.2, -1, 0]), bend: [0, 0, 0], head: [-4, 0, 34], at: true, L: [0.62, 2.8, 0.05], R: [0.32, 2.84, 0.05], long: 0.3 }); // prettier-ignore
  const two = (men.two = new Man('two', K2, {
    alive: [[-9, 1], [5.9, 0], [c, 0]],
    jolts: [{ t: b, bend: [-6, 0, 6], k: 10 }, { t: c, bend: [-12, 0, 0], head: [-16, 0, 0], k: 7 }, { t: T.three + 0.9, head: [-14, 0, 0] }],
  })); // prettier-ignore

  // ---- the third: a spear, and he does what he was told to do
  const K3 = new Keys(),
    d = T.three;
  K3.key(-2, { p: [-1.7, 6.6], h: 0.93, face: 170, ...UPRIGHT, bend: [4, 0, 26], ...F(0.2, -0.2) })
    .key(5.9, { h: 0.91 })
    .go(6.2, c - 0.5, [0.36, 4.1], { clip: 'jog', wide: 1.2, slow: 0.25, speed: 0.4, lean: [0.1, 0], fade: [0.3, 0.2] })
    .key(c - 0.24, { p: [0.4, 4.0], h: 0.9, face: 180, lean: [-0.03, 0], bend: [0, 0, 32], ...F(0.26, -0.24), long: 0.24 })
    .key(c, { p: [0.42, 3.72], h: 0.84, face: 180, lean: [0.18, 0], bend: [8, 0, 10], L: [-0.15, 0.4], long: 0.2 })
    .key(c + 0.2, { p: [0.42, 3.72], h: 0.86, lean: [0.12, 0], bend: [4, 0, 14] })
    // he did not mean to
    .key(c + 0.5, { p: [0.42, 3.82], h: 0.91, lean: [-0.06, 0], bend: [-4, 0, 14], head: [-4, 0, 0] })
    .key(d - 0.1, { p: [0.44, 3.84], h: 0.9, lean: [-0.1, 0], bend: [-6, 0, 10], head: [-8, 0, 0] })
    .key(d, { p: [0.44, 3.86], h: 0.9, face: 186, lean: [-0.08, 0], bend: [-2, 0, 6] })
    .key(d + 0.1, { p: [0.5, 3.92], h: 0.89, face: 200, lean: [-0.06, 0.12], bend: [10, 14, 24], head: [16, 10, 10] })
    .key(d + 0.4, { p: [0.58, 4.4], h: 0.8, face: 240, lean: [-0.16, 0.3], bend: [10, 10, 22], head: [10, 0, 10], L: 'free', R: 'free', long: 0.12 })
    .key(d + 0.8, { drop: 1, p: [0.55, 4.96], h: 0.15, face: 260, up: unit([0.06, 0.06, 0.99]), front: unit([0.5, 0.8, -0.1]), bend: [4, 0, 0], head: [6, 0, 0], at: true, L: [0.44, 4.08, 0.05], R: [0.76, 4.2, 0.05], long: 0.35 })
    .key(d + 1.5, { p: [0.55, 4.98], h: 0.14, up: unit([0.06, 0.04, 0.99]), front: unit([0.2, 1, -0.05]), head: [0, 0, -34] }); // prettier-ignore
  const three = (men.three = new Man('three', K3, {
    alive: [[-9, 1], [6, 0], [c + 0.3, 2], [d, 0]],
    jolts: [{ t: c, bend: [-6, 0, 0], k: 10 }, { t: d, bend: [12, 8, 12], head: [12, 10, 0] }, { t: d + 0.8, head: [16, 0, 0], bend: [-6, 0, 0] }],
  })); // prettier-ignore

  // ---- the fourth: two knives, and quick
  const K4 = new Keys(),
    e = T.first,
    e2 = T.second,
    g = T.leg,
    h = T.four;
  K4.key(-2, { p: [-3.3, 5.4], h: 0.9, face: 148, lean: [0.04, 0], bend: [8, 0, 0], ...F(0.12, -0.12) })
    .key(9.0, { h: 0.88 })
    .go(9.25, e - 0.32, [-1.12, 3.92], { clip: 'jog', wide: 1.2, slow: 0.2, speed: 0.4, lean: [0.12, 0], h: 0.9, fade: [0.3, 0.2] })
    .key(e - 0.14, { p: [-1.06, 3.82], h: 0.9, face: 140, lean: [0.04, 0], bend: [2, 0, 34], L: [-0.18, 0.2], R: [0.18, -0.16], long: 0.16 })
    .key(e, { p: [-0.96, 3.66], h: 0.86, face: 140, lean: [0.14, 0], bend: [8, 0, -10] })
    .key(e + 0.16, { p: [-0.92, 3.6], h: 0.87, face: 138, lean: [0.12, 0], bend: [6, 0, -36], R: [0.2, 0.26], long: 0.16 })
    .key(e2, { p: [-0.78, 3.42], h: 0.86, face: 138, lean: [0.14, 0], bend: [8, 0, 14] })
    .key(e2 + 0.16, { p: [-0.76, 3.4], h: 0.87, lean: [0.1, 0], bend: [6, 0, 34], L: [-0.18, 0.2], long: 0.18 })
    .key(g - 0.2, { p: [-0.76, 3.38], h: 0.89, face: 142, lean: [0.02, 0], bend: [-2, 0, 30] })
    .key(g, { p: [-0.7, 3.28], h: 0.86, face: 142, lean: [0.14, 0], bend: [8, 0, 0] })
    // the leg is gone from under him
    .key(g + 0.14, { p: [-0.68, 3.24], h: 0.74, lean: [0.12, -0.12], bend: [16, -10, 0], head: [-10, 0, 0] })
    .key(g + 0.42, { p: [-0.66, 3.2], h: 0.5, face: 140, lean: [0.06, -0.06], bend: [10, -4, 0], head: [-6, 0, 0], L: [-0.14, -0.42, 0.08], R: [0.18, 0.16], long: 0.2 })
    .key(h - 0.16, { p: [-0.66, 3.2], h: 0.5, face: 128, lean: [0.03, 0], bend: [-2, 0, -30], head: [-10, 0, -20] })
    .key(h, { p: [-0.66, 3.2], h: 0.5, face: 124, lean: [0.0, 0], bend: [6, 0, -24], head: [6, 0, 0] })
    .key(h + 0.4, { p: [-0.67, 3.19], h: 0.49, lean: [0.0, 0], bend: [14, 0, -14], head: [24, 0, 0] })
    .key(h + 0.62, { p: [-0.72, 3.16], h: 0.46, lean: [-0.1, 0.1], bend: [10, 6, -8], head: [20, 8, 0] })
    .key(h + 1.15, { drop: 1, p: [-0.98, 3.02], h: 0.15, up: unit([-0.8, 0.06, -0.55]), front: unit([0.4, 0.35, -0.8]), bend: [14, 0, 0], head: [12, 0, 0], at: true, L: [-0.5, 3.56, 0.05], R: [-0.36, 3.2, 0.05], long: 0.4 }); // prettier-ignore
  const four = (men.four = new Man('four', K4, {
    alive: [[-9, 1.2], [9, 0], [g + 0.4, 2.4], [h, 0]],
    jolts: [{ t: g, bend: [8, -8, 0], head: [-14, 0, 0] }, { t: h, bend: [10, 0, 0], head: [-14, 0, 0], k: 7 }, { t: h + 1.15, head: [10, 0, 0] }],
    arms: {
      R: [
        { t: -2, at: [0.3, -0.24, 0.3], way: [-0.1, 0.3, 0.95] }, { t: 9.9, at: [0.3, -0.2, 0.3], way: [-0.1, 0.4, 0.9] }, arc(e - 0.14, [70, 6], [40, 20], 0.5), arc(e, [4, 6], [-14, 6], 0.55, POLE), arc(e + 0.14, [-50, -4], [-80, 0], 0.42, POLE),
        { t: e2, at: [0.24, -0.2, 0.2], way: [-0.3, 0.4, 0.9] }, { t: g - 0.2, at: [0.4, 0.16, -0.04], way: [0, 0.5, 0.86] }, { t: g, at: [0.24, -0.02, 0.44], way: [-0.1, 0.1, 0.98] }, { t: g + 0.3, at: [0.34, -0.36, 0.3], way: [0.2, 0.3, 0.9] },
        { t: h - 0.1, at: [0.38, -0.2, 0.28], way: [0.2, 0.5, 0.8] }, { t: h + 0.12, at: [0.34, 0.0, 0.34], way: [0.3, 0.7, 0.5] }, { t: h + 0.6, at: [0.3, -0.4, 0.2], way: [0, 0, 1] }, { t: h + 1.2, at: [0.36, -0.1, 0.36], way: [0, 0.8, 0.4] },
      ],
      L: [
        { t: -2, at: [-0.3, -0.3, 0.26], way: [0.1, 0.3, 0.95] }, { t: e, at: [-0.34, -0.06, 0.16], way: [0.2, 0.5, 0.8] }, { t: e2 - 0.14, at: [-0.5, 0.06, 0.16], way: [-0.3, 0.4, 0.86] }, { t: e2, at: [-0.16, 0.06, 0.5], way: [0.2, 0.1, 0.96], pole: [-0.8, -0.4, 0] }, { t: e2 + 0.14, at: [0.12, 0.0, 0.4], way: [0.96, 0, 0.2], pole: [-0.8, -0.4, 0] },
        { t: g - 0.2, at: [-0.3, -0.1, 0.34], way: [0.2, 0.5, 0.8] }, { t: g + 0.16, at: [-0.4, -0.3, 0.3], way: [0, 0.2, 0.9] }, { t: g + 0.45, at: [-0.16, -0.56, 0.2], way: [0.2, 0, 0.9] }, { t: h, at: [-0.2, -0.5, 0.26], way: [0.2, 0, 0.9] },
        { t: h + 0.14, at: [-0.14, -0.2, 0.34], way: [0.7, 0.6, 0.2] }, { t: h + 0.6, at: [-0.1, -0.24, 0.26], way: [0.8, 0.4, 0] }, { t: h + 1.2, at: [-0.3, -0.3, 0.3], way: [0.4, 0.6, 0] },
      ],
    },
  })); // prettier-ignore

  // ---- the fifth: he never wanted to come
  const K5 = new Keys(),
    n = T.five;
  K5.key(-2, { p: [-1.0, 7.4], h: 0.92, face: 172, ...UPRIGHT, ...F(0.06, -0.1) })
    .key(12.6, { p: [-1.0, 7.3], h: 0.9 })
    .key(13.2, { p: [-0.96, 6.9], h: 0.9, face: 166, lean: [0.02, 0], bend: [2, 0, 14], L: [-0.16, 0.18], long: 0.4 })
    .key(T.c1 - 0.18, { p: [-0.92, 6.5], h: 0.93, face: 162, lean: [0.0, 0], bend: [-8, 0, 20], ...F(0.2, -0.14), long: 0.3 })
    .key(T.c1, { p: [-0.9, 6.32], h: 0.89, face: 162, lean: [0.1, 0], bend: [6, 0, -4] })
    .key(T.c2, { p: [-1.02, 6.72], h: 0.9, face: 161, lean: [-0.03, 0], bend: [0, 0, 8], R: [0.18, -0.24], long: 0.28 })
    .key(T.c3, { p: [-1.16, 7.1], h: 0.89, face: 161, lean: [-0.06, 0], bend: [0, 0, -6], L: [-0.18, -0.12], long: 0.28 })
    // the well is behind him
    .key(T.c3 + 0.32, { p: [-1.26, 7.4], h: 0.88, face: 161, lean: [-0.14, 0], bend: [4, 0, 0], head: [-6, 0, 0], ...F(0.16, 0.0, 0.18), long: 0.24 })
    .key(n - 0.1, { p: [-1.26, 7.4], h: 0.88, lean: [-0.12, 0], bend: [0, 0, 0], head: [-10, 0, 0] })
    .key(n, { p: [-1.26, 7.4], h: 0.88, face: 160, lean: [-0.12, 0], bend: [4, 0, 0], head: [6, 0, 0] })
    .key(n + 0.12, { p: [-1.27, 7.42], h: 0.88, lean: [-0.12, 0], bend: [14, 0, 0], head: [16, 0, 0] })
    .key(n + 0.7, { p: [-1.26, 7.4], h: 0.86, lean: [-0.06, 0], bend: [8, 0, 0], head: [-4, 0, 0] })
    .key(T.eased - 0.5, { p: [-1.26, 7.36], h: 0.4, lean: [-0.16, 0], bend: [10, 0, 0], head: [-2, 0, 0], at: true, L: [-0.95, 6.86, 0.03], R: [-1.32, 6.78, 0.03], long: 0.5 })
    .key(T.eased, { p: [-1.27, 7.4], h: 0.14, face: 160, lean: [-0.24, 0], bend: [12, 0, 0], head: [2, 0, 0], at: true, L: [-0.86, 6.56, 0.04], R: [-1.24, 6.5, 0.04], long: 0.5 })
    .key(T.eased + 1.4, { p: [-1.27, 7.4], h: 0.135, lean: [-0.24, 0.02], bend: [16, 4, 0], head: [26, 10, 14] }); // prettier-ignore
  const five = (men.five = new Man('five', K5, {
    alive: [[-9, 2.2], [13.4, 1], [n, 0], [n + 0.5, 2.2], [T.eased + 0.8, 0]],
    jolts: [{ t: T.c1, bend: [-8, 0, 6], k: 9 }, { t: T.c2, bend: [-8, 0, -8], k: 9 }, { t: T.c3, bend: [-9, 0, 8], k: 9 }, { t: T.c3 + 0.32, bend: [-8, 0, 0], head: [-10, 0, 0] }, { t: n, bend: [12, 0, 0], head: [14, 0, 0], k: 7 }],
  })); // prettier-ignore

  // ---- the sixth: the others are his
  const K6 = new Keys(),
    B = T.pommel,
    S = T.slash;
  K6.key(-2, { p: [0.7, 6.9], h: 0.94, face: 184, ...UPRIGHT, ...F(0.04, -0.08, 0.19) })
    .key(9.6, { p: [0.72, 6.92], h: 0.94, face: 184 })
    .key(10.2, { p: [1.1, 7.1], face: 190, ...UPRIGHT, L: [-0.18, 0.06], R: [0.2, -0.06], long: 0.5 })
    .key(13.4, { p: [1.1, 7.1], face: 200 })
    .key(14.2, { p: [1.7, 7.1], face: 214, ...UPRIGHT, R: [0.2, -0.04], L: [-0.18, 0.08], long: 0.5 })
    .key(17.4, { p: [1.7, 7.1], face: 236 })
    .key(18.2, { p: [2.5, 6.75], h: 0.93, face: 254, ...UPRIGHT, R: [0.2, -0.1], L: [-0.18, 0.14], long: 0.5 })
    .key(19.0, { p: [2.9, 6.36], h: 0.91, face: 266, lean: [0.03, 0], bend: [4, 0, 12], ...F(0.22, -0.2), long: 0.5 })
    .key(T.k1 - 0.18, { p: [2.8, 6.3], h: 0.92, face: 268, lean: [0, 0], bend: [-8, 0, 26] })
    .key(T.k1, { p: [2.68, 6.28], h: 0.88, face: 268, lean: [0.1, 0], bend: [6, 0, -4], L: [-0.18, 0.3], long: 0.18 })
    .key(T.k2 - 0.18, { p: [2.66, 6.28], h: 0.88, lean: [0.03, 0], bend: [4, 0, -30] })
    .key(T.k2, { p: [2.62, 6.28], h: 0.85, face: 268, lean: [0.1, 0], bend: [10, 0, -2], R: [0.2, -0.08], long: 0.2 })
    .key(T.k3 - 0.2, { p: [2.62, 6.28], h: 0.93, lean: [-0.02, 0], bend: [-8, 0, 20] })
    .key(T.k3, { p: [2.48, 6.26], h: 0.89, face: 268, lean: [0.14, 0], bend: [6, 0, 0], L: [-0.18, 0.28], long: 0.2 })
    .key(T.k3 + 0.6, { p: [2.4, 6.26], h: 0.88, face: 270, lean: [0.2, 0], bend: [4, 0, -4] })
    .key(B - 0.1, { p: [2.42, 6.26], h: 0.89, face: 270, lean: [0.16, 0], bend: [2, 0, -6] })
    .key(B, { p: [2.44, 6.26], h: 0.9, lean: [0.08, 0], bend: [-2, 0, 0], head: [-8, 0, 0] })
    .key(B + 0.12, { p: [2.52, 6.3], h: 0.9, lean: [-0.12, 0.05], bend: [-14, 4, 10], head: [-26, 0, 20] })
    .key(S - 0.12, { p: [2.66, 6.4], h: 0.89, face: 266, lean: [-0.08, 0.04], bend: [-4, 0, 14], head: [-6, 0, 10], R: [0.22, -0.2], long: 0.25 })
    .key(S, { p: [2.66, 6.42], h: 0.9, face: 266, lean: [-0.02, 0], bend: [0, 0, 8], head: [0, 0, 0] })
    .key(S + 0.12, { p: [2.64, 6.42], h: 0.88, lean: [0.1, 0], bend: [18, 0, 0], head: [10, 0, 0] })
    // he goes on two steps, stands, and it is some time before he knows
    .key(S + 0.55, { p: [2.3, 6.44], h: 0.92, face: 268, lean: [0.05, 0], bend: [6, 0, 0], head: [0, 0, 0], L: [-0.17, 0.16], R: [0.18, -0.12], long: 0.36 })
    .key(T.drops - 0.6, { p: [2.28, 6.44], h: 0.93, lean: [0.0, 0], bend: [2, 0, 0], head: [-6, 0, 0] })
    .key(T.drops + 0.1, { p: [2.27, 6.44], h: 0.91, lean: [0.03, 0.02], bend: [8, 2, 0], head: [12, 0, 0] })
    .key(T.kneels - 0.05, { drop: 1, p: [2.2, 6.44], h: 0.49, lean: [0.02, 0], bend: [4, 0, 0], head: [10, 0, 0], at: true, L: [2.66, 6.28, 0.06], R: [2.68, 6.62, 0.06], long: 0.3 })
    .key(T.kneels + 0.6, { p: [2.2, 6.44], h: 0.47, lean: [-0.04, 0], bend: [6, 0, 0], head: [-14, 0, 0] })
    .key(T.six - 0.4, { p: [2.18, 6.44], h: 0.47, lean: [0.12, 0], bend: [10, 0, 0], head: [16, 0, 0] })
    .key(T.six, { p: [1.86, 6.44], h: 0.15, up: unit([-1, 0.06, 0.06]), front: [0, -1, 0], bend: [0, 0, 0], head: [-6, 0, 30], at: true, L: [2.68, 6.3, 0.05], R: [2.7, 6.6, 0.05], long: 0.3 }); // prettier-ignore
  const six = (men.six = new Man('six', K6, {
    alive: [[-9, 0.9], [19, 0.3], [S, 0.2], [S + 0.6, 1.6], [T.kneels + 0.7, 0]],
    jolts: [{ t: T.k1, bend: [-5, 0, 6], k: 10 }, { t: T.k2, bend: [-5, 0, -6], k: 10 }, { t: T.k3, bend: [-6, 0, 4], k: 9 }, { t: B, head: [-26, 0, 14], bend: [-8, 0, 6], k: 7 }, { t: S, bend: [12, 0, 6], head: [8, 0, 0], k: 8 }, { t: T.kneels, bend: [8, 0, 0], head: [12, 0, 0] }, { t: T.six, head: [-14, 0, 0] }],
  })); // prettier-ignore

  // ---- the seventh: too late
  const K7 = new Keys(),
    q = T.catch;
  K7.key(-2, { p: [0.4, 17], h: 0.93, face: 180, ...UPRIGHT, ...F(0.06, -0.06) })
    .go(30.9, 32.6, [0.75, 10.2], { clip: 'sprint', wide: 1.05, slow: 0.45, speed: 0.4, lean: [0.12, 0], fade: [0.25, 0.3] })
    .key(32.75, { p: [0.76, 10.0], h: 0.92, face: 182, lean: [-0.03, 0], bend: [4, 0, 0], ...F(0.14, -0.12), long: 0.25 })
    .key(33.1, { p: [0.76, 10.0], h: 0.92, lean: [0.02, 0], bend: [6, 0, 0] })
    .go(33.15, q - 0.24, [1.74, 3.0], { clip: 'sprint', wide: 1.2, slow: 0.0, speed: 0.3, lean: [0.14, 0], fade: [0.2, 0.14] })
    .key(q - 0.12, { p: [1.76, 2.66], h: 0.93, face: 174, lean: [0.02, 0], bend: [-12, 0, 16], L: [-0.17, 0.3], R: [0.17, -0.24], long: 0.13 })
    .key(q, { p: [1.78, 2.42], h: 0.92, face: 174, lean: [0.06, 0], bend: [-6, 0, 6], head: [-4, 0, 0] })
    // it goes no further
    .key(q + 0.14, { p: [1.79, 2.32], h: 0.91, lean: [-0.04, 0], bend: [-6, 0, 8], head: [6, 0, 0], R: [0.18, -0.02], long: 0.2 })
    .key(q + 0.42, { p: [1.8, 2.3], h: 0.85, lean: [0.1, 0.14], bend: [10, 14, 10], head: [-6, 0, 0] })
    .key(T.belly - 0.06, { p: [1.8, 2.28], h: 0.86, lean: [0.1, 0.1], bend: [8, 10, 6], head: [0, 0, 0] })
    .key(T.belly + 0.08, { p: [1.78, 2.4], h: 0.9, lean: [0.24, 0], bend: [30, 0, 0], head: [-6, 0, 0], L: [-0.17, 0.02], long: 0.16 })
    .key(T.face - 0.06, { p: [1.76, 2.5], h: 0.86, lean: [0.2, 0], bend: [26, 0, 0], head: [-16, 0, 0] })
    .key(T.face + 0.08, { p: [1.74, 2.58], h: 0.86, face: 184, lean: [0.0, 0.1], bend: [0, 6, 20], head: [-20, 6, 34] })
    .key(T.face + 0.4, { p: [1.62, 3.0], h: 0.72, face: 210, lean: [0.1, 0.14], bend: [14, 8, 20], head: [6, 0, 10], ...F(0.1, -0.3, 0.2), long: 0.26 })
    .key(T.hands, { p: [1.42, 3.3], h: 0.5, face: 236, lean: [1.1, 0], bend: [14, 0, 0], head: [10, 0, 0], L: [-0.14, -0.46, 0.07], R: [0.14, -0.46, 0.07], long: 0.24 })
    .key(T.hands + 0.6, { p: [1.42, 3.3], h: 0.46, face: 236, lean: [1.25, 0], bend: [10, 0, 0], head: [16, 0, 0] })
    // he will not stay down
    .key(T.kick - 0.3, { p: [1.42, 3.3], h: 0.48, lean: [1.16, 0], bend: [8, 0, 0], head: [-14, 0, 0] })
    .key(T.kick, { p: [1.42, 3.3], h: 0.48, face: 236, lean: [1.14, 0], bend: [8, 0, 0], head: [-10, 0, 0] })
    .key(T.kick + 0.12, { p: [1.39, 3.36], h: 0.56, lean: [0.6, 0.2], bend: [26, 14, 0], head: [10, 0, 0], L: 'free', R: 'free', long: 0.08 })
    .key(T.kick + 0.4, { p: [1.36, 3.42], h: 0.36, up: unit([-0.46, 0.5, 0.6]), front: unit([0.3, 0.8, -0.4]), bend: [14, 0, 0], head: [16, 0, 0] })
    .key(T.kick + 0.62, { p: [1.36, 3.4], h: 0.15, up: unit([-0.3, 0.05, 0.95]), front: [0, 1, 0], bend: [4, 0, 0], head: [6, 0, 0], at: true, L: [1.4, 2.62, 0.05], R: [1.74, 2.72, 0.05], long: 0.24 })
    .key(T.boot - 0.4, { h: 0.15, bend: [16, 0, 0], head: [22, 0, 0] })
    .key(T.boot, { h: 0.14, bend: [6, 0, 0], head: [12, 0, 0] })
    .key(T.boot + 0.12, { h: 0.13, bend: [2, 0, 0], head: [-6, 0, 0], at: true, L: [1.3, 2.6, 0.12], R: [1.76, 2.68, 0.12], long: 0.14 })
    .key(T.boot + 0.8, { h: 0.13, bend: [6, 0, 0], head: [10, 0, 0] })
    .key(T.pours + 0.1, { bend: [4, 0, 0], head: [6, 0, 0] })
    .key(T.pours + 0.35, { bend: [6, 0, 0], head: [4, 0, 44] })
    .key(T.pours + 0.8, { head: [6, 0, -40] })
    .key(T.pours + 1.4, { head: [4, 0, 36], bend: [4, 0, 0] })
    // alive
    .key(T.pours + 2.4, { p: [1.34, 3.4], h: 0.16, up: unit([-0.3, 0.05, 0.95]), front: unit([-0.9, 0.42, -0.3]), bend: [20, 0, 0], head: [16, 0, 0], at: true, L: [1.24, 2.8, 0.06], R: [1.4, 2.7, 0.12], long: 0.5 })
    .key(T.pours + 3.4, { h: 0.16, bend: [34, 0, 0], head: [24, 0, 0], at: true, L: [1.08, 2.94, 0.06], R: [1.2, 2.84, 0.14], long: 0.5 })
    .key(T.sits - 0.6, { bend: [24, 0, 0], head: [10, 0, 12] })
    .key(T.sits + 1.2, { bend: [22, 0, 6], head: [4, 0, 20], at: true, L: [1.0, 2.8, 0.06], R: [1.22, 2.7, 0.1], long: 0.7 })
    .key(T.end - 0.8, { h: 0.18, bend: [36, 0, 0], head: [26, 0, 0], at: true, L: [1.06, 2.96, 0.06], R: [1.14, 2.9, 0.16], long: 0.7 })
    .key(T.end + 1, { h: 0.17, bend: [28, 0, 4], head: [14, 0, 14] }); // prettier-ignore
  const seven = (men.seven = new Man('seven', K7, {
    alive: [[-9, 1], [30, 1.6], [33.1, 0.4], [T.face + 0.6, 2.6], [T.kick, 0], [T.kick + 0.8, 2.4], [T.end + 3, 2.2]],
    jolts: [{ t: q, bend: [-8, 0, 8], head: [10, 0, 0], k: 8 }, { t: T.belly, bend: [16, 0, 0], head: [10, 0, 0], k: 8 }, { t: T.face, head: [-22, 8, 34], bend: [-6, 4, 10], k: 6 }, { t: T.hands, bend: [6, 0, 0], head: [12, 0, 0] }, { t: T.kick, bend: [18, 10, 0], head: [12, 0, 0], k: 7 }, { t: T.kick + 0.62, head: [16, 0, 0], bend: [-6, 0, 0] }, { t: T.boot, bend: [10, 0, 0], head: [14, 0, 0], k: 8 }],
  })); // prettier-ignore

  // ================================================================ where blades meet: [when, where, one's way, the other's, how far along each]
  const meet = ([x, y, f], w1, w2, r1 = 0.55, r2 = 0.55) => [
      [add([x, y, f], unit(w1), -r1), unit(w1)], [add([x, y, f], unit(w2), -r2), unit(w2)]], // prettier-ignore
    M = {
      parry: meet([0.0, 1.5, 2.36], [-0.75, 0.62, 0.2], [0.4, 0.45, -0.8], 0.5, 0.6),
      c1: meet([-0.72, 1.5, 5.68], [-0.5, 0.8, 0.3], [0.5, 0.6, -0.55]),
      c2: meet([-0.7, 1.52, 5.98], [0.2, 0.9, 0.3], [0.7, 0.3, -0.5]),
      c3: meet([-0.96, 1.5, 6.44], [-0.6, 0.75, 0.3], [0.55, 0.7, -0.3]),
      k1: meet([2.08, 1.52, 6.24], [0.35, 0.72, 0.6], [-0.55, 0.7, -0.45]),
      k2: meet([2.02, 1.0, 6.24], [0.6, -0.5, -0.45], [-0.62, -0.42, 0.45]),
      k3: meet([2.06, 1.5, 6.24], [0.2, 0.85, 0.5], [-0.25, 0.85, -0.5], 0.3, 0.3),
    },
    at = (t, k, i, more) => world(t, M[k][i][0], M[k][i][1], { pole: undefined, ...more });

  // ---- his arms
  const thrust = T.five,
    chest5 = t => five.shown(t, [0.03, -0.1, 0.0]),
    back4 = t => four.shown(t, [0.0, -0.14, 0.0]),
    // a blade from a hand to a place, the hand so far from it
    through = (goal, from, reach) => (_, t) => {
      const g0 = goal(t),
        w0 = unit(sub(g0, from(t)));
      return { at: add(g0, w0, -reach(t)), way: w0, pole: [0.7, -0.6, -0.2] };
    },
    inFive = { by: through(chest5, t => he.shown(t, [0.2, -0.14, 0.1]), t => 0.74 - 0.2 * smooth((t - T.five) / 0.5)) },
    inFour = { by: (_, t) => { const g0 = back4(t), h0 = he.shown(t, [0.27, -0.42, -0.04]), w0 = unit(sub(g0, h0)); return { at: h0, way: w0, pole: [0.8, 0.1, 0.5] }; } },
    onFive = { by: (_, t) => ({ at: five.shown(t, [0.16, 0.02, 0.12]), way: unit([0.8, 0.5, 0]), pole: [-0.8, -0.5, 0] }) },
    wrist2 = { by: (_, t) => ({ at: add(two.at(t).hands[1].at, [0, -0.09, 0]), way: unit([0.7, 0.6, 0.2]), pole: [-0.8, -0.5, 0] }) },
    wrist7 = { by: (_, t) => ({ at: held7(t), way: unit([-0.8, 0.4, 0.4]), pole: [0.8, -0.5, 0] }) },
    wipe = u => ({ by: (_, t) => { const w = he.at0(t); return { at: add(w.at, w.way, 0.12 + 0.6 * u), way: unit(cross3(w.way, UP)), pole: [-0.7, -0.7, 0] }; } }),
    cup0 = [2.05, BENCH.high, 0.42],
    STOOD = { at: [1.49, 0.87, 0.9], way: unit([0.0, -1, 0.24]) }, // before him and between his knees, the point in the ground
    LEFT = { at: [2.5, 0.86, 2.36], way: unit([0.05, -1, 0.04]) }, // and where he leaves it
    right = k => ({ ...k, ...Object.fromEntries(['at', 'way', 'pole'].filter(n => k[n]).map(n => [n, [-k[n][0], k[n][1], k[n][2]]])) }); // prettier-ignore
  const held7 = t => {
    // where the wrist is stopped, and where it is turned to
    const u = smooth((t - q - 0.08) / 0.36);
    return [1.8 + 0.3 * u, 1.7 - 0.48 * u, 1.98];
  };
  // one hand on the sword while the other cleans it: where that is, without asking for both hands at once
  he.at0 = t => ({ at: he.shown(t, [0.24, -0.26, 0.34]), way: he.shown(t, unit([-0.86, 0.32, 0.4]), true) });
  const WIPE = { at: [0.24, -0.26, 0.34], way: unit([-0.86, 0.32, 0.4]) },
    CUPS = { at: [-0.2, -0.24, 0.32], way: [0, 1, 0.05] },
    SIP = { at: [-0.06, 0.08, 0.2], way: unit([0.1, 0.72, -0.55]), pole: [-0.9, -0.3, 0] };
  he.arms = {
    R: [
      { t: -2, ...right(CUPS) }, { t: T.sip - 0.5, ...right(CUPS) }, { t: T.sip, ...right(SIP) }, { t: T.sip + 0.6, ...right(SIP) }, { t: T.sip + 1.0, ...right(CUPS) },
      world(T.down - 0.2, add(cup0, UP, 0.15), UP), world(T.down, add(cup0, UP, 0.055), UP), world(T.down + 0.12, add(cup0, UP, 0.055), UP), world(T.rise + 0.5, STOOD.at, STOOD.way), world(T.rise + 0.66, STOOD.at, STOOD.way), world(T.rise + 0.95, [1.66, 1.22, 1.24], unit([0.1, -0.8, 0.6])), { t: T.rise + 1.25, at: [0.42, -0.34, 0.3], way: unit([0.22, -0.25, 0.94]) }, { t: T.rise + 1.6, ...REST }, { t: T.one - 0.4, ...REST },
      { t: T.one, at: [0.36, -0.3, 0.2], way: unit([0.2, 0.5, 0.8]) }, ...over(T.cut, 0, 22), { t: T.cut + 0.6, ...REST }, { t: T.parry - 0.4, ...REST }, { t: T.parry - 0.18, at: [0.34, -0.1, 0.3], way: unit([0.1, 0.8, 0.5]) }, at(T.parry, 'parry', 0), { t: T.parry + 0.2, at: [0.36, -0.06, 0.34], way: unit([0.1, 0.8, 0.5]) },
      { t: T.spear, at: [0.36, -0.42, 0.14], way: unit([0.2, 0.1, 0.95]) },
      arc(d - 0.39, [66, 50], [130, 60], 0.48, { pole: [0.8, 0.2, 0.3] }), arc(d - 0.23, [60, 50], [130, 50], 0.5, { pole: [0.8, 0.3, 0.3] }), arc(d - 0.11, [34, 34], [40, 50], 0.55, { pole: [0.8, 0, 0.4] }), arc(d - 0.03, [6, 4], [0, 6], 0.56, POLE), arc(d + 0.09, [-30, -26], [-50, -28], 0.52, POLE), arc(d + 0.3, [-36, -34], [-70, -24], 0.46, POLE),
      { t: d + 0.8, ...REST }, { t: e - 0.2, ...REST }, { t: e2 + 0.1, at: [0.4, -0.36, 0.0], way: unit([0.4, 0.1, 0.8]) },
      // low, from the right to the left, and up again behind him
      arc(g - 0.2, [84, -34], [100, -10], 0.5, { pole: [0.5, 0, -0.8] }), arc(g - 0.04, [22, -50], [4, -30], 0.56, { pole: [0.8, 0, -0.2] }), arc(g + 0.09, [-22, -41], [-60, -16], 0.52, { pole: [0.8, -0.2, 0] }),
      { t: g + 0.5, at: [0.3, -0.34, 0.24], way: unit([-0.2, 0.1, 0.95]) }, { t: h - 0.24, at: [0.28, -0.32, 0.3], way: unit([0.7, -0.7, -0.2]) }, { t: h - 0.12, at: [0.3, -0.34, 0.22], way: unit([0.3, -0.4, -0.85]), pole: [0.8, 0.1, 0.5] }, { t: h, ...inFour }, { t: h + 0.4, ...inFour }, { t: h + 0.62, at: [0.3, -0.3, 0.34], way: unit([0.5, -0.8, -0.2]), pole: [0.8, 0.1, 0.4] },
      { t: h + 0.95, ...REST }, { t: T.c1 - 0.3, ...REST }, { t: T.c1 - 0.12, at: [0.32, -0.12, 0.34], way: unit([0.3, 0.8, 0.4]) }, at(T.c1, 'c1', 0), { t: T.c1 + 0.2, at: [0.2, -0.1, 0.42], way: unit([-0.3, 0.8, 0.5]) }, at(T.c2, 'c2', 0), { t: T.c2 + 0.22, at: [0.3, -0.04, 0.4], way: unit([0.4, 0.8, 0.4]) }, at(T.c3, 'c3', 0),
      { t: n - 0.24, at: [0.36, -0.2, 0.04], way: unit([-0.15, 0.1, 0.98]), pole: [0.6, 0, -0.8] }, { t: n, ...inFive }, { t: T.eased + 0.2, ...inFive }, { t: T.eased + 0.5, at: [0.34, -0.3, 0.1], way: unit([-0.1, -0.1, 0.98]), pole: [0.6, 0, -0.8] }, { t: T.eased + 1.1, ...REST },
      { t: T.k1 - 0.5, ...REST }, { t: T.k1 - 0.16, at: [0.4, -0.02, 0.24], way: unit([0.4, 0.8, 0.1]) }, at(T.k1, 'k1', 0), { t: T.k1 + 0.22, at: [0.24, 0.0, 0.4], way: unit([-0.2, 0.7, 0.6]) }, at(T.k2, 'k2', 0), { t: T.k2 + 0.24, at: [0.36, 0.0, 0.3], way: unit([0.3, 0.8, 0.2]) }, at(T.k3, 'k3', 0), at(B - 0.28, 'k3', 0),
      { t: B - 0.12, at: [0.24, 0.12, 0.24], way: unit([0.3, 0.6, -0.7]), pole: [0.9, 0, 0.2] }, { t: B, pommel: true }, { t: B + 0.14, at: [0.1, 0.0, 0.4], way: unit([-0.4, 0.7, -0.3]), pole: [0.9, -0.2, 0.2] },
      arc(S - 0.14, [-44, -10], [-96, 6], 0.44, { pole: [0.7, -0.7, 0.3] }), arc(S - 0.02, [-34, -14], [-70, 0], 0.5, { pole: [0.7, -0.6, 0.4] }), arc(S + 0.05, [-14, -16], [-46, -2], 0.55, { pole: [0.8, -0.5, 0.2] }), arc(S + 0.17, [36, -8], [30, 2], 0.56, { pole: [0.7, -0.6, 0] }), arc(S + 0.34, [76, 0], [84, 8], 0.55, { pole: [0.6, -0.6, -0.4] }), arc(T.drops + 0.2, [74, -6], [84, 0], 0.54, { pole: [0.6, -0.6, -0.4] }),
      { t: T.six - 0.5, ...REST }, { t: T.six + 0.2, ...REST }, { t: T.six + 0.7, ...WIPE }, { t: T.six + 1.6, ...WIPE }, { t: T.six + 2.3, ...REST }, { t: T.stands - 0.55, ...REST }, world(T.stands - 0.25, add(LEFT.at, UP, 0.26), LEFT.way), world(T.stands, LEFT.at, LEFT.way), world(T.stands + 0.14, LEFT.at, LEFT.way), { t: T.stands + 0.6, ...LOWR }, { t: T.drinks + 0.4, ...LOWR },
      // no sword any more
      { t: q - 0.34, ...LOWR }, { t: q - 0.12, at: [0.16, -0.02, 0.4], way: unit([0.2, 0.8, 0.4]) }, { t: q, ...wrist7 }, { t: T.belly + 0.06, ...wrist7 }, { t: T.belly + 0.3, at: [0.4, -0.2, 0.0], way: unit([-0.1, 0.4, 0.9]) }, { t: T.face - 0.14, at: [0.4, -0.02, -0.02], way: unit([-0.3, 0.9, 0.3]), pole: [0.7, 0, -0.7] }, { t: T.face, fist: true }, { t: T.face + 0.14, at: [-0.06, 0.0, 0.46], way: unit([-0.7, 0.6, 0.2]) },
      { t: T.face + 0.6, ...LOWR }, { t: T.kick - 0.2, ...LOWR }, { t: T.kick, at: [0.42, -0.36, -0.08], way: [0.2, 0.2, 0.9] }, { t: T.kick + 0.6, ...LOWR }, { t: T.boot, at: [0.3, -0.42, 0.2], way: [0, 0.2, 0.9] }, { t: T.pours + 1.8, ...LOWR }, { t: T.sits - 0.3, ...LOWR }, { t: T.sits + 0.4, at: [0.2, -0.42, 0.36], way: [-0.3, 0.2, 0.9] },
    ].map(k => k.pommel ? { t: k.t, by: (_, t) => { const p = add(six.part(t, 'head').at, [-0.1, 0.1, 0.0]); return { at: add(p, unit([-1, 0.1, 0]), 0.08), way: unit([-0.5, 0.75, -0.3]), pole: [0.4, 0.2, -0.9] }; } } : k.fist ? { t: k.t, by: (_, t) => ({ at: add(seven.part(t, 'head').at, [0.06, 0.08, -0.12]), way: unit([-0.6, 0.7, 0.2]), pole: [0.8, -0.3, 0] }) } : k),
    L: [
      world(-2, STOOD.at, STOOD.way), world(T.rise + 0.45, STOOD.at, STOOD.way),
      { t: T.rise + 0.9, ...LOW }, { t: T.cut - 0.3, ...LOW }, { t: T.cut, at: [-0.4, -0.34, 0.0], way: [-0.2, 0.2, 0.9] }, { t: T.parry, ...LOW }, { t: T.parry + 0.14, ...wrist2 }, { t: c - 0.16, ...wrist2 }, { t: c + 0.05, at: [-0.36, -0.14, 0.3], way: [0, 0.6, 0.7] }, { t: c + 0.5, ...LOW }, { t: g - 0.1, ...LOW }, { t: g + 0.05, at: [-0.46, -0.2, -0.04], way: [-0.3, 0.3, 0.9] }, { t: g + 0.6, ...LOW },
      { t: n - 0.1, ...LOW }, { t: n + 0.26, ...onFive }, { t: T.eased + 0.3, ...onFive }, { t: T.eased + 0.9, ...LOW }, { t: T.k1, at: [-0.36, -0.3, 0.16], way: [-0.1, 0.4, 0.9] }, { t: T.k3 - 0.1, at: [-0.3, -0.2, 0.3], way: [0, 0.6, 0.7] }, { t: B, at: [-0.36, -0.24, 0.2], way: [0, 0.5, 0.8] }, { t: S + 0.3, at: [-0.4, -0.34, -0.04], way: [-0.2, 0.2, 0.9] }, { t: T.six - 0.4, ...LOW },
      { t: T.six + 0.4, ...LOW }, { t: T.six + 0.8, ...wipe(0) }, { t: T.six + 1.45, ...wipe(1) }, { t: T.six + 2.0, ...LOW }, { t: T.cup - 0.4, ...LOW }, world(T.cup, [cup0[0], cup0[1] + 0.055, cup0[2]], UP), world(T.cup + 0.08, [cup0[0], cup0[1] + 0.055, cup0[2]], UP), { t: T.cup + 0.5, ...CUPS }, { t: T.drinks - 0.1, ...SIP }, { t: T.drinks + 0.9, ...SIP }, { t: T.drinks + 1.4, at: [-0.3, -0.26, 0.26], way: UP },
      { t: T.face, at: [-0.4, -0.24, 0.12], way: UP }, { t: T.kick, at: [-0.4, -0.2, 0.16], way: UP }, { t: T.pours - 0.4, ...CUPS }, { t: T.pours, at: [-0.22, -0.04, 0.58], way: unit([0.2, 0.95, 0.1]) }, { t: T.pours + 0.4, at: [-0.24, -0.04, 0.6], way: unit([0.3, -0.5, 0.8]) }, { t: T.pours + 1.3, at: [-0.24, -0.04, 0.6], way: unit([0.25, -0.65, 0.75]) }, { t: T.pours + 1.9, at: [-0.3, -0.36, 0.2], way: unit([0.1, 0.9, 0.3]) },
      { t: T.sits - 0.3, at: [-0.3, -0.36, 0.2], way: unit([0.1, 0.9, 0.3]) }, { t: T.sits + 0.6, ...CUPS },
    ],
  }; // prettier-ignore

  // ---- theirs
  const wound = (t, k = 1) => ({ t, at: [0.08 * k, -0.24, 0.26], way: unit([-0.9 * k, 0.3, 0.1]) });
  two.arms = {
    R: [
      { t: -2, ...READY }, { t: b - 0.6, ...READY }, arc(b - 0.17, [60, 54], [150, 54], 0.5, { pole: [0.8, 0.2, 0.3] }), at(b, 'parry', 1), { t: b + 0.16, at: [0.2, 0.06, 0.48], way: unit([-0.1, 0.8, 0.5]) }, { t: c - 0.18, at: [0.26, -0.1, 0.5], way: unit([0, 0.7, 0.7]) },
      { t: c + 0.12, at: [0.44, 0.02, 0.24], way: unit([0.3, 0.9, 0.2]) }, { t: c + 0.6, at: [0.3, -0.3, 0.3], way: [0, 0.5, 0.8] }, { t: d + 0.3, at: [0.3, -0.42, 0.2], way: [0, 0.2, 0.9] }, { t: d + 0.9, at: [0.4, 0.2, 0.05], way: [0.2, 0.9, 0] },
    ],
    L: [
      { t: -2, free: true }, { t: b - 0.4, at: [-0.3, -0.2, 0.3], way: [0.3, 0.7, 0.5], w: 0 }, { t: b, at: [-0.34, -0.1, 0.3], way: [0.2, 0.7, 0.5] }, { t: c + 0.12, at: [-0.46, 0.02, 0.2], way: [-0.2, 0.9, 0.2] }, wound(c + 0.6, -1), wound(d + 0.3, -1), { t: d + 0.9, at: [-0.34, -0.1, 0.1], way: [-0.2, 0.9, 0] },
    ],
  }; // prettier-ignore
  // a spear in both hands, first low, then at whoever is before it
  const goal3 = t => add(two.shown(t, [0.0, -0.16, 0]), [0, 0, 0]),
    shaft = t => {
      const back = smooth((t - (c - 0.55)) / 0.28) * (1 - smooth((t - (c - 0.15)) / 0.15)),
        r = three.shown(t, [0.2, -0.26, 0.12 - 0.2 * back + 0.24 * smooth((t - c + 0.14) / 0.14)]),
        k = smooth((t - c + 0.7) / 0.4),
        low = three.shown(t, [-0.16, 0.42, 0.9], true),
        aim = t < c - 0.1 ? add(he.spot(t), [0.2, 0.32, 0]) : goal3(t),
        far = unit(sub(aim, r)),
        // once it is in, the hand keeps its length from him
        in_ = smooth((t - c + 0.03) / 0.05),
        w0 = unit(add(low.map(v => v * (1 - k)), far, k));
      return { at: r.map((v, i) => v * (1 - in_) + (goal3(t)[i] - far[i] * 1.28) * in_), way: w0 };
    },
    holds3 = { by: (_, t) => ({ ...shaft(t), pole: [-0.6, -0.6, 0.5] }) },
    front3 = { by: (_, t) => { const s = shaft(t); return { at: add(s.at, s.way, 0.28), way: s.way, pole: [0.5, -0.9, 0] }; } }; // prettier-ignore
  three.arms = {
    R: [{ t: -9, ...holds3 }, { t: d - 0.02, ...holds3 }, { t: d + 0.14, at: [0.44, 0.02, 0.28], way: [0.2, 0.9, 0.2] }, { t: d + 0.45, at: [0.5, 0.2, 0.2], way: [0.2, 0.9, 0.2] }, { t: d + 0.8, at: [0.5, 0.14, 0.0], way: [0.2, 0.9, 0] }],
    L: [{ t: -9, ...front3 }, { t: d - 0.02, ...front3 }, { t: d + 0.14, at: [-0.3, 0.1, 0.42], way: [0, 0.9, 0.3] }, { t: d + 0.45, at: [-0.4, 0.0, 0.3], way: [0, 0.9, 0.3] }, { t: d + 0.85, at: [-0.34, -0.3, 0.2], way: [0.4, 0.8, 0] }],
  }; // prettier-ignore
  five.arms = {
    R: [
      { t: -2, at: [0.22, -0.26, 0.38], way: unit([-0.1, 0.7, 0.7]) }, { t: 13.3, at: [0.22, -0.2, 0.4], way: unit([-0.1, 0.7, 0.7]) }, arc(T.c1 - 0.18, [60, 54], [150, 54], 0.5, { pole: [0.8, 0.2, 0.3] }), at(T.c1, 'c1', 1), { t: T.c1 + 0.2, at: [0.4, 0.0, 0.34], way: unit([0.5, 0.8, 0.2]) }, at(T.c2, 'c2', 1), { t: T.c2 + 0.22, at: [0.2, 0.06, 0.4], way: unit([-0.2, 0.9, 0.3]) }, at(T.c3, 'c3', 1),
      { t: T.c3 + 0.16, at: [0.46, 0.0, 0.24], way: unit([0.6, 0.7, 0]) }, { t: T.c3 + 0.4, at: [0.46, -0.2, 0.16], way: [0.3, 0.5, 0.7] }, { t: n - 0.08, at: [0.4, -0.16, 0.24], way: [0.2, 0.7, 0.6] }, { t: n + 0.2, at: [0.2, -0.16, 0.36], way: [-0.6, 0.7, 0.3] }, { t: T.eased - 0.6, at: [0.24, -0.26, 0.34], way: [-0.5, 0.6, 0.5] }, { t: T.eased + 0.6, at: [0.34, -0.44, 0.14], way: [0.1, 0, 0.95] },
    ],
    L: [
      { t: -2, free: true }, { t: 13.4, at: [-0.3, -0.2, 0.3], way: [0.3, 0.7, 0.5], w: 0 }, { t: T.c1, at: [-0.34, -0.06, 0.3], way: [0.2, 0.7, 0.5] }, { t: T.c3, at: [-0.36, -0.04, 0.34], way: [0.2, 0.7, 0.5] }, { t: T.c3 + 0.3, at: [-0.42, -0.36, -0.12], way: [0, 0, 1] }, { t: n - 0.05, at: [-0.4, -0.34, -0.1], way: [0, 0, 1] },
      { t: n + 0.3, sleeve: true }, { t: T.eased - 0.1, sleeve: true }, { t: T.eased + 0.7, at: [-0.32, -0.46, 0.12], way: [0, 0, 1] },
    ].map(k => k.sleeve ? { t: k.t, by: (_, t) => ({ at: add(add(inFive.by(0, t).at, inFive.by(0, t).way, -0.1), [0, 0.05, 0]), way: unit([0.8, 0.5, 0]), pole: [0.8, -0.5, 0] }) } : k),
  }; // prettier-ignore
  // his good hand goes to where the other one was
  const stub6 = { at: [-0.22, -0.12, 0.28], way: unit([-0.5, 0.7, 0.3]), pole: [0.8, -0.5, 0.1] };
  six.arms = {
    R: [
      { t: -2, ...REST }, { t: 17.8, ...REST }, { t: 18.8, ...READY }, { t: T.k1 - 0.5, ...READY }, arc(T.k1 - 0.18, [66, 50], [140, 54], 0.5, { pole: [0.8, 0.2, 0.3] }), at(T.k1, 'k1', 1), { t: T.k1 + 0.24, at: [-0.08, -0.1, 0.36], way: unit([-0.8, 0.2, 0.3]) }, at(T.k2, 'k2', 1), { t: T.k2 + 0.26, at: [0.4, 0.1, 0.2], way: unit([0.3, 0.8, -0.2]) }, at(T.k3, 'k3', 1), at(B - 0.04, 'k3', 1),
      { t: B + 0.16, at: [0.46, 0.0, 0.26], way: unit([0.5, 0.8, 0.2]) }, { t: S, at: [0.44, -0.16, 0.28], way: unit([0.3, 0.8, 0.4]) }, { t: S + 0.3, at: [0.36, -0.36, 0.26], way: unit([0.1, 0.1, 0.95]) }, { t: T.drops - 0.4, at: [0.34, -0.44, 0.2], way: unit([0.1, -0.2, 0.95]) }, { t: T.drops + 0.12, at: [0.3, -0.4, 0.2], way: [0, 0.2, 1] }, { t: T.drops + 0.6, ...stub6 }, { t: T.kneels + 0.5, ...stub6 }, { t: T.six - 0.3, at: [0.2, -0.36, 0.26], way: [-0.5, 0.2, 0.8] }, { t: T.six, at: [0.36, -0.3, 0.08], way: [0.1, -0.4, 0.8] },
    ],
    L: [
      { t: -2, ...LOW }, { t: 18.4, ...LOW }, { t: T.k1, at: [-0.34, -0.2, 0.26], way: [0, 0.6, 0.7] }, { t: T.k3 - 0.1, at: [-0.3, -0.1, 0.34], way: [0, 0.6, 0.7] }, { t: B - 0.06, at: [-0.3, -0.1, 0.36], way: [0, 0.6, 0.7] }, { t: B + 0.18, at: [-0.14, 0.12, 0.3], way: unit([0.4, 0.9, 0]) }, { t: S - 0.04, at: [-0.16, 0.1, 0.32], way: unit([0.4, 0.9, 0]) }, { t: S + 0.34, at: [-0.36, -0.18, 0.22], way: unit([0.3, 0.9, 0]) }, { t: T.drops - 1.0, at: [-0.34, -0.12, 0.26], way: unit([0.3, 0.9, 0]) }, { t: T.drops - 0.45, at: [-0.2, 0.06, 0.42], way: unit([0.3, 0.9, 0]) }, { t: T.kneels, at: [-0.18, 0.0, 0.4], way: unit([0.3, 0.9, 0]) }, wound(T.kneels + 0.7, -1), { t: T.six, at: [-0.44, 0.1, 0.06], way: [-0.2, 0.9, 0] },
    ],
  }; // prettier-ignore
  seven.arms = {
    R: [
      { t: 29, ...READY }, { t: 32.7, ...READY }, { t: 33.3, at: [0.36, 0.1, 0.1], way: [0.15, 0.95, -0.2], w: 0.9 }, { t: q - 0.3, at: [0.36, 0.14, 0.1], way: [0.15, 0.95, -0.2] }, { t: q - 0.12, at: [0.2, 0.42, 0.02], way: [0.1, 0.5, -0.86], pole: [0.8, 0.3, 0.5] },
      { t: q, caught: true }, { t: T.belly + 0.08, caught: true }, { t: T.belly + 0.3, at: [0.14, -0.3, 0.26], way: [-0.8, 0.3, 0.3] }, { t: T.face, at: [0.18, -0.26, 0.3], way: [-0.8, 0.3, 0.3] }, { t: T.face + 0.2, at: [0.46, 0.0, 0.2], way: [0.3, 0.8, 0.3] }, { t: T.hands - 0.12, at: [0.24, 0.1, 0.46], way: [0, 0.9, 0.2] }, { t: T.hands, down: 1 }, { t: T.kick, down: 1 },
      { t: T.kick + 0.14, at: [0.2, -0.2, 0.32], way: [-0.8, 0.3, 0.3] }, { t: T.kick + 0.6, at: [0.5, 0.0, 0.05], way: [0.2, 0.9, 0] }, { t: T.boot, at: [0.3, -0.2, 0.4], way: [-0.3, 0.9, 0.2] }, { t: T.boot + 0.3, boot: 1 }, { t: T.pours + 0.2, boot: 1 }, { t: T.pours + 0.5, at: [0.1, 0.16, 0.3], way: [-0.8, 0.5, 0.1] }, { t: T.pours + 1.4, at: [0.12, 0.16, 0.28], way: [-0.8, 0.5, 0.1] }, wound(T.pours + 2.3), wound(T.pours + 3.4),
    ].map(k => k.caught ? { t: k.t, by: (_, t) => { const u = smooth((t - q - 0.08) / 0.36); return { at: add(held7(t), [0.01, 0.075 - 0.02 * u, 0.02]), way: unit([-0.1 + 0.9 * u, 0.6 - 0.5 * u, 0.7 - 0.2 * u]), pole: [-0.8, -0.3, 0.3] }; } } : k),
    L: [
      { t: 29, free: true }, { t: q - 0.4, at: [-0.3, 0.0, 0.36], way: [0.3, 0.7, 0.5], w: 0 }, { t: q - 0.1, at: [-0.3, 0.1, 0.4], way: [0.3, 0.7, 0.5] }, { t: q + 0.4, at: [-0.1, 0.06, 0.44], way: [0.6, 0.7, 0.2] }, { t: T.belly + 0.1, at: [-0.12, -0.26, 0.28], way: [0.8, 0.3, 0.3] }, { t: T.face, at: [-0.14, -0.26, 0.28], way: [0.8, 0.3, 0.3] }, { t: T.face + 0.2, at: [-0.4, -0.1, 0.3], way: [0, 0.8, 0.4] }, { t: T.hands - 0.12, at: [-0.24, 0.1, 0.46], way: [0, 0.9, 0.2] }, { t: T.hands, down: -1 }, { t: T.kick, down: -1 },
      { t: T.kick + 0.14, at: [-0.4, 0.0, 0.3], way: [0, 0.8, 0.4] }, { t: T.kick + 0.6, at: [-0.5, 0.06, 0.05], way: [-0.2, 0.9, 0] }, { t: T.boot, at: [-0.3, -0.2, 0.4], way: [0.3, 0.9, 0.2] }, { t: T.boot + 0.3, boot: -1 }, { t: T.pours + 0.2, boot: -1 }, { t: T.pours + 0.5, at: [-0.14, 0.16, 0.3], way: [0.8, 0.5, 0.1] }, { t: T.pours + 1.4, at: [-0.12, 0.18, 0.28], way: [0.8, 0.5, 0.1] }, wound(T.pours + 2.3, -1), wound(T.pours + 3.4, -1), wound(T.sits + 0.9, -1), { t: T.sits + 1.9, at: [-0.3, 0.16, 0.46], way: [0, 0.9, 0.3] }, wound(T.end - 0.4, -1),
    ],
  }; // prettier-ignore
  {
    const f0 = ahead(236),
      side = [cos(236 * RAD), 0, -sin(236 * RAD)],
      ground = k => add(add([1.42, 0.06, 3.3], f0, 0.46), side, 0.2 * k),
      boots = k => ({ by: (_, t) => ({ at: add(he.part(t, 'footR').at, [0.075 * k * -1, 0.12, 0.0]), way: unit([k, 0.4, 0]), pole: [-k, -0.4, 0] }) }), // prettier-ignore
      done = l => l.map(k => (k.down ? { t: k.t, world: true, at: ground(k.down), way: f0, pole: [side[0] * k.down, 0.3, side[2] * k.down] } : k.boot ? { t: k.t, ...boots(k.boot) } : k)); // prettier-ignore
    seven.arms = { R: done(raw(seven.hands[1])), L: done(raw(seven.hands[0])) };
  }

  // ================================================================ where they look
  const look = l => l.map(([t, to, up]) => ({ t, ...(typeof to === 'string' ? of(to, up) : { to }) }));
  one0.looks = look([
    [-2, 'he'],
    [A - 0.3, 'he'],
    [A - 0.2, null],
  ]);
  two.looks = look([
    [-2, 'he'],
    [c - 0.05, 'he'],
    [c + 0.08, null],
  ]);
  three.looks = look([
    [-2, 'he'],
    [c, 'he'],
    [c + 0.25, 'two'],
    [d - 0.35, 'two'],
    [d - 0.2, 'he'],
    [d, 'he'],
    [d + 0.12, null],
  ]);
  four.looks = look([
    [-2, 'he'],
    [h - 0.05, 'he'],
    [h + 0.1, null],
  ]);
  five.looks = look([
    [-2, 'he'],
    [A + 0.4, 'he'],
    [A + 0.6, 'one', 0],
    [6.8, 'one', 0],
    [7.0, 'he'],
    [d + 0.9, 'three', 0],
    [d + 1.4, 'he'],
    [T.eased + 0.5, 'he'],
    [T.eased + 0.9, null],
  ]);
  six.looks = look([
    [-2, 'he'],
    [S - 0.1, 'he'],
    [S + 0.3, [0, 1.5, 6.4]],
    [T.drops - 0.9, [0, 1.5, 6.4]],
    [T.drops - 0.5, [1.9, 1.2, 6.2]],
    [T.kneels, [1.86, 0.8, 6.2]],
    [T.kneels + 0.3, null],
  ]);
  seven.looks = look([
    [29, [1, 1.4, 3]],
    [32.6, [1, 0.3, 4.5]],
    [32.95, 'he'],
    [T.belly, 'he'],
    [T.belly + 0.15, null],
    [T.kick - 0.6, null],
    [T.kick - 0.3, 'he'],
    [T.kick, 'he'],
    [T.kick + 0.12, null],
    [T.boot - 0.5, null],
    [T.boot - 0.2, 'he'],
    [T.pours, 'he'],
    [T.pours + 0.2, null],
  ]);
  he.looks = look([
    [-2, [1.3, 0.9, 3.4]], [T.sip + 0.6, [1.3, 0.9, 3.4]], [T.sip + 1.0, 'six'], [T.down - 0.3, cup0], [T.down + 0.1, 'six'], [4.3, 'six'], [4.6, 'one'], [A + 0.5, 'one', 0.2], [A + 0.8, 'two'], [c + 0.3, 'two'], [c + 0.6, 'three'], [d + 0.4, 'three', 0], [d + 0.9, 'four'], [g + 0.1, 'four'], [g + 0.5, 'five'], [T.eased + 0.4, 'five'],
    [T.eased + 1.0, 'six'], [S - 0.05, 'six'], [S + 0.3, [9, 1.4, 4.4]], [T.drops + 0.4, [9, 1.2, 4.4]], [T.kneels + 0.2, 'six'], [T.six + 0.3, 'six', 0], [T.six + 0.9, [3.3, 0.9, 4.7]], [T.six + 1.7, [2.5, 0.6, 2.3]], [T.stands + 0.2, [2.5, 0.6, 2.3]], [T.stands + 0.5, cup0], [T.cup + 0.2, cup0], [T.cup + 0.7, [1.4, 1.5, 9]], [T.drinks + 0.8, [1.4, 1.3, 9]], [T.drinks + 1.2, 'seven'], [T.pours + 1.6, 'seven', 0.1], [T.pours + 2.3, [2, 0.6, 0]], [T.sits - 0.6, [2, 0.9, 5]], [T.sits + 0.8, [1.2, 0.5, 3.4]],
  ]); // prettier-ignore

  // ================================================================ weapons, and where they come to lie
  const hand = (m, i = 1) => t => { const { hands, x, f } = m.at(t); return { ...hands[i], from: [x, f] }; },
    falls = (h0, t0, dt, to, way, turns = 0, more = {}) => new Fling(t0, h0(t0), t0 + dt, { to: [to[0], 0.025, to[1]], way: unit([way[0], 0, way[1]]), turns, deep: 0, long: 0.93, edge: [way[1], 0, -way[0]], ...more }),
    sword2 = falls(hand(two), c + 0.16, 0.5, [1.3, 2.9], [0.8, 0.5]),
    knife1 = falls(hand(four), h + 0.1, 0.4, [-1.0, 3.75], [-0.5, 0.9], 0, { long: 0.3, balance: 0.08 }),
    knife2 = falls(hand(four, 0), g + 0.3, 0.3, [0.05, 2.75], [0.9, -0.3], 0, { long: 0.3, balance: 0.08 }),
    sword5 = falls(hand(five), T.c3 + 0.12, 0.6, [-2.6, 6.6], [-0.9, -0.3], 1),
    sword6 = falls(hand(six), T.drops, 0.42, [1.55, 7.0], [-0.95, 0.2]),
    sword7 = falls(hand(seven), q + 0.34, 0.46, [2.9, 2.6], [0.8, 0.5], 0),
    spear = new Fling(d + 0.03, { ...shaft(d + 0.03), edge: [1, 0, 0] }, d + 0.55, { to: [-0.1, 0.03, 3.1], way: unit([-0.35, 0, -1]), turns: 0, deep: 0, long: 1.44, balance: 0.3 }),
    drinksUp = cupShape(),
    broad = broadAxe(),
    drop = dropShape(),
    DROPS = 58,
    cupAt = t => {
      if (t > T.down + 0.05 && t < T.cup + 0.03) return { at: cup0, way: UP, from: BENCH.seat };
      const l = he.at(t).hands[t < T.cup ? 1 : 0],
        // it comes up out of the one's height into the other's, without a jump
        g0 = hand(he)(t).from,
        u = t < T.cup ? 1 : smooth((t - T.cup) / 0.4);
      return { at: add(l.at, l.way, -0.055), way: l.way, from: g0.map((v, i) => BENCH.seat[i] * (1 - u) + v * u) };
    }; // prettier-ignore
  T.pull = c + 0.12;
  // ================================================================ what comes off them, and where it goes
  const off = {
      one: { what: 'head', t: A - 0.005 },
      three: { what: 'arm', side: -1, low: true, t: d },
      four: { what: 'leg', side: -1, low: true, t: g + 0.01 },
      six: { what: 'arm', side: -1, low: true, t: S - 0.06 },
    },
    lost = Object.fromEntries(Object.entries(off).map(([k, l]) => [k, [l]])),
    // lying along the ground, `way` from what is left of it to its end, rolled over by so much
    lying = (way, roll = 0) => {
      const Y = own(unit([-way[0], 0, -way[1]]));
      return times(about(Y, roll), turnTo(Y, UP));
    },
    leaves = (k, more) => new Tumble(off[k].t, limbAt(men[k], off[k], off[k].t), more),
    // it drops on to the bench beside the axe, and rolls along it as far as it goes
    head = leaves('one', { lands: [[0.34, [1.22, 0.58, 0.44]], [0.5, [1.13, 0.58, 0.43]]], rests: [1.15, [0.9, 0.576, 0.41]], turns: 1, lies: times(about(UP, -1.15), about([0, 0, 1], 1.35)) }),
    leg = leaves('four', { lands: [[0.4, [-1.35, 0.08, 3.55]], [0.58, [-1.6, 0.08, 3.68]]], rests: [0.95, [-1.86, 0.07, 3.8]], turns: 1, lies: lying([-0.5, 0.85], 1.2) }),
    arm = leaves('six', { lands: [[0.62, [1.95, 0.06, 5.35]], [0.8, [1.86, 0.06, 5.14]]], rests: [1.1, [1.78, 0.055, 4.98]], turns: 2, lies: lying([0.75, -0.5], 0.6) }),
    // the hand of the third does not let go of the spear
    stiff = (t, i) => {
      const z = i ? spear.at(t) : { ...shaft(t), edge: [1, 0, 0] };
      return { at: z.at, q: turnTo(own(z.way), own(z.edge)) };
    },
    grasp = (() => {
      const l = limbAt(three, off.three, d),
        z = stiff(d, 0),
        back = z.q.map((v, i) => (i < 3 ? -v : v));
      return { at: rot(back, own(sub(l.at, z.at))), q: times(back, l.q) };
    })(),
    clings = t => {
      const z = stiff(t, t >= d + 0.03);
      return { at: add(z.at, own(rot(z.q, grasp.at))), q: times(z.q, grasp.q) };
    },
    limbs = t => {
      const o = [];
      if (t >= off.one.t) o.push({ of: 'one', kind: 'head', from: BENCH.seat, ...head.at(t) });
      if (t >= off.three.t) o.push({ of: 'three', kind: 'armLlow', ...clings(t) });
      if (t >= off.four.t) o.push({ of: 'four', kind: 'legLlow', ...leg.at(t) });
      if (t >= off.six.t) o.push({ of: 'six', kind: 'armLlow', ...arm.at(t) });
      return o;
    }; // prettier-ignore
  // ================================================================ blood, splinters, snow and breath
  const from = (k, t0, long, n, more) => ({
      t: t0,
      long,
      n,
      at: t => out(men[k], off[k], t).at,
      way: t => out(men[k], off[k], t).way,
      speed: 2.6,
      wide: 0.28,
      size: 0.0055,
      beats: 2.4,
      ...more,
    }),
    // where the blade goes in, and the way it is going
    sweeps = (k, t0, way, n, more) => ({
      t: t0,
      long: 0.07,
      n,
      at: t => men[k].shown(t, [0, -0.12, 0.1]),
      way: () => unit(way),
      speed: 3.4,
      wide: 0.42,
      size: 0.005,
      ...more,
    }),
    drips = (k, l, t0, long, n) => ({
      t: t0,
      long,
      n,
      at: t => {
        const q = l.at(t);
        return add(q.at, own(rot(q.q, k === 'one' ? [0, -0.12, 0] : [0, 0.2, 0])));
      },
      way: () => [0, 0.4, 0],
      speed: 1,
      wide: 0.8,
      size: 0.0042,
    }),
    clods = (t0, x, f, n = 26, size = 0.011) => ({
      t: t0,
      long: 0.05,
      n,
      at: () => [x, 0.03, f],
      way: () => UP,
      speed: 1.9,
      wide: 1.1,
      size,
      stuff: STUFF.snow,
    }),
    sheds = [
      sweeps('one', A, [0.35, 0.3, -0.9], 40, { at: t => out(one0, off.one, t).at }),
      from('one', A, 2.6, 210, { speed: 2.4 }),
      drips('one', head, A, 0.6, 26),
      {
        t: a,
        long: 0.02,
        n: 34,
        at: () => [1.44, 0.5, 0.42],
        way: () => [0, 0.8, 0.2],
        speed: 3.2,
        wide: 0.7,
        size: 0.006,
        stuff: STUFF.wood,
      },
      sweeps('two', c + 0.02, [0.1, 0.1, -1], 34),
      sweeps('three', d, [-0.8, 0.1, 0.5], 60),
      from('three', d, 2.2, 170),
      drips('three', { at: clings }, d + 0.1, 0.6, 14),
      sweeps('four', g, [-0.85, 0.25, 0.4], 46, { at: t => out(four, off.four, t).at }),
      from('four', g + 0.02, 1.7, 170, { speed: 2.0 }),
      drips('four', leg, g, 0.6, 26),
      sweeps('four', h + 0.02, [-0.7, 0, 0.7], 14, { speed: 1.6 }),
      sweeps('five', T.eased - 1.6, [0.3, 0.1, -1], 12, { speed: 1.2 }),
      sweeps('six', S - 0.04, [0.35, 0.3, -1], 70, { speed: 4 }),
      from('six', S - 0.05, 4.2, 300, { speed: 2.2, beats: 1.9 }),
      drips('six', arm, S, 0.6, 26),
      {
        t: T.face,
        long: 0.05,
        n: 26,
        at: t => seven.part(t, 'head').at,
        way: () => unit([-0.6, 0.35, 0.6]),
        speed: 2.6,
        wide: 0.4,
        size: 0.0042,
      },
      {
        t: T.kick,
        long: 0.05,
        n: 14,
        at: t => seven.part(t, 'head').at,
        way: () => unit([-0.3, 0.6, 0.7]),
        speed: 2,
        wide: 0.5,
        size: 0.0042,
      },
      {
        t: T.face + 0.5,
        long: 1.9,
        n: 16,
        at: t => add(seven.part(t, 'head').at, seven.shown(t, [0, 0.02, 0.1], true)),
        way: () => [0, -0.2, 0],
        speed: 0.4,
        wide: 0.3,
        size: 0.0042,
      },
      // what is still on the blade when he lets it hang
      {
        t: S + 0.6,
        long: 2.8,
        n: 14,
        at: t => {
          const q = hand(he)(t);
          return add(q.at, q.way, 0.9);
        },
        way: () => [0, -0.1, 0],
        speed: 0.2,
        wide: 0.2,
        size: 0.0042,
      },
      clods(d + 0.8, 0.55, 5.3),
      clods(T.three + 0.9, 0.42, 1.7),
      clods(h + 1.1, -1.2, 2.8),
      clods(T.kneels, 2.2, 6.4, 30),
      clods(T.six, 1.4, 6.44, 40),
      clods(T.hands, 1.2, 3.0, 24),
      clods(T.kick + 0.6, 1.2, 3.8, 44),
      clods(T.catch - 0.12, 1.76, 2.5, 26),
      clods(T.stands, 2.5, 2.36, 14, 0.008),
    ].flatMap((o, i) => spurt({ seed: i + 1, ...o, n: round(o.n * (o.stuff ? 1 : 1.7)) })),
    puffs = [];
  // They breathe, quicker the more they do, and it is cold. Whoever is dead does not.
  for (const [k, l] of Object.entries({
    he: [
      [-1.5, 3.4],
      [4.5, 2.6],
      [8, 1.9],
      [T.k1, 1.4],
      [T.six + 1, 2.6],
      [T.end + 9, 3.2],
    ],
    one: [
      [-1.2, 2.4],
      [3.9, 0.9],
      [A - 0.1, 0],
    ],
    two: [
      [-0.8, 2.6],
      [6, 1.0],
      [c + 0.5, 0],
    ],
    three: [
      [-1, 2.3],
      [6, 0.9],
      [d, 0],
    ],
    four: [
      [-0.4, 2.2],
      [9, 0.9],
      [h, 0],
    ],
    five: [
      [-1.1, 1.9],
      [6, 1.3],
      [n + 1.5, 1.7],
      [T.eased, 0],
    ],
    six: [
      [-0.6, 2.8],
      [18, 1.7],
      [S, 0.9],
      [T.kneels + 0.8, 0],
    ],
    seven: [
      [31, 0.75],
      [T.kick, 1.1],
      [T.end + 9, 1.4],
    ],
  }))
    for (let t = l[0][0]; ;) {
      const [, every] = l.findLast(q => q[0] <= t) ?? l[0];
      if (!every || t > T.end + 1) break;
      const hard = every < 1.2;
      for (let i = 0; i < 4; i++) {
        const t1 = t + i * (hard ? 0.07 : 0.13);
        puffs.push({ t: t1, at: add(men[k].part(t1, 'head').at, men[k].shown(t1, [0, 0.03, 0.13], true)), way: add(men[k].shown(t1, [0, -0.12, 1], true).map(v => v * (hard ? 0.95 : 0.5)), [0, 0, 0]), size: hard ? 0.2 : 0.15, long: 1.5 + 0.2 * i, much: (hard ? 0.5 : 0.45) * (1 - 0.15 * i), rises: true }); // prettier-ignore
      }
      t += every;
    }
  // and the snow goes up where somebody comes down in it
  for (const [t0, x, f, k] of [[d + 0.8, 0.55, 5.0, 1], [T.three + 0.9, 0.42, 1.8, 0.9], [h + 1.1, -1.1, 2.9, 0.9], [T.kneels, 2.3, 6.44, 0.6], [T.six, 1.6, 6.44, 1.1], [T.hands, 1.3, 3.2, 0.7], [T.kick + 0.6, 1.3, 3.6, 1.1], [T.catch - 0.12, 1.76, 2.5, 0.7]])
    for (let i = 0; i < 7; i++) { const w = [sin(i * 2.4), 0.35 + 0.2 * sin(i * 5), cos(i * 2.4)]; puffs.push({ t: t0 + 0.01 * i, at: [x + w[0] * 0.2, 0.08, f + w[2] * 0.2], way: w.map(v => v * 1.3 * k), size: 0.42 * k, long: 0.9 + 0.1 * i, much: 0.75 }); } // prettier-ignore
  const floor = (x, f) => abs(x - 1.45) < 0.95 && abs(f - 0.4) < 0.135 ? [BENCH.high, BENCH.seat] : f < 0.05 ? [-9] : null, // prettier-ignore
    smeared = bloody();
  const things = t => {
    const o = [{ kind: 'chopper', id: 'axe', shape: broad, edge: [0, -1, 0.3], from: hand(one0)(min(t, A)).from, ...axe(min(t, A + 0.01)) }, { kind: 'cup', id: 'cup', shape: drinksUp, edge: [1, 0, 0], ...cupAt(t) }];
    o.push({ kind: 'sword', id: 'his', edge: [1, 0, 0], ...(t > A && t < T.six + 1.3 && { shape: smeared }), ...(t < T.rise + 0.6 ? { ...STOOD, from: BENCH.seat } : t < T.stands + 0.06 ? hand(he)(t) : LEFT) });
    o.push({ kind: 'sword', id: 's2', ...(t < c + 0.16 ? hand(two)(t) : sword2.at(t)) });
    o.push({ kind: 'spear', id: 'sp', edge: [1, 0, 0], ...(t < d + 0.03 ? shaft(t) : spear.at(t)) });
    o.push({ kind: 'dagger', id: 'k1', ...(t < h + 0.1 ? hand(four)(t) : knife1.at(t)) }, { kind: 'dagger', id: 'k2', ...(t < g + 0.3 ? hand(four, 0)(t) : knife2.at(t)) });
    o.push({ kind: 'sword', id: 's5', ...(t < T.c3 + 0.12 ? hand(five)(t) : sword5.at(t)) });
    o.push({ kind: 'sword', id: 's6', ...(t < T.drops ? hand(six)(t) : sword6.at(t)) });
    // what is left in the cup, drop by drop
    for (let i = 0; i < DROPS; i++) {
      const t0 = T.pours + 0.36 + i * 0.021,
        u = t - t0;
      if (u < 0 || u > 0.6) continue;
      const q = cupAt(t0),
        v = unit([q.way[0], 0, q.way[2]]),
        p = add(add(q.at, q.way, 0.11), v, 0.35 * u);
      p[1] -= 4.9 * u * u;
      if (p[1] > 0.2) o.push({ kind: 'drop', id: 'drop' + (i % 30), shape: drop, at: p, way: unit([v[0] * 0.35, -0.4 - 9.8 * u, v[2] * 0.35]), edge: [1, 0, 0] });
    }
    if (t > 28) o.push({ kind: 'sword', id: 's7', ...(t < q + 0.34 ? hand(seven)(t) : sword7.at(t)) });
    return o;
  }; // prettier-ignore

  const marks = [
    a,
    A,
    b,
    c,
    d,
    e,
    e2,
    g,
    h,
    T.c1,
    T.c2,
    T.c3,
    n,
    T.k1,
    T.k2,
    T.k3,
    B,
    S,
    T.six,
    q,
    T.belly,
    T.face,
    T.kick,
    T.boot,
  ];
  for (const k in men) men[k].soften(marks);
  const spot = k => add(M[k][0][0], M[k][0][1], 0.55),
    bursts = [
      ...['parry', 'c1', 'c2', 'c3', 'k1', 'k2'].map(k => [T[k], k === 'parry' ? [0.0, 1.5, 2.36] : spot(k), [0.2, 0.8, 0.2], 1]), [T.k3, [2.06, 1.5, 6.24], [0, 1, 0], 1],
    ]; // prettier-ignore
  const mouths = {
    he: [[-2, 0]],
    one: [[-2, 0], [3.9, -0.6], [4.3, 0.8], [a - 0.05, 1], [a + 0.2, -0.6], [A - 0.05, -0.8], [A + 0.05, 0.7], [A + 1, 0.3]],
    two: [[-2, 0], [b - 0.5, 0.7], [b, 0.9], [b + 0.25, 0.3], [c - 0.05, 0.5], [c + 0.08, 1], [c + 0.8, 0.5], [d + 1, 0.3]],
    three: [[-2, 0], [c - 0.4, -0.7], [c, 0.7], [c + 0.3, 0.6], [d, 0.6], [d + 0.08, 1], [d + 0.8, 0.3]],
    four: [[-2, -0.4], [e, 0.4], [e2, 0.4], [g, -0.6], [g + 0.08, 1], [h - 0.1, 0.5], [h + 0.05, 0.9], [h + 0.8, 0.3]],
    five: [[-2, 0.1], [A + 0.5, 0.4], [12, 0.3], [T.c1 - 0.3, 0.8], [T.c1, 0.9], [T.c3, 0.5], [n - 0.1, 0.6], [n + 0.05, 0.95], [n + 0.9, 0.35], [T.eased + 1, 0.2]],
    six: [[-2, 0], [2.6, 0], [2.8, 0.5], [3.0, 0.1], [3.2, 0.5], [3.45, 0], [T.k1 - 0.2, -0.6], [T.k3, -0.9], [B - 0.05, -0.8], [B + 0.05, 0.8], [S, 0.5], [S + 0.1, 0.9], [S + 0.6, 0.3], [T.six, 0.3]],
    seven: [[29, 0.5], [32.6, 0.5], [32.9, 0.7], [33.1, 1], [q - 0.05, 1], [q + 0.2, -0.6], [q + 0.4, 0.9], [T.belly, 0.4], [T.belly + 0.08, 1], [T.face + 0.1, 0.8], [T.hands + 0.4, 0.5], [T.kick, -0.6], [T.kick + 0.08, 1], [T.boot, 0.4], [T.boot + 0.1, 0.9], [T.pours, 0.5], [T.pours + 0.3, 0.9], [T.pours + 1.4, 0.6], [T.pours + 3, 0.35]],
  }; // prettier-ignore
  return {
    T,
    men,
    things,
    lost,
    off,
    limbs,
    sheds,
    puffs,
    floor,
    bursts,
    mouths,
    M,
    shaft,
    held7,
    chest5,
    back4,
    goal3,
    cup0,
    axe,
  };
}
// The keys of an arm as they were given.
const raw = l => l.map(({ v, go, fixed, ...o }) => (void (v, go, fixed), o)),
  cross3 = (a, b) => unit([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]);
let made;
let wine;
function dropShape() {
  if (wine) return wine;
  const g = new THREE.SphereGeometry(1, 6, 5).toNonIndexed().scale(0.0045, 0.02, 0.0045);
  g.deleteAttribute('uv');
  g.setAttribute('aCol', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [0.2, 0.015, 0.025]).flat(), 3)); // prettier-ignore
  return (wine = g);
}
// His sword after the first of them.
let red;
function bloody() {
  if (red) return red;
  const g = shape(SWORD).clone(),
    { aCol: c, position: p } = g.attributes;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i),
      k = y < 0.2 ? 0 : min(0.92, 0.35 + 0.8 * y + 0.25 * sin(i * 7.3));
    if (k) c.setXYZ(i, ...[0.13, 0.006, 0.005].map((v, j) => [c.getX, c.getY, c.getZ][j].call(c, i) * (1 - k) + v * k)); // prettier-ignore
  }
  return (red = g);
}
// A woodman's axe with a broad blade: the game's own, but cold.
let cold;
function broadAxe() {
  if (cold) return cold;
  const g = shape(AXE).clone(),
    { array: c, count } = g.attributes.aCol;
  for (let i = 0; i < count; i++) if (c[3 * i] > 1) c.set([0.3, 0.3, 0.3], 3 * i);
  return (cold = g);
}
// A copper cup on a foot, wine in it: +y up, its foot at 0.
function cupShape() {
  if (made) return made;
  const g = new THREE.LatheGeometry([[0, 0], [0.034, 0], [0.034, 0.006], [0.012, 0.014], [0.011, 0.04], [0.03, 0.056], [0.041, 0.08], [0.042, 0.112], [0.038, 0.112], [0.036, 0.096], [0, 0.095]].map(v => new THREE.Vector2(...v)), 14).toNonIndexed(), // prettier-ignore
    p = g.attributes.position,
    C = [];
  for (let i = 0; i < p.count; i++) {
    const k = i - (i % 3),
      y = min(p.getY(k), p.getY(k + 1), p.getY(k + 2)),
      r = max(...[0, 1, 2].map(j => hypot(p.getX(k + j), p.getZ(k + j)))),
      wine = y > 0.09 && r < 0.0365;
    C.push(...(wine ? [0.05, 0.006, 0.008] : [0.24, 0.115, 0.05]));
  }
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  g.setAttribute('aCol', new THREE.Float32BufferAttribute(C, 3));
  return (made = g);
}
// Nobody pays these: everyone wears what he has.
export const DRESS = {
  he: { folk: 0, tone: 0.35, build: 0.1, grey: 0.9, fit: worn(140, 'hunter', KIT.cloak + KIT.leather, 0x2c2b2e, 0x3a322a) },
  one: { folk: 1, tone: 0.3, build: 0.9, fit: worn(23, 'soldier', KIT.leather + KIT.strips, 0x4a5a38, 0x3c2a20) },
  two: { later: [[T.three, { wear: WEAR.scar + WEAR.chest }]], folk: 2, tone: 0.6, build: 0.0, wear: WEAR.scar, fit: worn(35, 'hunter', KIT.strips + KIT.pouch, 0x2f4a62, 0x54422e) },
  three: { later: [[T.three, { wear: WEAR.chest }]], folk: 3, tone: 0.15, build: 0.1, fit: worn(52, 'soldier', KIT.leather + KIT.coif, 0x8a7a58, 0x2e2621) },
  four: { folk: 1, tone: 0.8, build: -0.7, fit: worn(61, 'hunter', KIT.cowl + KIT.strips, 0x5e3a58, 0x3a3230) },
  five: { folk: 2, tone: 0.45, build: -0.4, fit: worn(77, 'hunter', KIT.cap + KIT.pouch, 0x9a7a3a, 0x453526) },
  six: { later: [[T.slash, { wear: WEAR.chest }]], folk: 3, tone: 0.25, build: 0.5, fit: worn(88, 'soldier', KIT.cloak + KIT.leather, 0x6e241e, 0x2a2320) },
  seven: { from: 30.5, later: [[T.face, { wear: WEAR.face }]], folk: 0, tone: 0.55, build: -0.8, fit: worn(95, 'hunter', KIT.strips, 0x8c8468, 0x5a4a34) },
}; // prettier-ignore
