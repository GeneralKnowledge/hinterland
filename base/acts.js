// Movements of a whole body, written as a few key poses each. What happens in between, and everything a key says nothing about, is worked out in acting.js:
// knees and elbows, arms that swing, steps, the weight of a fall, nobody in the ground, hands really on the other one.
//
// A new movement is one entry here. Look at it with `node base/tools/acts.mjs only=name`: a strip of pictures, and what is wrong with it.
//   keys: each has its time `t` in seconds and says only what matters then; each thing goes smoothly from the last key that names it to the next that does.
//     Places are [to the right, up, forwards] in metres from where they stood when it began, for somebody 1.8 m tall. Angles are degrees.
//     hips     where the middle of the hips is: 0.95 up when standing, 0.5 on one's knees, 0.13 lying
//     up       which way the back goes from the hips: [0, 1, 0] standing, [0, 0, 1] lying with the head forwards
//     front    which way the belly looks; left out, it follows from `up`. Needed for whoever lies
//     bend     the chest against the hips: [bowed forwards, leaning to the right, turned to the right]
//     head     the same for the head against the chest
//     handL, handR   where a hand is; 'free': it hangs, swings and trails behind; 'other.back': on the back of the other of two (back, chest, head, shoulderL, shoulderR, hips, handL, handR)
//     footL, footR   where a foot is, a step from place to place; 'free': it goes with the body
//     shaft    which way a spear in the right hand points
//     drop     1: they fall to this key, so it comes faster and faster, and there is a jolt when they land
//   loop: it goes round, the last key is the first again. only: 'up' leaves the legs to whatever else they do, such as walking; then places go with them.
//   clock: everybody who does it does it at the same moment. in, out: seconds it takes to come from, and go back to, whatever else they do.
//   stays: at the end they stay as they are. shakes: metres they tremble. aloft: there is no ground under them.
//   ends: how they lie then, for whatever comes next: 'prone' (head forwards, face down), 'supine' (head backwards, face up), 'side'.
import { GESTURES } from './gestures.js';
import { FIGHTING } from './blows.js';

