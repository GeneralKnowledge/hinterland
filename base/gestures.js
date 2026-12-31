// The small things people do with their bodies all day long, and nobody would miss by name: yawn, point the way, shake hands on a bargain, warm themselves at a
// fire. Entries for ACTS (acts.js, where the form is explained). `act: 'yawns'` on somebody in a crowd's list is enough.
// Those for two are begun by both at the same moment, face to face, so far apart as `with` says.
const AT = [0, 1, 0],
  free = { handL: 'free', handR: 'free' },
  still = { hips: [0, 0.95, 0], up: AT, bend: [0, 0, 0], head: [0, 0, 0] };
export const GESTURES = {
  yawns: { only: 'up', in: 0.4, out: 0.6, keys: [
    { t: 0.5, bend: [-4, 0, 0], head: [-10, 0, 0], handL: [-0.44, 1.3, 0.16], handR: [0.1, 1.5, 0.22] },
    { t: 1.3, bend: [-12, 0, 4], head: [-22, 0, 0], handL: [-0.62, 1.78, -0.02], handR: [0.03, 1.58, 0.2] },
    { t: 2.3, bend: [-14, 0, -4], head: [-24, 0, 4], handL: [-0.5, 1.98, 0.02], handR: [0.03, 1.57, 0.2] },
    { t: 3.2, bend: [4, 0, 0], head: [8, 0, 0], ...free } ] },
  stretches: { only: 'up', in: 0.4, out: 0.6, keys: [
    { t: 0.6, bend: [6, 0, 0], head: [6, 0, 0], handL: [-0.2, 0.96, -0.2], handR: [0.2, 0.96, -0.2] },
    { t: 1.6, bend: [-20, 0, 6], head: [-18, 0, 0], handL: [-0.17, 0.99, -0.2], handR: [0.17, 0.99, -0.2] },
    { t: 2.6, bend: [-18, 0, -8], head: [-14, 0, -6] },
    { t: 3.4, bend: [2, 0, 0], head: [2, 0, 0], ...free } ] },
  points: { only: 'up', in: 0.3, out: 0.5, keys: [
    { t: 0.4, bend: [0, 0, -8], head: [0, 0, 6], handR: [0.3, 1.2, 0.4] },
    { t: 0.8, bend: [4, 0, -16], head: [-2, 0, 12], handR: [0.34, 1.46, 0.72] },
    { t: 1.5, bend: [4, 0, -18], head: [-2, 0, -20], handR: [0.3, 1.44, 0.72] },
    { t: 2.3, bend: [4, 0, -16], head: [-2, 0, 14], handR: [0.38, 1.48, 0.7] },
    { t: 3, bend: [0, 0, 0], head: [0, 0, 0], handR: 'free' } ] },
  shadeseyes: { only: 'up', loop: true, in: 0.4, out: 0.5, keys: [
    { t: 0, bend: [-2, 0, -14], head: [-6, 0, -16], handL: 'free', handR: [0.08, 1.72, 0.2] },
    { t: 2.2, bend: [2, 0, 12], head: [-6, 0, 18], handR: [0.09, 1.73, 0.21] },
    { t: 3.4, bend: [6, 0, 14], head: [-8, 0, 20], handR: [0.09, 1.72, 0.21] },
    { t: 5.4, bend: [-2, 0, -14], head: [-6, 0, -16], handR: [0.08, 1.72, 0.2] } ] },
  wipesbrow: { only: 'up', in: 0.3, out: 0.5, keys: [
    { t: 0.5, bend: [2, 0, 0], head: [6, 0, 8], handR: [-0.06, 1.68, 0.2] },
    { t: 1.1, bend: [0, 0, 4], head: [2, 0, -10], handR: [0.18, 1.7, 0.16] },
    { t: 1.5, head: [0, 0, 0], handR: [0.46, 1.2, 0.3] },
    { t: 1.8, bend: [0, 0, 0], handR: 'free' } ] },
  scratches: { only: 'up', in: 0.4, out: 0.6, keys: [
    { t: 0.2, handR: [0.34, 1.2, 0.3] }, { t: 0.7, head: [8, 8, 0], handR: [0.22, 1.66, 0.12] }, { t: 0.95, handR: [0.21, 1.7, 0.09] }, { t: 1.2, handR: [0.22, 1.66, 0.12] },
    { t: 1.45, handR: [0.21, 1.7, 0.09] }, { t: 1.7, handR: [0.22, 1.66, 0.12], head: [8, 10, 4] }, { t: 2.2, head: [0, 0, 0], handR: [0.36, 1.15, 0.28] }, { t: 2.6, handR: 'free' } ] },
  crosses: { only: 'up', in: 0.3, out: 0.5, keys: [
    { t: 0.4, bend: [2, 0, 0], head: [14, 0, 0], handR: [0.0, 1.66, 0.17] }, { t: 0.8, handR: [0.0, 1.2, 0.17] },
    { t: 1.2, handR: [-0.16, 1.4, 0.17] }, { t: 1.6, handR: [0.17, 1.4, 0.17] },
    { t: 2.2, bend: [5, 0, 0], head: [20, 0, 0], handL: [-0.02, 1.2, 0.2], handR: [0.02, 1.2, 0.2] }, { t: 3, bend: [0, 0, 0], head: [0, 0, 0], ...free } ] },
  // by a fire, a brazier or a stove, a step from it
  warmshands: { only: 'up', loop: true, in: 0.5, out: 0.5, keys: [
    { t: 0, bend: [8, 0, 0], head: [8, 0, 0], handL: [-0.15, 1.0, 0.5], handR: [0.15, 1.0, 0.5] },
    { t: 1.6, bend: [10, 0, 0], handL: [-0.17, 1.03, 0.53], handR: [0.17, 1.02, 0.52] },
    { t: 2.3, bend: [4, 0, 0], head: [4, 0, 0], handL: [-0.02, 1.13, 0.34], handR: [0.03, 1.13, 0.34] },
    { t: 2.5, handL: [-0.02, 1.17, 0.34], handR: [0.03, 1.09, 0.34] }, { t: 2.7, handL: [-0.02, 1.09, 0.34], handR: [0.03, 1.17, 0.34] },
    { t: 2.9, handL: [-0.02, 1.17, 0.34], handR: [0.03, 1.09, 0.34] }, { t: 3.1, handL: [-0.02, 1.1, 0.34], handR: [0.03, 1.15, 0.34] },
    { t: 4, bend: [8, 0, 0], head: [8, 0, 0], handL: [-0.15, 1.0, 0.5], handR: [0.15, 1.0, 0.5] } ] },
  // a mouth to somebody's ear, a hand beside it
  whispers: { only: 'up', loop: true, in: 0.4, out: 0.5, keys: [
    { t: 0, bend: [14, 8, 10], head: [4, 6, 14], handL: 'free', handR: [0.15, 1.52, 0.3] },
    { t: 1.1, bend: [16, 9, 12], head: [2, 8, 16], handR: [0.15, 1.51, 0.32] },
    { t: 2.4, bend: [13, 7, 9], head: [6, 6, 10], handR: [0.16, 1.5, 0.3] },
    { t: 3, bend: [14, 8, 10], head: [4, 6, 14], handR: [0.15, 1.52, 0.3] } ] },
  // both hands on the stomach, and down
  issick: { in: 0.3, out: 0.6, keys: [
    { t: 0.4, hips: [0, 0.9, -0.08], up: [0, 0.9, 0.4], bend: [22, 0, 0], head: [10, 0, 0], footL: [-0.14, 0, 0.06], footR: [0.13, 0, -0.1], handL: [-0.06, 1.0, 0.24], handR: [0.1, 0.96, 0.24] },
    { t: 0.9, hips: [0, 0.84, -0.14], up: [0, 0.72, 0.69], bend: [30, 0, 0], head: [16, 0, 0], handL: [-0.12, 0.6, 0.3], handR: [0.16, 0.6, 0.26] },
    { t: 1.15, bend: [38, 0, 0], head: [-12, 0, 0] }, { t: 1.5, bend: [28, 0, 0], head: [14, 0, 0] }, { t: 1.8, bend: [38, 0, 0], head: [-10, 0, 0] },
    { t: 2.6, bend: [26, 0, 0], head: [16, 0, 0], handL: [-0.12, 0.6, 0.3], handR: [0.16, 0.6, 0.26] },
    { t: 3.4, hips: [0, 0.93, -0.03], up: [0, 0.98, 0.18], bend: [12, 0, 0], head: [10, 0, 0], handL: [-0.1, 0.98, 0.2], handR: [0.04, 1.56, 0.17] },
    { t: 4.2, ...still, ...free, footL: [-0.1, 0, 0.02], footR: [0.1, 0, -0.02] } ] },
  // both hands on somebody's own two shutters, and wide
  opensshutters: { only: 'up', in: 0.3, out: 0.5, keys: [
    { t: 0.4, bend: [4, 0, 0], handL: [-0.06, 1.4, 0.46], handR: [0.06, 1.4, 0.46] },
    { t: 0.8, bend: [8, 0, 0], handL: [-0.08, 1.4, 0.58], handR: [0.08, 1.4, 0.58] },
    { t: 1.5, bend: [10, 0, 0], handL: [-0.62, 1.38, 0.5], handR: [0.62, 1.38, 0.5] },
    { t: 2.2, bend: [0, 0, 0], head: [-6, 0, 0], ...free } ] },
  dresses: { only: 'up', in: 0.3, out: 0.5, keys: [
    { t: 0.4, bend: [10, 0, 0], head: [16, 0, 0], handL: [-0.18, 1.0, 0.34], handR: [0.18, 1.0, 0.34] },
    { t: 1.1, bend: [-4, 0, 0], head: [6, 0, 0], handL: [-0.26, 1.96, 0.1], handR: [0.26, 1.96, 0.1] },
    { t: 1.8, head: [10, 0, 0], handL: [-0.22, 1.36, 0.2], handR: [0.22, 1.36, 0.2] },
    { t: 2.5, bend: [8, 0, 0], head: [16, 0, 0], handL: [-0.24, 0.9, 0.17], handR: [0.24, 0.9, 0.17] },
    { t: 3.3, handL: [-0.04, 1.02, 0.18], handR: [0.04, 1.02, 0.18] }, { t: 4.2, handL: [-0.06, 1.04, 0.18], handR: [0.07, 1.01, 0.19] },
    { t: 4.8, bend: [0, 0, 0], head: [0, 0, 0], ...free } ] },
  // down on the heels
  throwsdice: { in: 0.4, out: 0.6, keys: [
    { t: 0.5, hips: [0, 0.4, -0.12], up: [0, 0.85, 0.52], bend: [14, 0, 0], head: [2, 0, 0], footL: [-0.16, 0.02, 0.1], footR: [0.16, 0.05, -0.16], handL: [-0.24, 0.5, 0.22], handR: [0.18, 0.62, 0.34] },
    { t: 0.68, handR: [0.24, 0.68, 0.32] }, { t: 0.86, handR: [0.16, 0.62, 0.35] }, { t: 1.04, handR: [0.24, 0.68, 0.32] }, { t: 1.22, handR: [0.16, 0.64, 0.33] },
    { t: 1.5, bend: [22, 0, -10], handR: [0.1, 0.12, 0.66] }, { t: 2.6, bend: [24, 0, -6], head: [8, 0, 0], handR: [0.18, 0.36, 0.42] },
    { t: 3.4, hips: [0, 0.42, -0.12], bend: [2, 0, 0], head: [-14, 0, 14], handL: [-0.4, 0.9, 0.26], handR: [0.42, 0.92, 0.26] },
    { t: 4.4, ...still, ...free, footL: [-0.1, 0, 0.02], footR: [0.1, 0, -0.02] } ] },
  // down on the hands before a small flame
  blowsfire: { in: 0.5, out: 0.7, loop: true, keys: [
    { t: 0, hips: [0, 0.46, -0.24], up: [0, 0.38, 0.92], front: [0, -0.92, 0.38], bend: [6, 0, 0], head: [-16, 0, 0], footL: [-0.12, 0.05, -0.66], footR: [0.12, 0.05, -0.64], handL: [-0.24, 0, 0.28], handR: [0.24, 0, 0.3] },
    { t: 0.9, hips: [0, 0.48, -0.26], bend: [-4, 0, 0], head: [-10, 0, 0] },
    { t: 1.3, hips: [0, 0.44, -0.2], bend: [14, 0, 0], head: [-18, 0, 0] }, { t: 2.2, hips: [0, 0.44, -0.2], bend: [14, 0, 0], head: [-20, 0, 0] },
    { t: 3, hips: [0, 0.46, -0.24], bend: [6, 0, 0], head: [-16, 0, 0] } ] },
  // a floor, on hands and knees
  scrubs: { loop: true, in: 0.6, out: 0.7, keys: [
    { t: 0, hips: [0, 0.47, -0.2], up: [0, 0.2, 0.98], front: [0, -0.98, 0.2], bend: [6, 0, 6], head: [-6, 0, 0], footL: [-0.12, 0.05, -0.6], footR: [0.12, 0.05, -0.58], handL: [-0.24, 0, 0.3], handR: [0.14, 0.03, 0.2] },
    { t: 0.45, bend: [2, 0, -8], handR: [0.1, 0.03, 0.62] }, { t: 0.9, bend: [6, 0, 6], handR: [0.24, 0.03, 0.24] }, { t: 1.35, bend: [2, 0, -8], handR: [0.22, 0.03, 0.6] },
    { t: 1.8, bend: [6, 0, 6], handR: [0.14, 0.03, 0.2] } ] },
  makesbed: { loop: true, in: 0.5, out: 0.6, keys: [
    { t: 0, hips: [0, 0.9, -0.1], up: [0, 0.86, 0.5], bend: [18, 0, 0], head: [-4, 0, 0], footL: [-0.14, 0, 0.1], footR: [0.14, 0, -0.08], handL: [-0.26, 0.66, 0.5], handR: [0.26, 0.66, 0.5] },
    { t: 0.7, up: [0, 0.96, 0.26], bend: [4, 0, 0], handL: [-0.34, 1.16, 0.56], handR: [0.34, 1.16, 0.56] },
    { t: 1.3, up: [0, 0.82, 0.57], bend: [22, 0, 0], handL: [-0.4, 0.6, 0.74], handR: [0.4, 0.6, 0.74] },
    { t: 2.1, bend: [24, 0, 12], handL: [-0.1, 0.58, 0.78], handR: [0.5, 0.58, 0.5] }, { t: 2.9, bend: [24, 0, -12], handL: [-0.5, 0.58, 0.5], handR: [0.1, 0.58, 0.78] },
    { t: 3.6, up: [0, 0.86, 0.5], bend: [18, 0, 0], handL: [-0.26, 0.66, 0.5], handR: [0.26, 0.66, 0.5] } ] },
  // grapes in a vat, or cloth in a trough: the feet do it, the hands have the rim
  treads: { loop: true, in: 0.4, out: 0.5, keys: [
    { t: 0, hips: [0.03, 0.93, 0], up: [0.02, 1, 0.06], bend: [8, 0, 0], head: [12, 0, 0], footL: [-0.12, 0.24, 0.12], footR: [0.12, 0, 0], handL: [-0.42, 0.98, 0.24], handR: [0.42, 0.98, 0.24] },
    { t: 0.42, hips: [-0.03, 0.9, 0], footL: [-0.12, 0, 0.02], footR: [0.12, 0.02, 0.02] }, { t: 0.62, hips: [-0.03, 0.93, 0], up: [-0.02, 1, 0.06], footR: [0.12, 0.24, 0.12] },
    { t: 1.04, hips: [0.03, 0.9, 0], footR: [0.12, 0, 0], footL: [-0.12, 0.02, 0.02] }, { t: 1.24, hips: [0.03, 0.93, 0], up: [0.02, 1, 0.06], footL: [-0.12, 0.24, 0.12] } ] },
  // up a ladder that leans before them: the place they are at goes up by whoever moves them
  climbs: { loop: true, aloft: true, in: 0.25, out: 0.3, keys: [
    { t: 0, hips: [0, 0.86, 0.08], up: [0, 0.99, 0.12], bend: [4, 0, 6], head: [-16, 0, 0], handL: [-0.2, 1.72, 0.48], handR: [0.2, 1.4, 0.42], footL: [-0.13, 0, 0.26], footR: [0.13, 0.3, 0.32] },
    { t: 0.55, hips: [0.03, 0.9, 0.08], bend: [4, 0, -6], handL: [-0.2, 1.4, 0.42], handR: [0.2, 1.72, 0.48], footL: [-0.13, 0.3, 0.32], footR: [0.13, 0, 0.26] },
    { t: 1.1, hips: [0, 0.86, 0.08], bend: [4, 0, 6], handL: [-0.2, 1.72, 0.48], handR: [0.2, 1.4, 0.42], footL: [-0.13, 0, 0.26], footR: [0.13, 0.3, 0.32] } ] },
  // a child on the left arm; carries on walking
  carrieschild: { only: 'up', loop: true, in: 0.4, out: 0.5, keys: [
    { t: 0, bend: [-4, 6, 0], head: [4, -6, 14], handL: [-0.02, 1.02, 0.24], handR: [-0.12, 1.24, 0.28] },
    { t: 1.7, bend: [-5, 4, 4], head: [6, -8, 18], handL: [-0.02, 1.04, 0.24], handR: [-0.12, 1.27, 0.27] },
    { t: 3.4, bend: [-4, 6, 0], head: [4, -6, 14], handL: [-0.02, 1.02, 0.24], handR: [-0.12, 1.24, 0.28] } ] },
  rocks: { only: 'up', loop: true, in: 0.4, out: 0.5, keys: [
    { t: 0, bend: [0, 5, 12], head: [18, 0, 0], handL: [0.1, 1.08, 0.26], handR: [-0.16, 1.02, 0.28] },
    { t: 1.1, bend: [0, -5, -12], head: [20, 0, 0], handL: [0.14, 1.1, 0.26], handR: [-0.12, 1.04, 0.28] },
    { t: 2.2, bend: [0, 5, 12], head: [18, 0, 0], handL: [0.1, 1.08, 0.26], handR: [-0.16, 1.02, 0.28] } ] },
  // ---- for two
  shakeshands: { only: 'up', in: 0.3, out: 0.5, with: 0.95, clock: true, keys: [
    { t: 0.5, bend: [4, 0, -10], head: [0, 0, 4], handR: [0.0, 1.1, 0.475] },
    { t: 0.8, bend: [6, 0, -12], handR: [0.0, 1.16, 0.475] }, { t: 1.05, handR: [0.0, 1.05, 0.475] }, { t: 1.3, handR: [0.0, 1.15, 0.475] }, { t: 1.55, handR: [0.0, 1.06, 0.475] },
    { t: 1.8, bend: [5, 0, -10], handR: [0.0, 1.1, 0.475] }, { t: 2.4, bend: [0, 0, 0], head: [0, 0, 0], handR: 'free' } ] },
  hugs: { only: 'up', in: 0.35, out: 0.5, with: 0.36, clock: true, keys: [
    { t: 0.5, bend: [2, 0, 0], head: [-4, 0, 0], handL: [-0.5, 1.4, 0.3], handR: [0.5, 1.5, 0.3] },
    { t: 1.0, bend: [6, 6, 0], head: [4, 14, 0], handL: [-0.08, 1.22, 0.5], handR: [0.1, 1.42, 0.5] },
    { t: 1.5, handR: [0.12, 1.45, 0.53] }, { t: 1.7, handR: [0.1, 1.4, 0.5] }, { t: 1.9, handR: [0.12, 1.45, 0.53] }, { t: 2.1, handR: [0.1, 1.4, 0.5] },
    { t: 2.6, bend: [6, 6, 0], head: [4, 14, 0], handL: [-0.08, 1.22, 0.5] }, { t: 3.2, bend: [0, 0, 0], head: [0, 0, 0], ...free } ] },
  // over a table, elbow on it
  armwrestles: { loop: true, in: 0.4, out: 0.5, with: 1.0, keys: [
    { t: 0, hips: [0, 0.86, -0.12], up: [0, 0.86, 0.5], bend: [10, 0, -14], head: [-4, 0, 0], footL: [-0.18, 0, 0.12], footR: [0.18, 0, -0.16], handL: [-0.3, 0.8, 0.42], handR: [0.0, 1.06, 0.5] },
    { t: 1.1, bend: [12, 0, -18], handR: [-0.05, 1.05, 0.5] }, { t: 2.3, bend: [10, 0, -10], handR: [0.05, 1.05, 0.5] }, { t: 3.6, bend: [14, 0, -20], handR: [-0.03, 1.06, 0.5] },
    { t: 4.4, bend: [10, 0, -14], handR: [0.0, 1.06, 0.5] } ] },
}; // prettier-ignore