const AT = [0, 1, 0]; // upright
// Where the stone of `liftsstone` is after t seconds, from where they stand, for somebody 1.8 m tall: [up, forwards].
export function lifted(t) {
  const l = ACTS.liftsstone.keys;
  t %= l.at(-1).t;
  const i = Math.max(0, l.findIndex(k => k.t > t) - 1),
    [a, b] = [l[i], l[i + 1]],
    u = (t - a.t) / (b.t - a.t),
    s = u * u * (3 - 2 * u);
  return [1, 2].map(c => a.handR[c] + (b.handR[c] - a.handR[c]) * s);
}
export const ACTS = {
  ...GESTURES,
  ...FIGHTING,
  // a stone from the ground to the belly, up over the head, and down again (LIFTED says where it is meanwhile)
  liftsstone: { loop: true, in: 0.4, out: 0.4, keys: [
    { t: 0, hips: [0, 0.56, -0.16], up: [0, 0.8, 0.6], bend: [18, 0, 0], head: [-16, 0, 0], handL: [-0.17, 0.14, 0.4], handR: [0.17, 0.14, 0.4], footL: [-0.24, 0, 0.02], footR: [0.24, 0, 0.02] },
    { t: 0.5, hips: [0, 0.54, -0.16], up: [0, 0.8, 0.6], bend: [20, 0, 0], head: [-20, 0, 0], handL: [-0.17, 0.16, 0.4], handR: [0.17, 0.16, 0.4] },
    { t: 1.5, hips: [0, 0.88, -0.02], up: [0, 1, -0.04], bend: [2, 0, 0], head: [0, 0, 0], handL: [-0.17, 0.98, 0.3], handR: [0.17, 0.98, 0.3] },
    { t: 2.1, hips: [0, 0.8, -0.04], up: [0, 1, 0.02], bend: [-6, 0, 0], head: [-8, 0, 0], handL: [-0.17, 1.3, 0.28], handR: [0.17, 1.3, 0.28] },
    { t: 2.8, hips: [0, 0.94, 0], up: AT, bend: [-4, 0, 0], head: [-14, 0, 0], handL: [-0.17, 1.98, 0.12], handR: [0.17, 1.98, 0.12] },
    { t: 3.5, hips: [0, 0.94, 0], up: AT, bend: [-4, 0, 0], head: [-14, 0, 0], handL: [-0.17, 1.98, 0.12], handR: [0.17, 1.98, 0.12] },
    { t: 4.3, hips: [0, 0.88, -0.02], up: [0, 1, -0.04], bend: [2, 0, 0], head: [0, 0, 0], handL: [-0.17, 0.98, 0.3], handR: [0.17, 0.98, 0.3] },
    { t: 5.3, hips: [0, 0.56, -0.16], up: [0, 0.8, 0.6], bend: [18, 0, 0], head: [-16, 0, 0], handL: [-0.17, 0.14, 0.4], handR: [0.17, 0.14, 0.4], footL: [-0.24, 0, 0.02], footR: [0.24, 0, 0.02] },
    { t: 7.2, hips: [0, 0.56, -0.16], up: [0, 0.8, 0.6], bend: [18, 0, 0], head: [-16, 0, 0], handL: [-0.17, 0.14, 0.4], handR: [0.17, 0.14, 0.4] },
  ] },
  // ---- being pushed. Somebody is shoved to their right, reels two or three steps and catches themselves
  staggers: { in: 0.12, out: 0.35, keys: [
    { t: 0.1, hips: [0.1, 0.92, 0.02], up: [0.32, 0.95, 0.02], bend: [6, -20, 12], head: [4, -20, 0], footL: [-0.1, 0, 0], footR: [0.11, 0, 0], handL: 'free', handR: 'free' },
    { t: 0.36, hips: [0.42, 0.84, 0.06], up: [0.36, 0.93, 0.08], bend: [16, -4, 14], footL: [-0.08, 0, 0], footR: [0.6, 0, 0.1], handL: [0, 1.3, 0.34], handR: [0.98, 1.12, 0.22] },
    { t: 0.66, hips: [0.72, 0.85, 0.12], up: [0.16, 0.97, 0.2], bend: [18, 10, -4], head: [-8, 0, -12], footL: [0.5, 0, 0.16], footR: [0.62, 0, 0.1], handL: [0.3, 1.12, 0.44], handR: [1.2, 1.2, 0.2] },
    { t: 0.98, hips: [0.94, 0.91, 0.12], up: [-0.05, 1, 0.08], bend: [10, -4, -12], head: [0, 0, -38], footL: [0.52, 0, 0.16], footR: [1.08, 0, 0.12], handL: 'free', handR: [1.32, 1.0, 0.26] },
    { t: 1.35, hips: [0.99, 0.95, 0.1], up: AT, bend: [3, 0, -10], head: [0, 0, -48], footL: [0.86, 0, 0.06], footR: [1.08, 0, 0.12], handL: 'free', handR: 'free' },
    { t: 1.9, hips: [0.99, 0.95, 0.1], up: AT, bend: [0, 0, 0], head: [0, 0, 0] },
  ] },
  // pushed from behind: two quick steps forwards, arms out in front
  stumbles: { in: 0.12, out: 0.35, keys: [
    { t: 0.1, hips: [0, 0.93, 0.12], up: [0, 0.97, 0.2], bend: [-10, 0, 0], head: [-18, 0, 0], footL: [-0.1, 0, 0], footR: [0.1, 0, 0], handL: 'free', handR: 'free' },
    { t: 0.36, hips: [0.02, 0.85, 0.46], up: [0.02, 0.9, 0.42], bend: [14, 0, -8], head: [-14, 0, 0], footL: [-0.1, 0, 0], footR: [0.11, 0, 0.56], handL: [-0.3, 1.1, 0.96], handR: [0.4, 1.12, 0.7] },
    { t: 0.68, hips: [0, 0.86, 0.92], up: [0, 0.95, 0.3], bend: [16, 0, 8], head: [-14, 0, 0], footL: [-0.1, 0, 1.1], footR: [0.11, 0, 0.56], handL: [-0.36, 1.12, 1.2], handR: [0.34, 1.02, 1.3] },
    { t: 1.05, hips: [0, 0.92, 1.14], up: [0, 1, 0.04], bend: [8, 0, 0], footL: [-0.1, 0, 1.1], footR: [0.1, 0, 1.2], handL: 'free', handR: 'free' },
    { t: 1.4, hips: [0, 0.95, 1.14], up: AT, bend: [2, 0, 26], head: [0, 0, 50] },
    { t: 2.1, hips: [0, 0.95, 1.14], up: AT, bend: [0, 0, 0], head: [0, 0, 0] },
  ] },
  // pushed in the chest: back a step or two, arms going round
  reels: { in: 0.12, out: 0.35, keys: [
    { t: 0.1, hips: [0, 0.93, -0.1], up: [0, 0.98, -0.18], bend: [16, 0, 0], head: [16, 0, 0], footL: [-0.1, 0, 0], footR: [0.1, 0, 0], handL: 'free', handR: 'free' },
    { t: 0.38, hips: [0, 0.86, -0.4], up: [0.02, 0.95, -0.3], bend: [20, 0, 10], head: [8, 0, 0], footL: [-0.11, 0, -0.52], footR: [0.1, 0, 0], handL: [-0.66, 1.36, -0.3], handR: [0.6, 1.2, -0.1] },
    { t: 0.7, hips: [0, 0.86, -0.74], up: [0, 0.99, -0.12], bend: [20, 0, -10], footL: [-0.11, 0, -0.52], footR: [0.12, 0, -0.98], handL: [-0.6, 1.1, -0.4], handR: [0.66, 1.36, -0.7] },
    { t: 1.1, hips: [0, 0.92, -0.84], up: [0, 1, 0.05], bend: [8, 0, 0], head: [0, 0, 0], footL: [-0.12, 0, -0.76], footR: [0.12, 0, -0.98], handL: 'free', handR: 'free' },
    { t: 1.7, hips: [0, 0.95, -0.86], up: AT, bend: [0, 0, 0] },
  ] },
  // pushed from behind: forwards on to hands and knees, then flat
  fallsforward: { in: 0.1, stays: true, ends: 'prone', keys: [
    { t: 0.1, hips: [0, 0.93, 0.13], up: [0, 0.97, 0.2], bend: [-14, 0, 0], head: [-22, 0, 0], footL: [-0.1, 0, 0.02], footR: [0.1, 0, -0.04], handL: 'free', handR: 'free' },
    { t: 0.34, hips: [0.01, 0.8, 0.5], up: [0.03, 0.84, 0.54], bend: [10, 0, 6], head: [-16, 0, 0], footL: [-0.1, 0, 0.02], footR: [0.11, 0, 0.5], handL: [-0.26, 0.86, 0.98], handR: [0.28, 0.92, 0.94] },
    { t: 0.62, drop: 1, hips: [0, 0.5, 0.92], up: [0, 0.22, 0.97], bend: [4, 0, 0], head: [-24, 0, 0], footL: [-0.12, 0.05, 0.48], footR: [0.12, 0.05, 0.52], handL: [-0.24, 0, 1.38], handR: [0.25, 0, 1.44] },
    { t: 0.95, hips: [0.02, 0.47, 0.98], up: [0, 0.1, 1], bend: [12, 0, 0], head: [18, 0, 0], handL: [-0.24, 0, 1.38], handR: [0.25, 0, 1.44], footL: [-0.12, 0.05, 0.48], footR: [0.12, 0.05, 0.52] },
    { t: 1.35, drop: 1, hips: [0, 0.13, 1.1], up: [0.03, 0.02, 1], front: [0, -1, 0.02], bend: [0, 0, 6], head: [0, 0, 62], footL: [-0.15, 0.05, 0.24], footR: [0.17, 0.05, 0.25], handL: [-0.42, 0, 1.4], handR: [0.36, 0, 1.68] },
    { t: 2, hips: [0, 0.13, 1.1], up: [0.03, 0.02, 1], front: [0, -1, 0.02], bend: [0, 0, 6], head: [4, 0, 66] },
  ] },
  // struck or pushed from in front: on to the seat, then on the back
  fallsback: { in: 0.1, stays: true, ends: 'supine', keys: [
    { t: 0.1, hips: [0, 0.92, -0.12], up: [0, 0.98, -0.18], bend: [16, 0, 0], head: [20, 0, 0], footL: [-0.1, 0, 0], footR: [0.1, 0, 0.02], handL: 'free', handR: 'free' },
    { t: 0.32, hips: [0, 0.72, -0.42], up: [0, 0.86, -0.42], bend: [22, 0, 5], head: [14, 0, 0], footL: [-0.12, 0, -0.32], footR: [0.12, 0, 0.02], handL: [-0.52, 1.18, -0.2], handR: [0.5, 1.26, -0.12] },
    { t: 0.56, drop: 1, hips: [0, 0.14, -0.66], up: [0.02, 0.72, -0.68], bend: [26, 0, 4], head: [18, 0, 0], footL: [-0.15, 0, -0.18], footR: [0.13, 0, 0.02], handL: [-0.36, 0, -0.96], handR: [0.38, 0, -0.9] },
    { t: 0.86, drop: 1, hips: [0, 0.13, -0.7], up: [0.03, 0.03, -1], front: [0, 1, 0.05], bend: [0, 0, 0], head: [6, 0, 10], footL: [-0.16, 0, -0.16], footR: [0.15, 0.02, 0.06], handL: [-0.56, 0, -1.06], handR: [0.6, 0, -1.16] },
    { t: 1.5, hips: [0, 0.13, -0.7], up: [0.03, 0.03, -1], front: [0, 1, 0.05], head: [-4, 0, 26], footL: [-0.2, 0, -0.12], footR: [0.17, 0.03, 0.15] },
  ] },
  // ---- struck down for good, each another way; they come out of the planned fights (hinterland/film/*_fight.js). They end where the falls above end.
  // cut across the front: goes on a step, stands, and does not know it yet; then the knees, then the face
  sinks: { in: 0.1, stays: true, ends: 'prone', keys: [
    { t: 0.12, hips: [0, 0.9, -0.03], up: [0, 0.99, 0.12], bend: [22, 0, 0], head: [12, 0, 0], footL: [-0.1, 0, 0], footR: [0.11, 0, -0.04], handL: [-0.02, 1.12, 0.32], handR: 'free' },
    { t: 0.55, hips: [0, 0.92, 0.2], up: [0, 1, 0.05], bend: [6, 0, 0], head: [0, 0, 0], footL: [-0.1, 0, 0.32], footR: [0.11, 0, -0.04], handL: [0, 1.12, 0.46], handR: 'free' },
    { t: 1.25, hips: [0, 0.91, 0.22], up: AT, bend: [8, 2, 0], head: [12, 0, 0], footL: [-0.1, 0, 0.32], footR: [0.12, 0, 0.12], handL: [0, 1.1, 0.46], handR: 'free' },
    { t: 1.7, drop: 1, hips: [0, 0.5, 0.42], up: [0, 1, 0.03], bend: [6, 0, 0], head: [16, 0, 0], footL: [-0.12, 0.05, 0], footR: [0.12, 0.05, -0.02], handL: 'free', handR: 'free' },
    { t: 2.2, hips: [0, 0.48, 0.42], up: [0, 1, -0.04], bend: [6, 0, 0], head: [-14, 0, 0], footL: [-0.12, 0.05, 0], footR: [0.12, 0.05, -0.02], handL: 'free', handR: 'free' },
    { t: 2.8, drop: 1, hips: [0, 0.14, 0.82], up: [0, 0.03, 1], front: [0, -1, 0.02], bend: [0, 0, 0], head: [0, 0, 44], footL: [-0.14, 0.05, -0.04], footR: [0.14, 0.05, -0.05], handL: [-0.44, 0, 1.2], handR: [0.32, 0, 1.0] },
    { t: 3.4, hips: [0, 0.13, 0.82], up: [0, 0.03, 1], front: [0, -1, 0.02], head: [4, 0, 50] },
  ] },
  // a point in the neck from above: a jerk, a hand at it, two steps that do not know where they go, the knees, and the face
  chokes: { in: 0.07, stays: true, ends: 'prone', keys: [
    { t: 0.1, hips: [0, 0.89, -0.05], up: [0.03, 0.99, 0.1], bend: [18, 10, 6], head: [16, 14, 0], footL: [-0.1, 0, 0], footR: [0.11, 0, -0.04], handL: [-0.3, 1.2, 0.3], handR: 'free' },
    { t: 0.55, hips: [0, 0.93, -0.06], up: [0, 1, -0.03], bend: [2, 4, 0], head: [-8, 8, 0], footL: [-0.1, 0, 0], footR: [0.12, 0, -0.24], handL: [0.03, 1.44, 0.14], handR: 'free' },
    { t: 1.15, hips: [0.1, 0.9, 0.16], up: [0.08, 1, 0.08], bend: [10, 8, -8], head: [10, 10, -6], footL: [-0.06, 0, 0.3], footR: [0.12, 0, -0.24], handL: [0.1, 1.38, 0.34], handR: 'free' },
    { t: 1.7, hips: [0.16, 0.89, 0.3], up: [-0.04, 1, 0.05], bend: [10, -8, 6], head: [18, -6, 0], footL: [-0.06, 0, 0.3], footR: [0.3, 0, 0.3], handL: [0.14, 1.34, 0.46], handR: 'free' },
    { t: 2.15, drop: 1, hips: [0.14, 0.5, 0.52], up: [0, 1, 0.03], bend: [8, 0, 0], head: [18, 0, 0], footL: [0, 0.05, 0.08], footR: [0.28, 0.05, 0.1], handL: [0.1, 0.98, 0.72], handR: 'free' },
    { t: 2.85, hips: [0.14, 0.48, 0.52], up: [0, 1, -0.03], bend: [4, 4, 0], head: [-12, 6, 0], footL: [0, 0.05, 0.08], footR: [0.28, 0.05, 0.1], handL: 'free', handR: 'free' },
    { t: 3.45, drop: 1, hips: [0.14, 0.14, 0.92], up: [0, 0.03, 1], front: [0, -1, 0.02], bend: [0, 0, 0], head: [0, 0, 44], footL: [0, 0.05, 0.06], footR: [0.28, 0.05, 0.05], handL: [-0.3, 0, 1.3], handR: [0.48, 0, 1.06] },
    { t: 4, hips: [0.14, 0.13, 0.92], up: [0, 0.03, 1], front: [0, -1, 0.02], head: [4, 0, 50] },
  ] },
  // off one foot and through the air with something in the right hand, which whoever strikes with it moves (leap.js)
  leaps: { aloft: true, in: 0.07, out: 0.1, keys: [
    { t: 0, hips: [0, 0.9, 0], up: [0, 1, 0.16], bend: [10, 0, 0], head: [-10, 0, 0], footL: [-0.1, 0.2, 0.3], footR: [0.1, -0.02, -0.34], handL: [-0.34, 1.2, 0.3], handR: 'free' },
    { t: 0.16, hips: [0, 0.96, 0], up: [0, 1, 0.06], bend: [-6, 0, 12], head: [4, 0, -8], footL: [-0.1, 0.48, 0.26], footR: [0.1, 0.1, -0.52], handL: [-0.46, 1.5, 0.34], handR: 'free' },
    { t: 0.36, hips: [0, 0.96, 0], up: [0, 1, 0.1], bend: [0, 0, 10], head: [8, 0, -8], footL: [-0.1, 0.46, 0.24], footR: [0.1, 0.26, -0.5], handL: [-0.5, 1.42, 0.2], handR: 'free' },
    { t: 0.56, hips: [0, 0.94, 0], up: [0, 1, 0.16], bend: [20, 0, -10], head: [6, 0, 0], footL: [-0.1, 0.1, 0.34], footR: [0.1, 0.24, -0.42], handL: [-0.5, 1.18, -0.1], handR: 'free' },
    { t: 0.7, hips: [0, 0.86, 0], up: [0, 1, 0.14], bend: [22, 0, -8], head: [0, 0, 0], footL: [-0.1, 0, 0.3], footR: [0.1, 0.16, -0.36], handL: [-0.48, 1.0, -0.06], handR: 'free' },
  ] },
  // and down again, still going: the legs run it off
  alights: { only: 'up', in: 0.05, out: 0.3, keys: [
    { t: 0, bend: [24, 0, -8], head: [-4, 0, 0] }, { t: 0.14, bend: [36, 0, -4], head: [-14, 0, 0] }, { t: 0.5, bend: [12, 0, 0], head: [-4, 0, 0] }, { t: 0.75, bend: [0, 0, 0], head: [0, 0, 0] },
  ] },
  // the head, and as much of the rest as has to go with it, out of the way of something, to their right
  slips: { only: 'up', in: 0.05, out: 0.2, keys: [
    { t: 0, bend: [0, 0, 0], head: [0, 0, 0] }, { t: 0.13, bend: [8, 30, -16], head: [2, 20, 10] }, { t: 0.3, bend: [8, 31, -18], head: [2, 20, 12] }, { t: 0.55, bend: [0, 0, 0], head: [0, 0, 0] },
  ] },
  // from the shoulder down: it turns them round, and they go over backwards with their arms out
  spins: { in: 0.08, stays: true, ends: 'supine', keys: [
    { t: 0.1, hips: [0.02, 0.9, -0.08], up: [0.1, 0.98, -0.1], bend: [12, 12, 26], head: [14, 10, 12], footL: [-0.1, 0, 0.02], footR: [0.11, 0, 0], handL: [-0.36, 1.36, 0.36], handR: [0.62, 1.34, 0.1] },
    { t: 0.4, hips: [0.12, 0.8, -0.34], up: [0.22, 0.94, -0.26], bend: [10, 12, 30], head: [8, 0, 14], footL: [-0.04, 0, 0.02], footR: [0.24, 0, -0.44], handL: [-0.3, 1.3, 0.02], handR: [0.76, 1.3, -0.5] },
    { t: 0.82, drop: 1, hips: [0.16, 0.14, -0.72], up: [0.1, 0.05, -1], front: [0.2, 1, 0.05], bend: [6, 0, 8], head: [10, 0, 0], footL: [-0.02, 0.02, -0.02], footR: [0.32, 0, 0.02], handL: [-0.42, 0.1, -1.3], handR: [0.8, 0, -1.2] },
    { t: 1.5, hips: [0.16, 0.13, -0.73], up: [0.1, 0.03, -1], front: [0, 1, 0.05], bend: [0, 0, 0], head: [-2, 0, -34], footL: [-0.04, 0.03, 0.04], footR: [0.34, 0.02, 0.05], handL: [-0.5, 0, -1.26], handR: [0.82, 0, -1.22] },
  ] },
  // in the belly: doubled up over it, on the knees, and over on to their right side with the knees drawn in
  folds: { in: 0.1, stays: true, ends: 'side', keys: [
    { t: 0.14, hips: [0, 0.86, -0.14], up: [0, 0.92, 0.32], bend: [34, 0, 0], head: [16, 0, 0], footL: [-0.12, 0, 0], footR: [0.12, 0, 0.02], handL: [-0.05, 0.98, 0.26], handR: [0.06, 0.94, 0.26] },
    { t: 0.55, hips: [0.02, 0.74, -0.08], up: [0, 0.84, 0.46], bend: [36, 0, 6], head: [22, 0, 0], footL: [-0.12, 0, 0], footR: [0.12, 0, -0.34], handL: [-0.05, 0.86, 0.36], handR: [0.06, 0.82, 0.36] },
    { t: 0.95, drop: 1, hips: [0.02, 0.48, 0], up: [0.04, 0.8, 0.56], bend: [36, 0, 0], head: [28, 0, 0], footL: [-0.12, 0.05, -0.42], footR: [0.13, 0.05, -0.44], handL: [-0.04, 0.62, 0.44], handR: [0.06, 0.58, 0.44] },
    { t: 1.6, hips: [0.06, 0.46, 0.02], up: [0.14, 0.62, 0.74], bend: [38, 4, 0], head: [30, 0, 0], footL: [-0.12, 0.05, -0.42], footR: [0.13, 0.05, -0.44], handL: [0, 0.46, 0.5], handR: [0.1, 0.42, 0.5] },
    { t: 2.15, drop: 1, hips: [0.34, 0.16, 0.06], up: [0.94, 0.03, 0.34], front: [-0.34, -0.1, 0.94], bend: [34, 0, 0], head: [26, 0, 0], footL: [0.06, 0.1, 0.3], footR: [-0.02, 0.05, 0.12], handL: [0.62, 0.2, 0.46], handR: [0.66, 0.05, 0.44] },
    { t: 2.9, hips: [0.34, 0.15, 0.06], up: [0.95, 0.02, 0.3], front: [-0.3, -0.1, 0.95], bend: [28, 0, 0], head: [18, 0, 0], footL: [0.1, 0.1, 0.3], footR: [0, 0.05, 0.1], handL: [0.66, 0.16, 0.46], handR: [0.74, 0.04, 0.44] },
  ] },
  // run through: the legs give way slowly, they sit down, look at it, and lie back
  sitsdown: { in: 0.1, stays: true, ends: 'supine', keys: [
    { t: 0.12, hips: [0, 0.9, -0.08], up: [0, 0.99, -0.05], bend: [22, 0, 0], head: [22, 0, 0], footL: [-0.1, 0, 0.02], footR: [0.1, 0, 0], handL: [-0.04, 1.16, 0.32], handR: [0.06, 1.1, 0.32] },
    { t: 0.7, hips: [0, 0.86, -0.16], up: [0, 0.98, -0.14], bend: [14, 0, 0], head: [-6, 0, 0], footL: [-0.12, 0, 0.02], footR: [0.12, 0, -0.18], handL: [-0.04, 1.1, 0.24], handR: [0.06, 1.04, 0.24] },
    { t: 1.35, hips: [0, 0.42, -0.4], up: [0, 0.94, -0.3], bend: [18, 0, 0], head: [6, 0, 0], footL: [-0.13, 0, 0.02], footR: [0.13, 0, -0.1], handL: [-0.04, 0.68, -0.02], handR: [0.4, 0.3, -0.6] },
    { t: 1.7, drop: 1, hips: [0, 0.14, -0.5], up: [0, 0.92, -0.38], bend: [22, 0, 0], head: [22, 0, 0], footL: [-0.15, 0, 0.12], footR: [0.14, 0, 0.02], handL: [-0.04, 0.42, -0.2], handR: [0.4, 0, -0.76] },
    { t: 2.7, hips: [0, 0.13, -0.5], up: [0.02, 0.84, -0.54], bend: [24, 0, 0], head: [26, 0, 0], footL: [-0.16, 0, 0.24], footR: [0.14, 0, 0.04], handL: [-0.04, 0.4, -0.24], handR: [0.42, 0, -0.8] },
    { t: 3.3, drop: 1, hips: [0, 0.13, -0.52], up: [0.04, 0.03, -1], front: [0, 1, 0.05], bend: [0, 0, 0], head: [2, 0, 20], footL: [-0.17, 0, 0.26], footR: [0.16, 0, 0.06], handL: [-0.08, 0.26, -0.72], handR: [0.6, 0, -0.96] },
    { t: 4, hips: [0, 0.13, -0.52], up: [0.04, 0.03, -1], front: [0, 1, 0.05], head: [-4, 0, 34], footL: [-0.18, 0.02, 0.3], footR: [0.2, 0.02, 0.14], handL: [-0.4, 0, -0.8], handR: [0.62, 0, -0.98] },
  ] },
  // a leg cut from under them: down on one knee and a hand, up again as far as it goes, and over to their right
  buckles: { in: 0.08, stays: true, ends: 'side', keys: [
    { t: 0.14, hips: [0.05, 0.76, 0], up: [0.16, 0.97, 0.12], bend: [16, 12, 0], head: [-6, 0, 0], footL: [-0.12, 0, 0.1], footR: [0.12, 0.04, -0.14], handL: 'free', handR: [0.5, 0.8, 0.3] },
    { t: 0.42, drop: 1, hips: [0.04, 0.5, 0.04], up: [0.1, 0.96, 0.26], bend: [18, 6, 0], head: [-14, 0, 0], footL: [-0.17, 0, 0.32], footR: [0.13, 0.05, -0.4], handL: [-0.2, 0.56, 0.34], handR: [0.4, 0, 0.44] },
    { t: 1.2, hips: [0.04, 0.5, 0.02], up: [0.06, 0.99, 0.1], bend: [8, 0, -14], head: [-14, 0, -10], footL: [-0.17, 0, 0.32], footR: [0.13, 0.05, -0.4], handL: [-0.18, 0.58, 0.32], handR: [0.42, 0.5, 0.36] },
    { t: 1.7, drop: 1, hips: [0.34, 0.17, 0], up: [0.98, 0.06, 0.16], front: [-0.16, 0, 1], bend: [16, 8, 0], head: [12, -6, 0], footL: [-0.04, 0.1, 0.36], footR: [-0.1, 0.05, -0.14], handL: [0.7, 0.14, 0.42], handR: [1.1, 0, 0.4] },
    { t: 2.4, hips: [0.35, 0.16, 0], up: [1, 0.02, 0.1], front: [-0.1, -0.1, 1], bend: [20, 0, 0], head: [10, 0, 6], footL: [0, 0.1, 0.34], footR: [-0.1, 0.05, -0.02], handL: [0.78, 0.04, 0.46], handR: [1.12, 0, 0.42] },
  ] },
  // knocked over to their right
  fallsaside: { in: 0.1, stays: true, ends: 'side', keys: [
    { t: 0.12, hips: [0.12, 0.9, 0], up: [0.42, 0.9, 0], bend: [8, -14, 10], head: [0, -24, 0], footL: [-0.1, 0, 0], footR: [0.11, 0, 0], handL: 'free', handR: 'free' },
    { t: 0.36, hips: [0.4, 0.68, 0.06], up: [0.66, 0.75, 0.08], bend: [20, 0, 14], footL: [-0.06, 0.04, 0.02], footR: [0.2, 0, -0.04], handL: [0.4, 1.3, 0.36], handR: [0.98, 0.6, 0.24] },
    { t: 0.62, drop: 1, hips: [0.62, 0.18, 0.04], up: [0.86, 0.48, 0.12], front: [0, 0.1, 1], bend: [22, 14, 8], head: [6, -14, 0], footL: [0.02, 0.1, 0.08], footR: [0.1, 0.05, -0.12], handL: [1.06, 0.42, 0.42], handR: [1.16, 0, 0.3] },
    { t: 0.95, drop: 1, hips: [0.66, 0.16, 0.04], up: [1, 0.02, 0.1], front: [-0.1, -0.12, 1], bend: [20, 0, 0], head: [10, 0, 4], footL: [0.08, 0.1, 0.34], footR: [-0.06, 0.05, 0.1], handL: [1.12, 0.03, 0.5], handR: [1.44, 0, 0.42] },
    { t: 1.6, hips: [0.66, 0.16, 0.04], up: [1, 0.02, 0.1], front: [-0.1, -0.12, 1], bend: [26, 0, 0], head: [16, 0, 0], handL: [1.08, 0.03, 0.46] },
  ] },
  // pulled over to their right by an arm or a shoulder: the chest goes first, a foot is late and catches behind the other, down on the hip, and on along the ground
  pulledover: { in: 0.1, stays: true, ends: 'prone', keys: [
    { t: 0.12, hips: [0.05, 0.92, 0.01], up: [0.26, 0.96, 0.05], bend: [10, 24, 22], head: [-6, -26, 10], footL: [-0.1, 0, 0], footR: [0.11, 0, 0], handL: 'free', handR: [0.74, 1.34, 0.26] },
    { t: 0.36, hips: [0.36, 0.83, 0.07], up: [0.5, 0.86, 0.12], bend: [16, 26, 26], head: [-10, -20, 16], footL: [-0.09, 0.03, 0], footR: [0.52, 0, 0.16], handL: [0.14, 1.42, 0.46], handR: [1.12, 1.2, 0.34] },
    { t: 0.6, hips: [0.72, 0.66, 0.13], up: [0.74, 0.65, 0.2], front: [0.2, -0.42, 0.88], bend: [18, 12, 12], head: [-16, -12, 6], footL: [0.36, 0.07, 0.1], footR: [0.54, 0.02, 0.15], handL: [0.98, 0.94, 0.62], handR: [1.44, 0.75, 0.36] },
    { t: 0.84, drop: 1, hips: [1.02, 0.24, 0.16], up: [0.92, 0.32, 0.2], front: [0.2, -0.62, 0.76], bend: [12, 8, 0], head: [-26, -8, 0], footL: [0.52, 0.12, 0.1], footR: [0.46, 0.05, 0.02], handL: [1.42, 0.06, 0.6], handR: [1.66, 0, 0.32] },
    { t: 1.08, drop: 1, hips: [1.18, 0.15, 0.18], up: [0.99, 0.02, 0.12], front: [0.02, -0.86, 0.5], bend: [4, 0, 0], head: [-14, 0, 10], footL: [0.5, 0.12, 0.2], footR: [0.42, 0.05, 0.06], handL: [1.62, 0, 0.56], handR: [1.88, 0, 0.28] },
    { t: 1.45, hips: [1.34, 0.13, 0.19], up: [1, 0.02, 0.1], front: [0, -1, 0.06], bend: [0, 0, 4], head: [2, 0, 44], footL: [0.6, 0.05, 0.36], footR: [0.52, 0.05, 0.08], handL: [1.7, 0, 0.62], handR: [1.98, 0, 0.1] },
    { t: 1.9, hips: [1.35, 0.13, 0.19], up: [1, 0.02, 0.1], front: [0, -1, 0.06], bend: [0, 0, 4], head: [2, 0, 50] },
  ] },
  // ---- on the ground. All of these begin and end lying with the head forwards
  // curled up on one side, the arms over the head, for as long as it goes on
  curls: { in: 0.35, loop: true, shakes: 0.008, ends: 'side', keys: [
    { t: 0.6, hips: [0, 0.16, 0], up: [-0.1, 0, 1], front: [1, 0.05, 0.1], bend: [44, 0, 0], head: [38, 0, 0], footL: [0.12, 0.05, -0.3], footR: [0.22, 0.14, -0.24], handL: [0.44, 0.06, 0.62], handR: [0.34, 0.26, 0.66] },
    { t: 1.7, bend: [50, 0, 0], head: [44, 0, 0], footL: [0.16, 0.05, -0.27], footR: [0.26, 0.14, -0.2] },
    { t: 2.8, bend: [44, 0, 0], head: [38, 0, 0], footL: [0.12, 0.05, -0.3], footR: [0.22, 0.14, -0.24] },
  ] },
  // up on to hands and knees, away from there, an arm over the head, and down again
  scrambles: { in: 0.3, stays: true, ends: 'prone', keys: [
    { t: 0.3, hips: [0, 0.2, 0], up: [0, 0.1, 1], front: [0, -1, 0.1], bend: [-14, 0, 0], head: [-22, 0, -20], handL: [-0.27, 0, 0.44], handR: [0.27, 0, 0.42], footL: [-0.13, 0.05, -0.72], footR: [0.14, 0.05, -0.6] },
    { t: 0.75, hips: [0, 0.45, 0.02], up: [0.02, 0.16, 0.98], front: [0, -0.98, 0.16], bend: [2, 0, 8], head: [-26, 0, -34], handL: [-0.24, 0, 0.5], handR: [0.25, 0, 0.46], footL: [-0.13, 0.05, -0.42], footR: [0.14, 0.05, -0.38] },
    { t: 1.15, hips: [0.02, 0.44, 0.22], up: [0, 0.12, 0.99], front: [0, -0.99, 0.12], bend: [4, 0, -8], head: [-14, 0, 24], handL: [-0.24, 0, 0.5], handR: [0.25, 0, 0.88], footL: [-0.13, 0.05, -0.22], footR: [0.14, 0.05, -0.38] },
    { t: 1.55, hips: [0, 0.42, 0.42], up: [0, 0.08, 1], front: [0, -1, 0.08], bend: [10, 0, 6], head: [22, 0, 10], handL: [-0.22, 0, 0.98], handR: [0.25, 0, 0.88], footL: [-0.13, 0.05, -0.22], footR: [0.14, 0.05, 0.02] },
    { t: 1.95, drop: 1, hips: [0.02, 0.17, 0.44], up: [0, 0.02, 1], front: [0, -1, 0.02], bend: [10, 0, 0], head: [20, 0, 0], handL: [-0.2, 0.02, 1.02], handR: [0.2, 0.14, 1.02], footL: [-0.15, 0.05, -0.22], footR: [0.16, 0.05, 0.0] },
  ] },
  // the strength goes out of them
  lies: { in: 0.5, stays: true, ends: 'side', keys: [
    { t: 0.5, hips: [0, 0.15, 0], up: [-0.06, 0, 1], front: [0.95, 0.3, 0.05], bend: [34, 0, 0], head: [26, 0, 0], footL: [0.1, 0.05, -0.36], footR: [0.24, 0.12, -0.36], handL: [0.5, 0.02, 0.56], handR: [0.42, 0.12, 0.6] },
    { t: 1.5, hips: [0.02, 0.13, 0], up: [-0.03, 0.02, 1], front: [0.42, 0.9, 0.02], bend: [8, 0, -8], head: [4, 0, 34], footL: [0.02, 0.04, -0.78], footR: [0.42, 0.04, -0.66], handL: [-0.36, 0, 0.36], handR: [0.5, 0, 0.36] },
  ] },
  // on the back, hands on the belly: whoever lies under a cover, with nothing that sticks out at the sides
  abed: { in: 0.01, stays: true, ends: 'supine', covered: true, keys: [
    { t: 0.02, hips: [0, 0.13, 0], up: [0, 0.02, -1], front: [0, 1, 0], bend: [2, 0, 0], head: [6, 0, 10], footL: [0.09, 0.05, 0.86], footR: [-0.1, 0.05, 0.84], handL: [0.05, 0.22, -0.2], handR: [-0.07, 0.23, -0.14] },
    { t: 0.1, hips: [0, 0.13, 0], up: [0, 0.02, -1], front: [0, 1, 0], bend: [2, 0, 0], head: [6, 0, 10], footL: [0.09, 0.05, 0.86], footR: [-0.1, 0.05, 0.84], handL: [0.05, 0.22, -0.2], handR: [-0.07, 0.23, -0.14] },
  ] },
  // up again: hands and knees, one foot, and standing
  getsup: { in: 0.35, out: 0.4, keys: [
    { t: 0.4, hips: [0, 0.16, 0], up: [0, 0.05, 1], front: [0, -1, 0.05], bend: [-8, 0, 0], head: [-20, 0, 0], handL: [-0.28, 0, 0.42], handR: [0.28, 0, 0.42], footL: [-0.12, 0.05, -0.74], footR: [0.12, 0.05, -0.74] },
    { t: 1, hips: [0, 0.48, -0.04], up: [0, 0.2, 0.98], front: [0, -0.98, 0.2], bend: [6, 0, 0], head: [10, 0, 0], handL: [-0.24, 0, 0.4], handR: [0.24, 0, 0.42], footL: [-0.12, 0.05, -0.46], footR: [0.12, 0.05, -0.46] },
    { t: 1.5, hips: [0.02, 0.5, 0.06], up: [0.04, 0.72, 0.7], front: [0, -0.7, 0.72], bend: [14, 0, 0], handL: [-0.22, 0.02, 0.44], handR: [0.16, 0.56, 0.42], footL: [-0.12, 0.05, -0.34], footR: [0.13, 0, 0.3] },
    { t: 2.1, hips: [0.03, 0.82, 0.24], up: [0, 0.93, 0.36], front: [0, -0.36, 0.93], bend: [14, 0, 0], head: [-4, 0, 0], handL: 'free', handR: [0.17, 0.72, 0.5], footL: [-0.1, 0, 0.02], footR: [0.13, 0, 0.3] },
    { t: 2.7, hips: [0.02, 0.95, 0.27], up: AT, front: [0, 0, 1], bend: [2, 0, 0], head: [6, 0, 0], handL: 'free', handR: 'free', footL: [-0.09, 0, 0.26], footR: [0.11, 0, 0.3] },
  ] },
  // ---- whoever does it to them
  // in passing, with the left forearm; the legs go on marching
  shoves: { only: 'up', in: 0.16, out: 0.3, hits: 0.32, keys: [
    { t: 0.16, bend: [2, 0, 24], head: [0, 0, -30], handL: [-0.16, 1.2, 0.2] },
    { t: 0.32, bend: [8, -8, -14], head: [0, 0, -34], handL: 'other.shoulderR' },
    { t: 0.52, bend: [8, -12, -26], head: [0, 0, -26], handL: [-0.66, 1.26, 0.3] },
    { t: 0.8, bend: [0, 0, 0], head: [0, 0, 0], handL: [-0.4, 0.98, 0.14] },
  ] },
  // a fistful of somebody's sleeve or collar, and past themselves with it; the legs go on marching
  hauls: { only: 'up', in: 0.16, out: 0.35, hits: 0.32, keys: [
    { t: 0.14, bend: [6, -4, 16], head: [2, 0, -26], handL: [-0.3, 1.3, 0.36] },
    { t: 0.32, bend: [10, -8, 14], head: [4, 0, -34], handL: 'other.shoulderR' },
    { t: 0.62, bend: [8, -14, -24], head: [10, 0, -30], handL: 'other.shoulderR' },
    { t: 0.84, bend: [6, -12, -44], head: [12, 0, -20], handL: [-0.72, 0.86, -0.08] },
    { t: 1.15, bend: [0, 0, -6], head: [4, 0, -12], handL: [-0.42, 0.92, 0.06] },
    { t: 1.5, bend: [0, 0, 0], head: [0, 0, 0] },
  ] },
  // the back of the right hand, or what is in it, across somebody's head
  // a long whip: far back over the shoulder, and then the whole arm goes forwards and stops dead, which is what makes the noise
  whips: { in: 0.2, out: 0.3, hits: 0.62, keys: [
    { t: 0.1, hips: [0, 0.93, 0], up: AT, bend: [0, 0, 14], footL: [-0.12, 0, 0.14], footR: [0.14, 0, -0.16], handR: [0.42, 1.2, 0.1], handL: [-0.3, 1.0, 0.2] },
    { t: 0.42, hips: [0.03, 0.91, -0.08], up: [0, 1, -0.1], bend: [-8, 6, 38], head: [0, 0, -30], handR: [0.46, 1.82, -0.42], handL: [-0.32, 1.2, 0.36] },
    { t: 0.62, hips: [0, 0.9, 0.1], up: [0, 0.98, 0.16], bend: [12, 0, -22], head: [-4, 0, 14], footL: [-0.12, 0, 0.34], handR: [0.2, 1.36, 0.82], handL: [-0.38, 0.98, -0.06] },
    { t: 0.95, hips: [0, 0.9, 0.1], up: [0, 0.98, 0.12], bend: [12, 0, -30], head: [0, 0, 20], handR: [-0.12, 0.98, 0.6], handL: [-0.36, 0.94, 0] },
    { t: 1.45, hips: [0, 0.94, 0.02], up: AT, bend: [0, 0, 0], head: [0, 0, 0], footL: [-0.12, 0, 0.14], handR: [0.34, 1.0, 0.16], handL: [-0.28, 0.9, 0.1] },
  ] },
  // at a post with a stave: down on it from above, back, and across from the side
  hitspost: { loop: true, in: 0.3, out: 0.3, keys: [
    { t: 0, hips: [0, 0.92, 0], up: AT, bend: [0, 0, 20], footL: [-0.13, 0, 0.16], footR: [0.16, 0, -0.14], handR: [0.34, 1.42, 0.02], handL: [-0.2, 1.16, 0.34], shaft: [0.1, 0.9, -0.3] },
    { t: 0.38, hips: [0.02, 0.91, -0.05], up: [0, 1, -0.06], bend: [-6, 0, 30], head: [0, 0, -24], handR: [0.3, 1.86, -0.22], handL: [-0.24, 1.3, 0.32], shaft: [0, 0.7, -0.7] },
    { t: 0.58, hips: [0, 0.88, 0.1], up: [0, 0.97, 0.2], bend: [16, 0, -16], head: [-10, 0, 10], handR: [0.1, 1.24, 0.62], handL: [-0.26, 1.0, 0.16], shaft: [0, 0.25, 1] },
    { t: 0.9, hips: [0, 0.91, 0], up: AT, bend: [4, 0, 26], head: [0, 0, -20], handR: [0.56, 1.3, -0.1], handL: [-0.2, 1.1, 0.36], shaft: [0.6, 0.6, -0.4] },
    { t: 1.14, hips: [0, 0.89, 0.08], up: [0, 0.98, 0.14], bend: [10, 0, -34], head: [-4, 0, 26], handR: [-0.08, 1.2, 0.6], handL: [-0.34, 1.0, 0.0], shaft: [-0.4, 0.1, 0.9] },
    { t: 1.7, hips: [0, 0.92, 0], up: AT, bend: [0, 0, 20], head: [0, 0, 0], handR: [0.34, 1.42, 0.02], handL: [-0.2, 1.16, 0.34], shaft: [0.1, 0.9, -0.3] },
  ] },
  cuffs: { only: 'up', in: 0.2, out: 0.35, hits: 0.4, keys: [
    { t: 0.24, bend: [0, 0, -34], head: [0, 0, 16], handR: [-0.2, 1.42, 0.26] },
    { t: 0.4, bend: [6, 0, 6], handR: 'other.head' },
    { t: 0.56, bend: [6, 4, 34], head: [0, 0, 8], handR: [0.62, 1.3, 0.34] },
    { t: 0.9, bend: [0, 0, 4], head: [0, 0, 0], handR: [0.34, 0.95, 0.1] },
  ] },
  // both hands in somebody's back, with a step into it
  pushes: { in: 0.18, out: 0.35, hits: 0.4, keys: [
    { t: 0.2, hips: [0, 0.9, -0.06], up: [0, 1, -0.02], bend: [8, 0, 0], handL: [-0.2, 1.2, 0.18], handR: [0.2, 1.2, 0.18], footL: [-0.1, 0, 0.06], footR: [0.1, 0, -0.14] },
    { t: 0.4, hips: [0, 0.88, 0.1], up: [0, 0.97, 0.22], bend: [6, 0, 0], head: [-8, 0, 0], handL: 'other.back', handR: 'other.back', footL: [-0.1, 0, 0.06], footR: [0.1, 0, 0.42] },
    { t: 0.6, hips: [0, 0.84, 0.3], up: [0, 0.94, 0.34], bend: [4, 0, 0], head: [-14, 0, 0], handL: [-0.17, 1.24, 0.98], handR: [0.17, 1.24, 0.98], footR: [0.1, 0, 0.42], footL: [-0.1, 0, 0.06] },
    { t: 1.1, hips: [0, 0.94, 0.38], up: AT, bend: [0, 0, 0], head: [0, 0, 0], handL: 'free', handR: 'free', footL: [-0.1, 0, 0.34], footR: [0.1, 0, 0.42] },
  ] },
  // hands against something heavy that rolls, arms nearly straight; the legs push on
  leans: { only: 'up', loop: true, in: 0.2, out: 0.2, keys: [
    { t: 0, bend: [30, 0, 5], head: [-22, 0, 0], handL: [-0.24, 1.0, 0.62], handR: [0.24, 1.04, 0.64] },
    { t: 0.45, bend: [34, 0, -5], head: [-24, 0, 4], handL: [-0.24, 1.02, 0.64], handR: [0.24, 1.0, 0.62] },
    { t: 0.9, bend: [30, 0, 5], head: [-22, 0, 0], handL: [-0.24, 1.0, 0.62], handR: [0.24, 1.04, 0.64] },
  ] },
  // down, both hands under the edge of it, up with the legs, and over
  heaves: { in: 0.14, out: 0.35, hits: 0.46, keys: [
    { t: 0.28, hips: [0, 0.66, -0.12], up: [0, 0.86, 0.5], bend: [18, 0, 0], head: [-20, 0, 0], handL: [-0.26, 0.5, 0.52], handR: [0.26, 0.5, 0.52], footL: [-0.16, 0, 0.16], footR: [0.16, 0, -0.2] },
    { t: 0.46, hips: [0, 0.74, 0], up: [0, 0.92, 0.38], bend: [10, 0, 0], head: [-14, 0, 0], handL: [-0.26, 0.72, 0.54], handR: [0.26, 0.72, 0.54] },
    { t: 0.8, hips: [0, 0.94, 0.2], up: [0, 0.99, 0.12], bend: [0, 0, 0], head: [-8, 0, 0], handL: [-0.24, 1.36, 0.66], handR: [0.24, 1.36, 0.66], footL: [-0.16, 0, 0.16], footR: [0.16, 0, -0.2] },
    { t: 1.05, hips: [0, 0.9, 0.42], up: [0, 0.95, 0.3], bend: [8, 0, 0], head: [4, 0, 0], handL: [-0.22, 1.42, 0.98], handR: [0.22, 1.42, 0.98], footR: [0.14, 0, 0.46] },
    { t: 1.6, hips: [0, 0.95, 0.44], up: AT, bend: [4, 0, 0], head: [8, 0, 0], handL: 'free', handR: 'free', footL: [-0.12, 0, 0.44], footR: [0.12, 0, 0.46] },
  ] },
  // ---- a funeral
  // under a coffin: the back upright, eyes on the ground ahead, slow. What the shoulder and the hand of that side do is touch.js
  bearing: { only: 'up', loop: true, in: 0.4, out: 0.4, keys: [
    { t: 0, bend: [1, 0, 0], head: [9, 0, -3] },
    { t: 1.3, bend: [3, 0, 0], head: [13, 0, 0] },
    { t: 2.7, bend: [0, 0, 0], head: [7, 0, 3] },
    { t: 4, bend: [1, 0, 0], head: [9, 0, -3] },
  ] },
  // turned towards it, both hands under it, from the shoulder to whatever it is to stand on
  setsdown: { only: 'up', stays: true, in: 0.3, out: 0.6, keys: [
    { t: 0.1, bend: [-2, 0, 0], head: [-6, 0, 0], handL: [-0.2, 1.46, 0.24], handR: [0.2, 1.46, 0.24] },
    { t: 1, bend: [12, 0, 0], head: [6, 0, 0], handL: [-0.22, 1.2, 0.34], handR: [0.22, 1.2, 0.34] },
    { t: 1.9, bend: [26, 0, 0], head: [10, 0, 0], handL: [-0.22, 0.95, 0.36], handR: [0.22, 0.95, 0.36] },
  ] },
  // stands or walks with the head bowed and one hand over the other
  bowed: { only: 'up', loop: true, in: 0.8, out: 0.7, keys: [
    { t: 0, bend: [7, 0, 0], head: [22, 0, 0], handL: [0.03, 0.94, 0.17], handR: [-0.02, 0.96, 0.2] },
    { t: 2.6, bend: [9, 1, 0], head: [27, 2, 3], handL: [0.03, 0.93, 0.17], handR: [-0.02, 0.95, 0.2] },
    { t: 5.4, bend: [6, -1, 0], head: [19, -2, -4], handL: [0.03, 0.95, 0.17], handR: [-0.02, 0.97, 0.2] },
    { t: 7.2, bend: [7, 0, 0], head: [22, 0, 0], handL: [0.03, 0.94, 0.17], handR: [-0.02, 0.96, 0.2] },
  ] },
  // speaks to many people: to one side, to the other, a hand on the heart, a hand towards whoever is being spoken of
  speaks: { only: 'up', loop: true, in: 0.5, out: 0.6, keys: [
    { t: 0, bend: [2, 0, 0], head: [-6, 0, -14], handL: 'free', handR: [0.3, 1.1, 0.34] },
    { t: 0.9, bend: [4, 0, -12], head: [-6, 0, -20], handR: [0.5, 1.4, 0.5] },
    { t: 1.9, bend: [3, 0, -8], head: [-4, 0, -18], handR: [0.34, 1.16, 0.4] },
    { t: 3, bend: [2, 0, 8], head: [-6, 0, 18], handL: [-0.52, 1.36, 0.46], handR: [0.5, 1.36, 0.42] },
    { t: 4.4, bend: [4, 0, 10], head: [-4, 0, 22], handL: [-0.4, 1.14, 0.38], handR: [0.4, 1.14, 0.38] },
    { t: 5.4, bend: [6, 0, 0], head: [12, 0, 0], handL: 'free', handR: [-0.02, 1.32, 0.17] },
    { t: 7.4, bend: [7, 0, 0], head: [14, 0, 0], handR: [-0.02, 1.31, 0.17] },
    { t: 8.4, bend: [0, 0, -4], head: [-14, 0, -6], handL: [-0.3, 1.02, 0.3], handR: [0.36, 1.86, 0.34] },
    { t: 9.8, bend: [0, 0, 2], head: [-10, 0, 6], handL: [-0.3, 1.04, 0.3], handR: [0.34, 1.82, 0.36] },
    { t: 11, bend: [2, 0, 0], head: [-6, 0, -14], handL: 'free', handR: [0.3, 1.1, 0.34] },
  ] },
  // what `honours` (drill.js) is for those far off, who have no hands to hold it with: one 12-second round
  honour: { only: 'up', loop: true, clock: true, in: 0.3, out: 0.3, keys: [
    { t: 0, handR: [0.31, 1.02, 0.25], shaft: [0, 1, 0], head: [0, 0, 0], bend: [0, 0, 0] },
    { t: 0.84, handR: [0.32, 1.52, 0.3], shaft: [0, 1, 0], bend: [-3, 0, 0] },
    { t: 1.26, handR: [0.31, 1.0, 0.25], shaft: [0, 1, 0], bend: [1, 0, 0] },
    { t: 2.3, handR: [0.31, 1.02, 0.25], shaft: [0, 1, 0], bend: [0, 0, 0] },
    { t: 3, handR: [0.32, 1.52, 0.3], shaft: [0, 1, 0], bend: [-3, 0, 0] },
    { t: 3.42, handR: [0.31, 1.0, 0.25], shaft: [0, 1, 0], bend: [1, 0, 0] },
    { t: 4.44, handR: [0.31, 1.02, 0.25], shaft: [0, 1, 0], bend: [0, 0, 0] },
    { t: 5.16, handR: [0.32, 1.52, 0.3], shaft: [0, 1, 0], bend: [-3, 0, 0] },
    { t: 5.58, handR: [0.31, 1.0, 0.25], shaft: [0, 1, 0], bend: [1, 0, 0] },
    { t: 6.96, handR: [0.31, 1.02, 0.25], shaft: [0, 1, 0], head: [0, 0, 0], bend: [0, 0, 0] },
    { t: 8.2, handR: [0.27, 1.0, 0.3], shaft: [0, -0.45, 0.9], head: [24, 0, 0], bend: [9, 0, 0] },
    { t: 10.3, handR: [0.27, 1.0, 0.3], shaft: [0, -0.45, 0.9], head: [24, 0, 0], bend: [9, 0, 0] },
    { t: 11.4, handR: [0.31, 1.02, 0.25], shaft: [0, 1, 0], head: [0, 0, 0], bend: [0, 0, 0] },
    { t: 12, handR: [0.31, 1.02, 0.25], shaft: [0, 1, 0], head: [0, 0, 0], bend: [0, 0, 0] },
  ] },
  // whoever has won a fight: one fist goes up and stays there
  armraised: { only: 'up', in: 0.35, out: 0.5, stays: true, keys: [
    { t: 0, bend: [4, 0, 6], head: [4, 0, 0], handR: [0.3, 1.05, 0.2], handL: [-0.26, 0.98, 0.12] },
    { t: 0.4, bend: [2, 0, 10], head: [0, 0, 0], handR: [0.3, 1.5, 0.3], handL: [-0.27, 0.95, 0.1] },
    { t: 0.85, bend: [-6, -6, -4], head: [-12, 0, 8], handR: [0.24, 2.1, 0.04], handL: [-0.28, 0.92, 0.06] },
    { t: 2.1, bend: [-4, -4, 4], head: [-8, 0, -14], handR: [0.27, 2.06, 0.08], handL: [-0.27, 0.9, 0.1] },
    { t: 3.4, bend: [-7, -7, -6], head: [-14, 0, 12], handR: [0.23, 2.11, 0.03], handL: [-0.29, 0.92, 0.05] },
    { t: 5, bend: [-5, -5, 0], head: [-10, 0, 0], handR: [0.25, 2.08, 0.06], handL: [-0.28, 0.9, 0.08] },
  ] },
  // both hands in the air, and they have been there for some time
  handsup: { only: 'up', loop: true, in: 0.6, out: 0.8, keys: [
    { t: 0, bend: [2, 0, 0], head: [2, 0, 0], handL: [-0.34, 1.86, 0.1], handR: [0.34, 1.88, 0.1] },
    { t: 2.6, bend: [3, 1, 0], head: [6, 0, -8], handL: [-0.38, 1.74, 0.16], handR: [0.35, 1.85, 0.1] },
    { t: 3.1, bend: [2, 0, 0], head: [2, 0, 0], handL: [-0.34, 1.87, 0.1], handR: [0.36, 1.8, 0.13] },
    { t: 5.6, bend: [3, -1, 0], head: [5, 0, 10], handL: [-0.35, 1.84, 0.1], handR: [0.4, 1.72, 0.18] },
    { t: 6.1, bend: [2, 0, 0], head: [2, 0, 0], handL: [-0.34, 1.86, 0.1], handR: [0.34, 1.88, 0.1] },
  ] },
  // as if on a stick in a field: arms out, the head to one side, and quite still, as far as one can be
  scarecrow: { only: 'up', loop: true, in: 0.5, out: 0.6, keys: [
    { t: 0, bend: [3, 4, 0], head: [16, 12, 6], handL: [-0.68, 1.4, 0.04], handR: [0.69, 1.33, 0.05] },
    { t: 3.4, bend: [4, 5, 0], head: [17, 13, 6], handL: [-0.68, 1.36, 0.05], handR: [0.69, 1.31, 0.05] },
    { t: 6.8, bend: [3, 4, 0], head: [16, 12, 6], handL: [-0.68, 1.4, 0.04], handR: [0.69, 1.33, 0.05] },
  ] },
  // ---- when they have had enough
  // a fist in the air, and again, and shouting
  shakesfist: { only: 'up', loop: true, in: 0.25, out: 0.4, keys: [
    { t: 0, bend: [2, 0, 6], head: [-10, 0, 0], handR: [0.32, 1.72, 0.2], handL: [-0.3, 1.0, 0.2] },
    { t: 0.32, bend: [8, 0, -8], head: [-12, 0, 0], handR: [0.28, 1.62, 0.46] },
    { t: 0.62, bend: [2, 0, 6], head: [-10, 0, 0], handR: [0.32, 1.78, 0.18] },
    { t: 0.94, bend: [8, 0, -8], head: [-12, 0, 0], handR: [0.28, 1.62, 0.46] },
    { t: 1.5, bend: [4, 0, 0], head: [-8, 0, 10], handR: [0.36, 1.3, 0.3], handL: [-0.4, 1.3, 0.36] },
    { t: 2.3, bend: [4, 0, 0], head: [-8, 0, -8], handR: [0.4, 1.34, 0.34], handL: [-0.4, 1.36, 0.38] },
    { t: 2.8, bend: [2, 0, 6], head: [-10, 0, 0], handR: [0.32, 1.72, 0.2], handL: [-0.3, 1.0, 0.2] },
  ] },
  // something from the ground, back over the shoulder, and away with it; it leaves the hand at `hits`
  hurls: { in: 0.2, out: 0.4, hits: 1.32, keys: [
    { t: 0.35, hips: [0.04, 0.6, 0.04], up: [0, 0.72, 0.68], bend: [20, 0, 10], head: [0, 0, 0], footL: [-0.14, 0, 0.22], footR: [0.14, 0, -0.18], handL: 'free', handR: [0.22, 0.05, 0.5] },
    { t: 0.6, hips: [0.04, 0.68, 0.02], up: [0, 0.85, 0.5], bend: [14, 0, 8], head: [-14, 0, 0], handR: [0.26, 0.34, 0.44] },
    { t: 1.08, hips: [0, 0.9, -0.12], up: [0, 0.98, -0.16], bend: [-10, 0, 34], head: [0, 0, -26], footL: [-0.12, 0, 0.3], footR: [0.14, 0, -0.24], handL: [-0.26, 1.42, 0.48], handR: [0.42, 1.62, -0.42] },
    { t: 1.32, hips: [0, 0.9, 0.16], up: [0, 0.96, 0.26], bend: [14, 0, -26], head: [-10, 0, 14], footL: [-0.12, 0, 0.34], handL: 'free', handR: [0.2, 1.86, 0.62] },
    { t: 1.6, hips: [0, 0.86, 0.26], up: [0, 0.9, 0.42], bend: [22, 0, -34], head: [-20, 0, 20], footR: [0.12, 0, 0.1], handR: [-0.1, 0.9, 0.74] },
    { t: 2.2, hips: [0, 0.95, 0.24], up: AT, bend: [0, 0, 0], head: [0, 0, 0], handL: 'free', handR: 'free', footL: [-0.1, 0, 0.32], footR: [0.1, 0, 0.18] },
  ] },
  // ---- troops
  // spears from the shoulder to upright and back, everybody at once
  drill: { only: 'up', loop: true, clock: true, in: 0.3, out: 0.3, keys: [
    { t: 0, handR: [0.2, 1.1, 0.27], shaft: [0.02, 0.86, -0.5], bend: [0, 0, 0] },
    { t: 3.2, handR: [0.2, 1.1, 0.27], shaft: [0.02, 0.86, -0.5], bend: [0, 0, 0] },
    { t: 3.55, handR: [0.24, 1.34, 0.42], shaft: [0, 1, 0.02], bend: [-3, 0, 4] },
    { t: 3.9, handR: [0.27, 0.98, 0.3], shaft: [0, 1, 0], bend: [0, 0, 0] },
    { t: 6.4, handR: [0.27, 0.98, 0.3], shaft: [0, 1, 0], bend: [0, 0, 0] },
    { t: 6.75, handR: [0.24, 1.34, 0.42], shaft: [0, 1, 0.02], bend: [-3, 0, 4] },
    { t: 7.1, handR: [0.2, 1.1, 0.27], shaft: [0.02, 0.86, -0.5], bend: [0, 0, 0] },
  ] },
  // astride: they stand, as it were, on the top of the saddle
  rides: { aloft: true, loop: true, in: 0.3, out: 0.4, keys: [
    { t: 0, hips: [0, 0.11, 0], up: [0, 1, 0.02], bend: [4, 0, 0], head: [-2, 0, 0], handL: [-0.07, 0.4, 0.36], handR: [0.07, 0.42, 0.36], footL: [-0.33, -0.66, 0.1], footR: [0.33, -0.66, 0.1] },
    { t: 0.6, hips: [0, 0.135, 0.015], up: [0, 1, -0.02], bend: [8, 0, 0], head: [-4, 0, 0], handL: [-0.07, 0.4, 0.4], handR: [0.07, 0.42, 0.4] },
    { t: 1.2, hips: [0, 0.11, 0], up: [0, 1, 0.02], bend: [4, 0, 0], head: [-2, 0, 0], handL: [-0.07, 0.4, 0.36], handR: [0.07, 0.42, 0.36] },
  ] },
  // ---- a search
  // the side of the fist on a door: three times, and listening
  bangs: { loop: true, in: 0.3, out: 0.4, keys: [
    { t: 0, hips: [0, 0.94, 0.04], up: [0, 1, 0.05], bend: [4, 0, -14], head: [0, 0, 12], handL: 'free', handR: [0.16, 1.52, 0.26], footL: [-0.12, 0, 0.12], footR: [0.12, 0, -0.1] },
    { t: 0.16, handR: [0.1, 1.42, 0.55], bend: [8, 0, -22] }, { t: 0.38, handR: [0.16, 1.54, 0.28], bend: [4, 0, -12] },
    { t: 0.54, handR: [0.1, 1.42, 0.55], bend: [8, 0, -22] }, { t: 0.76, handR: [0.16, 1.56, 0.26], bend: [3, 0, -10] },
    { t: 0.92, handR: [0.1, 1.42, 0.55], bend: [9, 0, -24], head: [0, 0, 12] }, { t: 1.4, handR: [0.26, 1.12, 0.36], bend: [6, 0, 6], head: [4, 14, -24] },
    { t: 2.5, handR: [0.26, 1.08, 0.34], bend: [6, 0, 6], head: [4, 14, -24] }, { t: 3, handR: [0.16, 1.52, 0.26], bend: [4, 0, -14], head: [0, 0, 12] },
  ] },
  // through a room: down to look behind something, throwing it aside, and up again to look about
  searches: { loop: true, in: 0.35, out: 0.4, keys: [
    { t: 0, hips: [0, 0.95, 0], up: AT, bend: [4, 0, 0], head: [6, 0, 30], handL: 'free', handR: 'free', footL: [-0.12, 0, 0.02], footR: [0.12, 0, -0.04] },
    { t: 0.8, hips: [0.04, 0.72, -0.06], up: [0.05, 0.82, 0.55], bend: [26, 0, 0], head: [-6, 0, 0], handL: [-0.18, 0.5, 0.62], handR: [0.2, 0.46, 0.66], footL: [-0.14, 0, 0.18], footR: [0.12, 0, -0.04] },
    { t: 1.15, handL: [-0.12, 0.4, 0.66], handR: [0.14, 0.36, 0.7], bend: [32, 0, 8] },
    { t: 1.5, hips: [0.06, 0.8, 0], up: [0.12, 0.9, 0.34], bend: [16, 8, 34], head: [0, 0, 0], handL: [0.36, 0.86, 0.52], handR: [0.78, 0.96, 0.24] },
    { t: 2.1, hips: [0, 0.74, 0], up: [-0.06, 0.8, 0.55], bend: [28, 0, -10], head: [-10, 0, -20], handL: [-0.38, 0.42, 0.6], handR: [0.1, 0.62, 0.5] },
    { t: 2.8, hips: [-0.02, 0.62, -0.02], up: [0, 0.78, 0.6], bend: [30, 0, -6], head: [-18, 0, -8], handL: [-0.3, 0.2, 0.6], handR: [0.13, 0.55, 0.36] },
    { t: 3.7, hips: [0, 0.95, 0], up: AT, bend: [0, 0, -16], head: [0, 0, -46], handL: 'free', handR: 'free', footL: [-0.14, 0, 0.18], footR: [0.12, 0, -0.04] },
    { t: 4.6, bend: [2, 0, 14], head: [4, 0, 44] },
    { t: 5.4, hips: [0, 0.95, 0], up: AT, bend: [4, 0, 0], head: [6, 0, 30], footL: [-0.12, 0, 0.02], footR: [0.12, 0, -0.04] },
  ] },
  // ---- a crowd that something happens to
  // back out of the way, hands up, two short steps, and the eyes stay on it
  stepsback: { in: 0.15, out: 0.4, keys: [
    { t: 0.16, hips: [0, 0.92, -0.06], up: [0, 0.99, -0.1], bend: [6, 0, 0], head: [8, 0, 0], footL: [-0.11, 0, 0], footR: [0.11, 0, 0], handL: 'free', handR: 'free' },
    { t: 0.42, hips: [0, 0.89, -0.26], up: [0, 0.99, -0.08], bend: [10, 0, 10], head: [2, 0, -8], footL: [-0.12, 0, 0], footR: [0.13, 0, -0.44], handL: [-0.24, 1.18, 0.12], handR: [0.28, 1.12, 0.06] },
    { t: 0.78, hips: [0, 0.9, -0.52], up: [0, 1, 0], bend: [8, 0, -6], footL: [-0.14, 0, -0.62], footR: [0.13, 0, -0.44], handL: [-0.26, 1.2, -0.18], handR: [0.24, 1.22, -0.14] },
    { t: 1.25, hips: [0, 0.94, -0.56], up: AT, bend: [4, 0, 0], head: [2, 0, 0], footL: [-0.14, 0, -0.62], footR: [0.13, 0, -0.5], handL: 'free', handR: [0.2, 1.08, -0.24] },
    { t: 1.8, hips: [0, 0.95, -0.56], up: AT, bend: [0, 0, 0], head: [0, 0, 0], handR: 'free' },
  ] },
  // knocked on the right shoulder in passing: it goes back, they look round after whoever it was, and walk on all the while
  bumped: { only: 'up', in: 0.1, out: 0.5, keys: [
    { t: 0.12, bend: [4, -10, 34], head: [0, -8, -20], handL: 'free', handR: 'free' },
    { t: 0.4, bend: [6, 4, 22], head: [2, 0, 24] },
    { t: 0.8, bend: [0, 0, 26], head: [0, 0, 58] },
    { t: 1.5, bend: [0, 0, 20], head: [2, 4, 54] },
    { t: 2.1, bend: [0, 0, 0], head: [0, 0, 0] },
  ] },
  // stopped to stare: up on their toes to see over the others, a hand to the mouth, a word to whoever is beside them
  gawks: { loop: true, in: 0.4, out: 0.4, keys: [
    { t: 0, hips: [0, 0.95, 0], up: AT, bend: [3, 0, 0], head: [2, 0, 0], handL: 'free', handR: 'free', footL: [-0.11, 0, 0.03], footR: [0.12, 0, -0.03] },
    { t: 1.1, hips: [0.05, 0.95, 0.03], up: [0.03, 1, 0.05], bend: [8, 6, 4], head: [-8, 8, 0] },
    { t: 2, hips: [0.04, 0.95, 0], up: AT, bend: [4, 0, 0], head: [2, 0, 0], handR: [0.02, 1.5, 0.2] },
    { t: 3.4, bend: [5, -3, -6], head: [4, -4, 0], handR: [0.02, 1.5, 0.2] },
    { t: 4.2, hips: [-0.04, 0.95, 0], bend: [2, -4, -18], head: [0, -8, -34], handR: [0.16, 1.16, 0.3] },
    { t: 5.4, bend: [2, -4, -16], head: [2, -8, -30], handR: [0.22, 1.2, 0.34] },
    { t: 6.2, hips: [-0.05, 0.95, 0.02], bend: [6, -6, 0], head: [-6, -6, 0], handR: 'free' },
    { t: 7.4, hips: [0, 0.95, 0], up: AT, bend: [3, 0, 0], head: [2, 0, 0] },
  ] },
  // a boot for somebody on the ground in front of them. hits: when it gets there
  kicks: { in: 0.15, out: 0.3, hits: 0.46, keys: [
    { t: 0.08, hips: [-0.03, 0.93, 0], up: [0, 1, 0.04], bend: [6, 0, 0], head: [22, 0, 0], footL: [-0.1, 0, 0.12], footR: [0.12, 0, -0.1], handL: 'free', handR: 'free' },
    { t: 0.28, hips: [-0.07, 0.9, 0.08], up: [-0.04, 1, 0.06], bend: [10, 0, 14], head: [24, 0, -8], footL: [-0.1, 0, 0.12], footR: [0.14, 0.3, -0.42], handL: [-0.42, 1.12, 0.3], handR: [0.46, 1.0, -0.2] },
    { t: 0.46, hips: [-0.06, 0.9, 0.16], up: [-0.04, 1, -0.1], bend: [18, 0, -16], head: [22, 0, 8], footR: [0.06, 0.2, 0.74], handL: [-0.5, 1.1, -0.06], handR: [0.4, 1.06, 0.3] },
    { t: 0.78, hips: [-0.03, 0.92, 0.1], up: AT, bend: [8, 0, 0], head: [22, 0, 0], footL: [-0.1, 0, 0.12], footR: [0.14, 0, -0.06], handL: 'free', handR: 'free' },
    { t: 1.1, hips: [0, 0.95, 0.04], up: AT, bend: [4, 0, 0], head: [16, 0, 0] },
  ] },
  // a knee in the belly of somebody close, both hands on them to bring them on to it
  knees: { in: 0.12, out: 0.3, hits: 0.4, keys: [
    { t: 0.1, hips: [-0.03, 0.93, 0.02], up: [0, 1, 0.06], bend: [8, 0, 0], head: [2, 0, 0], footL: [-0.1, 0, 0.1], footR: [0.12, 0, -0.1], handL: [-0.22, 1.36, 0.42], handR: [0.22, 1.36, 0.42] },
    { t: 0.26, hips: [-0.06, 0.93, 0.02], up: [-0.03, 1, 0.08], bend: [10, 0, 8], head: [2, 0, 0], footL: [-0.1, 0, 0.1], footR: [0.14, 0.12, -0.36], handL: [-0.2, 1.34, 0.44], handR: [0.2, 1.34, 0.44] },
    { t: 0.4, hips: [-0.05, 0.97, 0.12], up: [-0.02, 1, -0.16], bend: [22, 0, -8], head: [6, 0, 0], footR: [0.08, 0.48, 0.08], handL: [-0.2, 1.24, 0.3], handR: [0.2, 1.24, 0.3] },
    { t: 0.7, hips: [-0.03, 0.93, 0.08], up: AT, bend: [6, 0, 0], head: [6, 0, 0], footL: [-0.1, 0, 0.1], footR: [0.14, 0, -0.04], handL: 'free', handR: 'free' },
    { t: 1.05, hips: [0, 0.95, 0.04], up: AT, bend: [3, 0, 0], head: [4, 0, 0] },
  ] },
  // the sole of a boot in somebody's chest, at arm's length: Two Swords
  boots: { in: 0.12, out: 0.3, hits: 0.4, keys: [
    { t: 0.1, hips: [-0.05, 0.93, 0], up: [-0.02, 1, 0.02], bend: [8, 0, 0], head: [2, 0, 0], footL: [-0.1, 0, 0.12], footR: [0.12, 0, -0.14], handL: 'free', handR: 'free' },
    { t: 0.24, hips: [-0.08, 0.93, 0.12], up: [-0.04, 1, -0.06], bend: [14, 0, -4], head: [4, 0, 0], footL: [-0.1, 0, 0.14], footR: [0.1, 0.62, 0.34], handL: [-0.4, 1.14, 0.3], handR: 'free' },
    { t: 0.4, hips: [-0.07, 0.94, 0.24], up: [-0.04, 0.98, -0.2], bend: [8, 0, 8], head: [10, 0, 0], footL: [-0.1, 0, 0.14], footR: [0.05, 0.98, 0.94], handL: [-0.52, 1.1, 0.12], handR: 'free' },
    { t: 0.5, hips: [-0.06, 0.94, 0.28], up: [-0.04, 0.98, -0.18], bend: [8, 0, 8], head: [10, 0, 0], footR: [0.05, 0.95, 0.98] },
    { t: 0.8, hips: [0, 0.91, 0.36], up: [0, 0.99, 0.08], bend: [6, 0, 0], head: [2, 0, 0], footL: [-0.1, 0, 0.14], footR: [0.13, 0, 0.6], handL: 'free' },
    { t: 1.15, hips: [0, 0.95, 0.3], up: AT, bend: [3, 0, 0], head: [2, 0, 0], footL: [-0.11, 0, 0.3] },
  ] },
  // their blade round the other's, and up and away with it: Two Swords
  wrests: { only: 'up', in: 0.06, out: 0.3, hits: 0.08, keys: [
    { t: 0.04, bend: [4, 0, 12], head: [0, 0, -6], handR: [0.12, 1.28, 0.5] },
    { t: 0.14, bend: [8, 0, 2], head: [0, 0, 0], handR: [-0.06, 1.1, 0.52] },
    { t: 0.24, bend: [2, 0, -10], head: [0, 0, 6], handR: [0.16, 1.02, 0.54] },
    { t: 0.38, bend: [-4, 0, -20], head: [0, 0, 14], handR: [0.46, 1.36, 0.36] },
    { t: 0.62, bend: [2, 0, -6], head: [0, 0, 4], handR: [0.4, 1.2, 0.34] },
  ] },
  // the heel, from above
  stamps: { in: 0.15, out: 0.3, hits: 0.5, keys: [
    { t: 0.08, hips: [-0.04, 0.93, 0], up: [0, 1, 0.03], bend: [8, 0, 0], head: [24, 0, 0], footL: [-0.1, 0, 0], footR: [0.12, 0, 0.02], handL: 'free', handR: 'free' },
    { t: 0.32, hips: [-0.08, 0.94, 0.04], up: [-0.04, 1, -0.03], bend: [10, 0, 0], head: [26, 0, 0], footL: [-0.1, 0, 0], footR: [0.1, 0.56, 0.36], handL: [-0.46, 1.2, 0.16], handR: [0.44, 1.16, 0.1] },
    { t: 0.5, hips: [-0.03, 0.85, 0.1], up: [0, 0.98, 0.14], bend: [22, 0, 0], head: [16, 0, 0], footR: [0.08, 0.17, 0.5], handL: [-0.4, 0.94, -0.12], handR: [0.42, 0.9, -0.1] },
    { t: 0.85, hips: [-0.03, 0.92, 0.04], up: AT, bend: [8, 0, 0], head: [24, 0, 0], footL: [-0.1, 0, 0], footR: [0.13, 0, 0.04], handL: 'free', handR: 'free' },
    { t: 1.15, hips: [0, 0.95, 0], up: AT, bend: [4, 0, 0], head: [16, 0, 0] },
  ] },
  // has hold of somebody's shoulders from behind and drags them back out of it
  dragsoff: { in: 0.15, out: 0.35, hits: 0.4, keys: [
    { t: 0.1, hips: [0, 0.94, 0.02], up: [0, 1, 0.05], bend: [6, 0, 0], head: [0, 0, 0], footL: [-0.12, 0, 0], footR: [0.12, 0, -0.06], handL: 'free', handR: 'free' },
    { t: 0.38, hips: [0, 0.9, 0.1], up: [0, 0.98, 0.18], bend: [10, 0, 0], footL: [-0.12, 0, 0.2], footR: [0.12, 0, -0.06], handL: 'other.shoulderL', handR: 'other.shoulderR' },
    { t: 0.62, hips: [0, 0.86, -0.2], up: [0, 0.97, -0.2], bend: [16, 0, 14], head: [-4, 0, -10], footL: [-0.12, 0, 0.2], footR: [0.14, 0, -0.44], handL: 'other.shoulderL', handR: 'other.shoulderR' },
    { t: 1.0, hips: [0.02, 0.9, -0.34], up: [0, 1, -0.02], bend: [10, 0, 6], footL: [-0.14, 0, -0.34], footR: [0.14, 0, -0.44], handL: [-0.3, 1.16, 0.12], handR: [0.3, 1.2, 0.14] },
    { t: 1.6, hips: [0, 0.95, -0.4], up: AT, bend: [2, 0, 0], head: [0, 0, 0], handL: 'free', handR: 'free' },
  ] },
  // stands in between with both arms out: that is enough now
  bars: { loop: true, in: 0.3, out: 0.4, keys: [
    { t: 0, hips: [0, 0.91, 0], up: AT, bend: [6, 0, -10], head: [-4, 0, -24], footL: [-0.22, 0, 0.1], footR: [0.22, 0, -0.08], handL: [-0.62, 1.3, 0.34], handR: [0.62, 1.22, 0.24] },
    { t: 0.9, hips: [-0.05, 0.9, 0.03], bend: [10, -4, -18], head: [-4, 0, -30], handL: [-0.56, 1.32, 0.46], handR: [0.64, 1.18, 0.12] },
    { t: 1.8, hips: [0.04, 0.91, 0], bend: [6, 2, 8], head: [-4, 0, 22], handL: [-0.64, 1.24, 0.16], handR: [0.56, 1.34, 0.42] },
    { t: 2.7, hips: [0.05, 0.9, 0.02], bend: [9, 4, 14], head: [-4, 0, 30], handL: [-0.62, 1.2, 0.14], handR: [0.54, 1.32, 0.48] },
    { t: 3.5, hips: [0, 0.91, 0], up: AT, bend: [6, 0, -10], head: [-4, 0, -24], handL: [-0.62, 1.3, 0.34], handR: [0.62, 1.22, 0.24] },
  ] },
  // a throwing spear: drawn back over the shoulder with the other arm out in front, and flung; it leaves the hand at half a second
  throws: { only: 'up', in: 0.12, out: 0.3, hits: 0.5, flings: { lets: 0.5, long: 1 }, keys: [
    { t: 0.12, bend: [-2, 4, 18], head: [0, 0, -14], handR: [0.4, 1.5, 0.02], handL: [-0.26, 1.28, 0.36], shaft: [0, 0.2, 1] },
    { t: 0.34, bend: [-12, 6, 40], head: [6, 0, -34], handR: [0.44, 1.64, -0.36], handL: [-0.2, 1.42, 0.46], shaft: [-0.04, 0.22, 1] },
    { t: 0.5, bend: [12, -4, -16], head: [-6, 0, 12], handR: [0.24, 1.74, 0.46], handL: [-0.34, 1.16, 0.2], shaft: [0, 0.08, 1] },
    { t: 0.66, bend: [22, -8, -34], head: [-10, 0, 26], handR: [-0.02, 1.12, 0.6], handL: [-0.36, 1.02, 0], shaft: [-0.1, -0.5, 1] },
    { t: 1, bend: [0, 0, 0], head: [0, 0, 0], handR: 'free', handL: 'free' },
  ] },
  // ---- hiding. Down in a corner with the arms over the head; or on the knees with the hands held out
  cowers: { loop: true, in: 0.45, out: 0.5, shakes: 0.008, keys: [
    { t: 0, hips: [0, 0.3, -0.1], up: [0.04, 0.9, 0.42], bend: [38, 6, -6], head: [24, 0, 8], footL: [-0.13, 0, 0.02], footR: [0.14, 0, 0.1], handL: [-0.06, 0.83, 0.38], handR: [0.1, 0.87, 0.34] },
    { t: 1.3, hips: [0.02, 0.29, -0.1], bend: [44, 2, 4], head: [28, 0, -10], handL: [-0.08, 0.80, 0.40], handR: [0.08, 0.83, 0.38] },
    { t: 2.1, hips: [0, 0.31, -0.08], bend: [32, 8, -8], head: [2, 0, 14], handL: [-0.1, 0.79, 0.46], handR: [0.13, 0.83, 0.42] },
    { t: 3.4, hips: [0, 0.3, -0.1], bend: [38, 6, -6], head: [24, 0, 8], handL: [-0.06, 0.83, 0.38], handR: [0.1, 0.87, 0.34] },
  ] },
  pleads: { loop: true, in: 0.5, out: 0.5, shakes: 0.005, keys: [
    { t: 0, hips: [0, 0.5, 0], up: [0, 0.98, 0.12], bend: [10, 0, 0], head: [-14, 0, 0], footL: [-0.12, 0.05, -0.42], footR: [0.12, 0.05, -0.4], handL: [-0.22, 1.02, 0.44], handR: [0.2, 1.06, 0.46] },
    { t: 0.9, hips: [0, 0.48, -0.03], bend: [18, 0, 8], head: [-20, 0, -6], handL: [-0.12, 1.0, 0.5], handR: [0.1, 1.0, 0.5] },
    { t: 1.8, hips: [0.02, 0.5, 0], bend: [6, 0, -6], head: [-8, 0, 12], handL: [-0.26, 1.14, 0.42], handR: [0.24, 1.2, 0.4] },
    { t: 2.9, hips: [0, 0.5, 0], bend: [10, 0, 0], head: [-14, 0, 0], handL: [-0.22, 1.02, 0.44], handR: [0.2, 1.06, 0.46] },
  ] },
  // the back against a door, the heels dug in
  holdsshut: { loop: true, in: 0.4, out: 0.3, keys: [
    { t: 0, hips: [0, 0.74, 0.3], up: [0, 0.9, -0.43], bend: [4, 0, 0], head: [14, 0, 24], footL: [-0.14, 0, 0.72], footR: [0.15, 0, 0.56], handL: [-0.42, 0.98, 0.04], handR: [0.42, 1.06, 0.04] },
    { t: 0.8, hips: [0.01, 0.7, 0.31], bend: [8, 0, 4], head: [18, 0, -10], handL: [-0.42, 0.96, 0.04], handR: [0.42, 1.0, 0.04] },
    { t: 1.7, hips: [0, 0.74, 0.3], bend: [4, 0, 0], head: [14, 0, 24], handL: [-0.42, 0.98, 0.04], handR: [0.42, 1.06, 0.04] },
  ] },
  // up on something, low, one hand on it
  perches: { loop: true, aloft: true, in: 0.35, out: 0.3, keys: [
    { t: 0, hips: [0, 0.4, -0.04], up: [0, 0.86, 0.5], bend: [16, 0, 0], head: [-18, 0, 26], footL: [-0.14, 0.02, 0.1], footR: [0.15, 0.02, -0.06], handL: [-0.26, 0.04, 0.42], handR: [0.16, 0.5, 0.36] },
    { t: 1.6, hips: [0, 0.38, -0.04], bend: [20, 0, 4], head: [-14, 0, -30], handL: [-0.26, 0.04, 0.42], handR: [0.18, 0.46, 0.38] },
    { t: 3.1, hips: [0, 0.4, -0.04], bend: [16, 0, 0], head: [-18, 0, 26], handL: [-0.26, 0.04, 0.42], handR: [0.16, 0.5, 0.36] },
  ] },
  // one of a wall of people: takes whoever comes flying on both hands, gives a little, and throws them back where they came from
  shovesin: { in: 0.1, out: 0.4, hits: 0.3, keys: [
    { t: 0.12, hips: [0, 0.87, -0.04], up: [0, 1, -0.02], bend: [10, 0, 0], head: [-6, 0, 0], handL: [-0.2, 1.24, 0.4], handR: [0.2, 1.2, 0.4], footL: [-0.13, 0, 0.12], footR: [0.13, 0, -0.24] },
    { t: 0.24, hips: [0, 0.84, -0.09], up: [0, 1, -0.05], bend: [12, 0, 0], head: [-8, 0, 0], handL: [-0.18, 1.24, 0.27], handR: [0.18, 1.2, 0.27] },
    { t: 0.46, hips: [0, 0.88, 0.14], up: [0, 0.95, 0.31], bend: [8, 0, 0], head: [-16, 0, 0], handL: [-0.16, 1.28, 0.8], handR: [0.17, 1.24, 0.8], footL: [-0.13, 0, 0.12], footR: [0.13, 0, -0.24] },
    { t: 0.75, hips: [0, 0.88, 0.1], up: [0, 0.96, 0.26], bend: [8, 0, 0], head: [-12, 0, 0], handL: [-0.22, 1.24, 0.62], handR: [0.24, 1.3, 0.6] },
    { t: 1.3, hips: [0, 0.93, 0], up: [0, 1, 0.04], bend: [4, 0, 0], head: [-4, 0, 0], handL: [-0.24, 1.1, 0.36], handR: [0.26, 1.12, 0.36], footL: [-0.13, 0, 0.1], footR: [0.13, 0, -0.1] },
  ] },
}; // prettier-ignore

// Up on to something h metres high, and down from it: written for that height the first time somebody needs it. Whoever moves them takes them forwards (moved, the share of
// it) and leaves them on the ground until it is over; the way up is in the keys. From high up the careful let themselves down by the hands first (hangs): they begin and end with the face to the wall.
//   const c = climb(1.7), d = drop(2.6, true)   → { name, long, falls: when they let go, lands: when they are down }
const heights = new Map(),
  once = (name, f) => (heights.has(name) || heights.set(name, { name, ...f() }), heights.get(name)),
  tenth = h => Math.round(h * 10) / 10;
export const climb = h =>
  once(`climbs${tenth(h)}`, () => {
    h = tenth(h);
    const high = h > 1.3, // over the head or the chest: the arms do it, and the feet walk up the wall
      at = Math.min(h, 2.15),
      keys = [
        {
          t: 0.05,
          hips: [0, 0.9, -0.04],
          up: [0, 1, 0.05],
          bend: [4, 0, 0],
          head: [-24, 0, 0],
          footL: [-0.1, 0, 0],
          footR: [0.12, 0, -0.12],
          handL: 'free',
          handR: 'free',
        },
        {
          t: 0.32,
          hips: [0, 0.94, 0.02],
          up: [0, 1, 0.06],
          bend: [-4, 0, 0],
          head: [-28, 0, 0],
          footL: [-0.1, 0, 0.02],
          footR: [0.12, 0, -0.1],
          handL: [-0.22, at, 0.34],
          handR: [0.2, at, 0.34],
        },
        ...(high
          ? [
              {
                t: 0.75,
                hips: [0.02, Math.max(0.95, h - 0.62), 0.02],
                up: [0, 0.98, 0.16],
                bend: [10, 0, 6],
                head: [-22, 0, 0],
                footL: [-0.11, Math.max(0.1, h - 1.35), 0.2],
                footR: [0.14, Math.max(0.3, h - 1.05), 0.24],
                handL: [-0.22, h, 0.34],
                handR: [0.2, h, 0.34],
              },
            ]
          : []),
        {
          t: high ? 1.2 : 0.7,
          hips: [0.03, h + 0.12, 0.06],
          up: [0, 0.62, 0.78],
          bend: [8, 0, 10],
          head: [-26, 0, 0],
          footL: [-0.12, Math.max(0.05, h - 0.72), -0.1],
          footR: [0.26, h, 0.2],
          handL: [-0.22, h, 0.3],
          handR: [0.12, h, 0.4],
        },
        {
          t: high ? 1.65 : 1.1,
          hips: [0, h + 0.4, 0],
          up: [0, 0.86, 0.5],
          bend: [16, 0, 0],
          head: [-18, 0, 0],
          footL: [-0.14, h + 0.02, 0.1],
          footR: [0.15, h + 0.02, -0.06],
          handL: [-0.26, h + 0.04, 0.42],
          handR: [0.16, h + 0.5, 0.36],
        },
      ];
    ACTS[`climbs${h}`] = { aloft: true, in: 0.15, out: 0, stays: true, keys };
    return { long: high ? 1.65 : 1.1, from: high ? 0.75 : 0.32 };
  });
export const drop = (h, hangs = false) =>
  once(`drops${tenth(h)}${hangs && h > 2.1 ? 'hanging' : ''}`, () => {
    hangs &&= h > 2.1;
    const name = `drops${tenth(h)}${hangs ? 'hanging' : ''}`;
    h = Math.max(0.6, tenth(h));
    const top = hangs ? h - 1.1 : h + 0.62, // of the hips when nothing holds them any more
      lets = hangs ? 1.9 : 0.75,
      down = lets + Math.sqrt((2 * Math.max(0.1, top - 0.8)) / 9.8),
      keys = [
        {
          t: 0.05,
          hips: [0, h + 0.4, 0],
          up: [0, 0.86, 0.5],
          bend: [16, 0, 0],
          head: [6, 0, 0],
          footL: [-0.14, h + 0.02, 0.1],
          footR: [0.15, h + 0.02, -0.02],
          handL: [-0.3, h + 0.5, 0.2],
          handR: [0.3, h + 0.5, 0.2],
        },
        ...(hangs
          ? [
              // out backwards on the belly, and down to the length of their arms, with the face to the wall
              {
                t: 0.6,
                hips: [0, h + 0.16, -0.22],
                up: [0, 0.35, 0.94],
                front: [0, -0.94, 0.35],
                bend: [6, 0, 0],
                head: [0, 0, 40],
                footL: [-0.12, h - 0.55, -0.42],
                footR: [0.12, h - 0.4, -0.4],
                handL: [-0.2, h, 0.1],
                handR: [0.2, h, 0.1],
              },
              {
                t: 1.3,
                hips: [0, h - 1.05, -0.26],
                up: [0, 1, 0.06],
                front: [0, 0, 1],
                bend: [0, 0, 0],
                head: [10, 0, 50],
                footL: [-0.1, h - 1.75, -0.16],
                footR: [0.1, h - 1.6, -0.14],
                handL: [-0.2, h, -0.04],
                handR: [0.2, h, -0.04],
              },
              {
                t: 1.9,
                hips: [0, top, -0.28],
                up: [0, 1, 0.06],
                front: [0, 0, 1],
                head: [30, 0, 20],
                footL: [-0.1, h - 1.95, -0.2],
                footR: [0.12, h - 1.92, -0.24],
                handL: [-0.2, h, -0.04],
                handR: [0.2, h, -0.04],
              },
              {
                t: down,
                drop: 1,
                hips: [0, 0.8, -0.36],
                up: [0, 1, 0.1],
                front: [0, 0, 1],
                bend: [6, 0, 0],
                head: [20, 0, 0],
                footL: [-0.13, 0, -0.36],
                footR: [0.15, 0, -0.42],
                handL: [-0.42, 1.5, -0.1],
                handR: [0.42, 1.5, -0.1],
              },
              {
                t: down + 0.22,
                hips: [0, 0.44, -0.5],
                up: [0, 0.86, 0.5],
                front: [0, -0.5, 0.86],
                bend: [22, 0, 6],
                head: [0, 0, 0],
                handL: [-0.3, 0.3, 0],
                handR: [0.24, 0, -0.1],
              },
              {
                t: down + 0.9,
                hips: [0, 0.93, -0.4],
                up: [0, 1, 0.05],
                front: [0, 0, 1],
                bend: [4, 0, 0],
                handL: 'free',
                handR: 'free',
                footL: [-0.11, 0, -0.36],
                footR: [0.12, 0, -0.42],
              },
            ]
          : [
              {
                t: 0.5,
                hips: [0, h + 0.3, 0.08],
                up: [0, 0.8, 0.6],
                bend: [10, 0, 0],
                head: [16, 0, 0],
                footL: [-0.14, h + 0.02, 0.1],
                footR: [0.15, h + 0.02, 0.06],
                handL: [-0.4, h + 0.4, -0.1],
                handR: [0.42, h + 0.4, -0.1],
              },
              {
                t: 0.75,
                hips: [0, top, 0.14],
                up: [0, 0.93, 0.36],
                bend: [2, 0, 0],
                head: [20, 0, 0],
                footL: [-0.14, h - 0.12, 0.12],
                footR: [0.15, h - 0.02, 0.1],
                handL: [-0.56, h + 1.2, 0.1],
                handR: [0.6, h + 1.1, 0.16],
              },
              {
                t: (lets + down) / 2,
                hips: [0, (3 * top + 0.8) / 4, 0.14],
                drop: 1,
                footL: [-0.14, (3 * top + 0.8) / 4 - 0.72, 0.3],
                footR: [0.16, (3 * top + 0.8) / 4 - 0.8, 0.12],
                handL: [-0.66, (3 * top + 0.8) / 4 + 0.75, 0.1],
                handR: [0.68, (3 * top + 0.8) / 4 + 0.62, 0.2],
              },
              {
                t: down,
                hips: [0, 0.8, 0.14],
                up: [0, 0.96, 0.28],
                bend: [10, 0, 0],
                head: [6, 0, 0],
                footL: [-0.15, 0, 0.28],
                footR: [0.17, 0, 0.2],
                handL: [-0.6, 1.3, 0.3],
                handR: [0.6, 1.2, 0.36],
              },
              {
                t: down + 0.2,
                hips: [0, 0.4, 0.06],
                up: [0, 0.7, 0.72],
                bend: [24, 0, 0],
                head: [-16, 0, 0],
                handL: [-0.3, 0, 0.62],
                handR: [0.32, 0.02, 0.56],
              },
              {
                t: down + 0.42,
                hips: [0, 0.44, 0.12],
                up: [0, 0.72, 0.7],
                bend: [20, 0, 0],
                head: [-24, 0, 0],
                footL: [-0.15, 0, 0.28],
                footR: [0.17, 0, 0.2],
              },
              {
                t: down + 0.95,
                hips: [0, 0.92, 0.26],
                up: [0, 0.98, 0.2],
                bend: [6, 0, 0],
                head: [-8, 0, 0],
                handL: 'free',
                handR: 'free',
                footL: [-0.1, 0, 0.28],
                footR: [0.11, 0, 0.2],
              },
            ]),
      ];
    ACTS[name] = { aloft: true, in: 0.12, out: 0.35, keys };
    return { long: keys.at(-1).t, falls: lets, lands: down, hangs };
  });

// Two at once. first: what the one does; way: which way that pushes the other, as the first one sees it, [to the right, forwards]; hard: the other falls; pulls: over that way, however they were facing; what
// that looks like follows from which way they were facing (pushed() in acting.js). near: where the
// other is best when the hand reaches them, seen the same way; whoever does it on the move begins that much sooner (Scene.hits seconds). side: on which side the first one does it, 1 right and -1 left; if the other
// is on their other side it is done the other way round.
export const SCENES = {
  shove: { first: 'shoves', near: [-0.55, 0.3], way: [-1, 0.35], side: -1 },
  shovedown: { first: 'shoves', near: [-0.55, 0.3], way: [-1, 0.35], side: -1, hard: true },
  haul: { first: 'hauls', near: [-0.5, 0.34], way: [-1, 0], side: -1, hard: true, pulls: true },
  cuff: { first: 'cuffs', near: [0.24, 0.5], way: [1, 0.2], hard: true },
  push: { first: 'pushes', near: [0, 0.62], way: [0, 1], hard: true },
  // somebody is dragged off whoever they are beating, from behind; they reel back past whoever does it, on the right
  pulloff: { first: 'dragsoff', near: [0.05, 0.5], way: [0.8, -0.8], side: 1 },
};
