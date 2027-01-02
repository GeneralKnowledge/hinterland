// What somebody does who does the same as those around them, and yet never the same: wounded on the ground, cheering, waiting. For each such thing a store of key
// poses, not of the whole body but of its parts: the trunk, the head, each arm and each leg. Everybody goes from one to another in an order, at a pace and on a
// side of their own, for every part apart, turns round half-way, and is never quite still (medley.js). So a few poses here are thousands of people there.
//
//   Places are [to the right, up, forwards] in metres, for hands and feet from the middle of the hips on the ground; angles as in acts.js.
//   trunk  { hips: how high, up, front, bend } as in acts.js; prop: 'L', 'R' or 'both': leaning on that hand, which is at `on`
//   head   [bowed, leaning, turned]
//   hand   [place], or on oneself: 'belly', 'chest', 'neck', 'face', 'eyes', 'hair', 'thigh', 'knee', 'other' (the other arm), 'wound' (wherever that is)
//   foot   [place]
//   any: how often, 1 if not said; and instead of it, more or less often for whom: head, neck, chest, belly, arm, leg (where they are hurt), weak (little life left)
//   pace: seconds from one pose to the next, from and to; at: how far in front of where they are their hips lie.
// Everything is written for the right side and done on either. `crawl`: how they get along if they do (medley.js, from the ground they cover).
export const MEDLEYS = {
  // on the back, the head behind them
  // on a cart beside somebody else, or on a cloak between two poles: nobody has room for more than their own shoulders
  borne: {
    at: -0.15,
    narrow: true,
    pace: [0.9, 3.4],
    trunk: [
      { hips: 0.13, up: [0.0, 0.03, -1], front: [0, 1, 0], bend: [0, 0, 0], any: 2, weak: 2 }, { hips: 0.13, up: [0, 0.05, -1], front: [0.12, 1, 0], bend: [5, 0, 0] },
      { hips: 0.13, up: [0, 0.04, -1], front: [-0.12, 1, 0], bend: [9, 0, 0] }, { hips: 0.14, up: [0, 0.05, -1], front: [0, 1, 0], bend: [-7, 0, 0], any: 0.6, chest: 1.5 },
      { hips: 0.13, up: [0, 0.16, -0.98], front: [0, 0.98, 0.16], bend: [14, 0, 0], any: 0.5, belly: 1.5 },
    ],
    head: [{ v: [6, 0, 0] }, { v: [-6, 0, 24], weak: 2 }, { v: [-6, 0, -26], weak: 2 }, { v: [22, 0, 4], any: 0.6 }, { v: [-16, 0, 6], any: 0.5, head: 1.5 }],
    hand: [
      { v: [0.2, 0.05, 0.0], any: 2, weak: 2 }, { v: [0.18, 0.08, 0.05], any: 1.5 }, { v: [0.1, 0.2, 0.02], any: 2 }, { v: [0.05, 0.21, -0.02], any: 1 }, { v: [0.13, 0.19, 0.07], any: 1 },
    ],
    foot: [{ v: [0.09, 0.03, 0.86], any: 2, weak: 3 }, { v: [0.08, 0.03, 0.8], any: 1.2 }, { v: [0.09, 0.03, 0.5], any: 0.8, belly: 2, weak: 0.4 }, { v: [0.1, 0.03, 0.62], any: 0.6, leg: 1.5 }],
  },
  back: {
    at: -0.15,
    pace: [0.7, 2.6],
    trunk: [
      { hips: 0.13, up: [0.02, 0.03, -1], front: [0, 1, 0], bend: [0, 0, 0], weak: 3 },
      { hips: 0.16, up: [0.1, 0.04, -1], front: [0.12, 1, 0], bend: [-17, 6, 0], any: 0.8, chest: 1.5 },
      { hips: 0.13, up: [-0.22, 0.42, -0.88], front: [-0.1, 0.88, 0.42], bend: [14, 0, 10], prop: 'L', on: [-0.42, 0, -0.42], any: 1.3, leg: 2, weak: 0.2 },
      { hips: 0.13, up: [0, 0.5, -0.86], front: [0, 0.86, 0.5], bend: [18, 0, 0], prop: 'both', on: [-0.36, 0, -0.4], any: 0.7, leg: 1.6, weak: 0 },
      { hips: 0.14, up: [0.08, 0.04, -1], front: [0.75, 0.66, 0], bend: [16, 0, 0], belly: 2, chest: 1.6, weak: 1 },
      { hips: 0.13, up: [-0.12, 0.05, -1], front: [-0.3, 0.95, 0], bend: [4, 0, 30], any: 1 },
      { hips: 0.13, up: [0.05, 0.22, -0.97], front: [0, 0.97, 0.22], bend: [30, 0, -8], any: 0.7, belly: 2, leg: 1.4, weak: 0.3 },
      { hips: 0.22, up: [0.05, -0.1, -1], front: [0, 1, -0.1], bend: [6, 0, 0], any: 0.5, belly: 1, weak: 0 },
    ],
    head: [
      { v: [6, 0, 0] }, { v: [-10, 0, 34], weak: 3 }, { v: [-10, 0, -40], weak: 3 }, { v: [32, 0, 6], leg: 2.5, belly: 2, weak: 0.2 },
      { v: [-32, 0, 8], any: 1, head: 2 }, { v: [4, 22, 58], any: 0.6 }, { v: [22, -16, -26], arm: 2, any: 0.7 },
    ],
    hand: [
      { v: 'wound', any: 5 }, { v: [0.62, 0, -0.3], weak: 4 }, { v: [0.46, 0, 0.12], weak: 3 }, { v: [0.36, 0, -1.0], any: 0.7 },
      { v: 'belly', any: 0.8, belly: 0 }, { v: 'eyes', any: 0.5, head: 3 }, { v: 'chest', any: 0.7 }, { v: 'hair', any: 0.4, head: 2 },
      { v: [0.3, 0.78, -0.55], any: 0.7, weak: 0.4 }, { v: [0.1, 0.6, -0.1], any: 0.4 }, { v: [0.7, 0.3, -0.62], any: 0.5 },
    ],
    foot: [
      { v: [0.16, 0, 0.42], weak: 0.4 }, { v: [0.2, 0.02, 0.86], weak: 4 }, { v: [0.3, 0.02, 0.8], weak: 3 }, { v: [0.06, 0, 0.58] },
      { v: [0.34, 0, 0.5], any: 0.8 }, { v: [0.12, 0.34, 0.5], any: 0.5, belly: 1.4, weak: 0 }, { v: [-0.04, 0.03, 0.84], any: 0.6 }, { v: [0.1, 0, 0.7] },
    ],
    crawl: 'heels',
  },
  // on one knee or both, because a leg does not carry them; what the arms do comes from the fight as long as there is one (Knees in acting.js)
  kneels: {
    at: 0.02,
    pace: [1.3, 4.5],
    trunk: [
      { hips: 0.52, up: [0, 0.98, 0.18], front: [0, -0.18, 0.98], bend: [6, 0, 0], any: 1.4 },
      { hips: 0.4, up: [0.06, 0.98, 0.1], front: [0, -0.1, 0.98], bend: [16, 4, 6], any: 1.2, weak: 1.6 },
      { hips: 0.34, up: [0.1, 0.96, 0.02], front: [0.1, 0, 1], bend: [26, 8, 0], any: 0.7, weak: 2.4 },
      { hips: 0.54, up: [-0.14, 0.95, 0.26], front: [0, -0.26, 0.95], bend: [10, -8, -8], any: 1 },
      { hips: 0.46, up: [0.18, 0.86, 0.48], front: [0, -0.48, 0.86], bend: [14, 6, 0], prop: 'R', on: [0.24, 0, 0.42], any: 0.5, weak: 2 },
      { hips: 0.5, up: [0, 1, -0.04], front: [0, 0.04, 1], bend: [-4, 0, 10], any: 0.8, weak: 0.2 },
    ],
    head: [
      { v: [0, 0, 0], any: 1.5 }, { v: [26, 0, 8], weak: 3 }, { v: [-16, 6, 0], any: 0.6 }, { v: [4, 0, 26] }, { v: [6, 0, -28] }, { v: [34, 14, 0], any: 0.4, weak: 2 },
    ],
    hand: [
      { v: 'wound', any: 5 }, { v: 'thigh', any: 1.6 }, { v: [0.34, 0.62, 0.3], any: 0.6 }, { v: [0.3, 0, 0.34], any: 0.6, weak: 2 }, { v: 'knee', any: 0.8 },
    ],
    foot: [
      { v: [0.12, 0.02, -0.46], any: 0.35 }, { v: [0.15, 0, 0.3], any: 1.4 }, { v: [0.22, 0, 0.36] }, { v: [0.12, 0, 0.22], any: 0.8 }, { v: [0.3, 0, 0.24], any: 0.7 },
    ],
  },
  // face down, the head in front
  belly: {
    at: 0.6,
    pace: [0.9, 3],
    trunk: [
      { hips: 0.13, up: [0.03, 0.02, 1], front: [0, -1, 0], bend: [0, 0, 0], weak: 4 },
      { hips: 0.13, up: [0, 0.06, 1], front: [0, -1, 0.06], bend: [-26, 0, 0], prop: 'both', on: [-0.24, 0, 0.62], weak: 0.1 },
      { hips: 0.13, up: [-0.06, 0.04, 1], front: [-0.2, -1, 0], bend: [-17, 8, 16], prop: 'L', on: [-0.34, 0, 0.6], any: 1.4, weak: 0.3 },
      { hips: 0.15, up: [0.08, 0.02, 1], front: [0.6, -0.78, 0], bend: [6, 0, 0], any: 1, belly: 2, chest: 1.5, weak: 1 },
      { hips: 0.27, up: [0.03, -0.16, 1], front: [0, -1, -0.16], bend: [14, 0, 6], any: 0.5, belly: 2, weak: 0 },
      { hips: 0.13, up: [0.13, 0.02, 1], front: [-0.15, -1, 0], bend: [2, -14, 0], any: 1 },
    ],
    head: [
      { v: [4, 0, 62], weak: 3 }, { v: [4, 0, -62], weak: 3 }, { v: [-34, 0, 0], weak: 0.1 }, { v: [-20, 0, 26], weak: 0.3 }, { v: [14, 0, 10] }, { v: [10, 14, -24] },
    ],
    hand: [
      { v: 'wound', any: 2.5, head: 5, arm: 5 }, { v: [0.3, 0, 0.96], weak: 2 }, { v: [0.14, 0.05, 0.76], any: 1.4 }, { v: [0.46, 0, 0.62] },
      { v: [0.46, 0, 0.16], weak: 3 }, { v: 'hair', any: 0.4, head: 3 }, { v: [0.26, 0.24, 1.0], any: 0.4, weak: 0 }, { v: [0.18, 0, 1.06], any: 0.7 },
    ],
    foot: [
      { v: [0.13, 0.05, -0.84], weak: 4 }, { v: [0.26, 0.05, -0.8], weak: 3 }, { v: [0.4, 0.05, -0.42] }, { v: [0.14, 0.42, -0.46], any: 0.6, weak: 0 },
      { v: [0.3, 0.05, -0.62] }, { v: [0.0, 0.06, -0.82], any: 0.6 },
    ],
    crawl: 'arms',
  },
  // on one side, bent round it
  curled: {
    at: 0.35,
    sided: true,
    pace: [0.8, 2.8],
    trunk: [
      { hips: 0.16, up: [-0.1, 0, 1], front: [1, 0.05, 0.1], bend: [44, 0, 0] },
      { hips: 0.16, up: [-0.22, 0, 1], front: [1, 0.12, 0.2], bend: [56, 0, 6], belly: 2, weak: 0.3 },
      { hips: 0.16, up: [0.02, 0.02, 1], front: [1, 0.3, 0], bend: [20, 0, 10], weak: 2 },
      { hips: 0.16, up: [-0.06, 0, 1], front: [1, -0.4, 0.06], bend: [34, 0, 0], any: 1 },
      { hips: 0.16, up: [-0.1, 0.34, 0.94], front: [1, 0.1, 0.1], bend: [36, -10, 0], prop: 'R', on: [0.16, 0, 0.56], any: 0.6, weak: 0 },
      { hips: 0.16, up: [0.1, 0, 1], front: [1, 0.15, -0.1], bend: [-6, 0, 0], any: 0.5, chest: 1, weak: 1.5 },
    ],
    head: [
      { v: [36, 0, 0] }, { v: [14, 0, 10], weak: 3 }, { v: [-20, 0, 0], any: 0.8 }, { v: [40, 10, -14] }, { v: [20, -16, 24], any: 0.8 },
    ],
    // on their right side, so the right arm is the one below; both places are in front of them
    hand: [
      { v: 'wound', any: 6 }, { v: [0.52, 0.03, 0.5], weak: 3 }, { v: 'hair', any: 0.8, head: 3 }, { v: 'knee', any: 0.8 }, { v: 'face', any: 0.7, head: 3 },
      { v: [0.36, 0.04, 0.82], any: 0.8, weak: 1.5 }, { v: [0.5, 0.36, 0.42], any: 0.5, weak: 0 },
    ],
    foot: [
      { v: [0.2, 0.1, -0.26], belly: 2 }, { v: [0.34, 0.1, -0.4] }, { v: [0.06, 0.08, -0.62], weak: 1.5 }, { v: [-0.04, 0.08, -0.8], any: 0.8, weak: 2 },
      { v: [0.46, 0.09, -0.22], any: 0.8 }, { v: [0.14, 0.14, -0.4] },
    ],
  },
  // sitting on the ground over a leg that no longer carries
  sits: {
    at: -0.2,
    pace: [0.95, 2.9],
    trunk: [
      { hips: 0.13, up: [0, 0.94, -0.34], front: [0, 0.34, 0.94], bend: [16, 0, 0], prop: 'L', on: [-0.3, 0, -0.42], any: 1.4 },
      { hips: 0.13, up: [0.04, 0.86, -0.5], front: [0, 0.5, 0.86], bend: [8, 0, 0], prop: 'both', on: [-0.32, 0, -0.52], weak: 0.6 },
      { hips: 0.13, up: [0.06, 1, 0.1], front: [0, -0.1, 1], bend: [36, 0, 8], any: 1.6, weak: 1.5 },
      { hips: 0.13, up: [0.12, 1, -0.06], front: [0.2, 0.06, 1], bend: [48, 6, 10], any: 1, weak: 2 },
      { hips: 0.13, up: [-0.4, 0.9, -0.1], front: [0, 0.1, 1], bend: [14, 14, 0], prop: 'L', on: [-0.56, 0, -0.02] },
      { hips: 0.13, up: [0, 0.98, -0.18], front: [0, 0.18, 1], bend: [6, 8, -20], any: 0.8 },
    ],
    head: [
      { v: [22, 0, 6], weak: 2 }, { v: [-24, 0, 0] }, { v: [0, 0, 44], any: 0.8 }, { v: [2, 0, -46], any: 0.8 }, { v: [34, 8, 0] }, { v: [-12, 16, 14], any: 0.7 },
    ],
    hand: [
      { v: 'wound', any: 7 }, { v: 'eyes', any: 0.7 }, { v: 'thigh', any: 1 }, { v: [0.42, 0.75, 0.42], any: 0.8, weak: 0.2 }, { v: [0.4, 0, 0.16] },
      { v: 'hair', any: 0.6 }, { v: 'knee', any: 0.6 },
    ],
    foot: [
      { v: [0.16, 0, 0.44] }, { v: [0.24, 0, 0.56] }, { v: [0.12, 0, 0.72] }, { v: [0.3, 0.02, 0.8], weak: 2 }, { v: [0.1, 0, 0.36], any: 0.7 },
      { v: [-0.1, 0.05, 0.4], any: 0.5 },
    ],
    crawl: 'seat',
  },
  // on hands and knees: they got that far
  fours: {
    at: 0.3,
    pace: [1.2, 3.6],
    trunk: [
      { hips: 0.5, up: [0, 0.1, 1], front: [0, -1, 0.1], bend: [8, 0, 0], prop: 'both', on: [-0.2, 0, 0.5], any: 1.6 },
      { hips: 0.47, up: [0.06, -0.06, 1], front: [0.1, -1, -0.06], bend: [20, 0, 8], prop: 'both', on: [-0.22, 0, 0.48], any: 1.2, weak: 2 },
      { hips: 0.42, up: [0, -0.2, 1], front: [0, -1, -0.2], bend: [6, 0, 0], prop: 'both', on: [-0.24, 0, 0.56], any: 0.8, weak: 3 },
      { hips: 0.5, up: [-0.08, 0.2, 0.98], front: [-0.1, -0.98, 0.2], bend: [2, 8, -8], prop: 'L', on: [-0.18, 0, 0.5], belly: 3, chest: 2 },
      { hips: 0.44, up: [0.1, 0.3, 0.95], front: [0, -0.95, 0.3], bend: [14, 0, 10], prop: 'both', on: [-0.2, 0, 0.44], any: 0.8, weak: 0.3 },
      { hips: 0.36, up: [0.05, 0.16, 0.98], front: [0, -0.98, 0.16], bend: [22, -6, 0], prop: 'both', on: [-0.24, 0, 0.5], any: 0.7, weak: 1.6 },
    ],
    head: [
      { v: [30, 0, 0], any: 1.6, weak: 3 }, { v: [-26, 0, 0], weak: 0.2 }, { v: [8, 0, 24] }, { v: [16, 10, -20] }, { v: [40, 0, 8], head: 2, belly: 1.6, any: 0.7 },
    ],
    hand: [{ v: 'wound', any: 4 }, { v: [0.2, 0, 0.52], any: 2 }, { v: [0.24, 0, 0.4] }, { v: 'face', any: 0.5, head: 2 }],
    foot: [{ v: [0.12, 0.03, -0.44], any: 2 }, { v: [0.18, 0.03, -0.38] }, { v: [0.08, 0.03, -0.5] }, { v: [0.26, 0.03, -0.34], any: 0.6 }],
    crawl: 'fours',
  },
  // on their knees with the forehead on the ground, all round what hurts
  folded: {
    at: 0.25,
    kneels: true,
    pace: [1, 3.6],
    trunk: [
      { hips: 0.32, up: [0, -0.24, 1], front: [0, -1, -0.24], bend: [30, 0, 0], any: 1.6 },
      { hips: 0.28, up: [0.05, -0.12, 1], front: [0, -1, -0.12], bend: [36, 0, 6], any: 1.2, weak: 2 },
      { hips: 0.42, up: [-0.04, -0.42, 0.9], front: [0, -0.9, -0.42], bend: [24, 0, -6], any: 0.7, belly: 1.4, weak: 0.3 },
      { hips: 0.3, up: [0.1, 0.12, 1], front: [0.12, -1, 0.12], bend: [34, 6, 10], any: 0.8 },
      { hips: 0.27, up: [-0.14, -0.05, 1], front: [-0.24, -1, 0], bend: [32, -8, -8], any: 0.7, weak: 1.5 },
    ],
    head: [{ v: [24, 0, 0], any: 1.6 }, { v: [10, 0, 34], weak: 2 }, { v: [10, 0, -30], weak: 2 }, { v: [-14, 0, 0], any: 0.5 }, { v: [34, 10, 0] }],
    hand: [
      { v: 'wound', any: 6 }, { v: 'hair', any: 0.7, head: 3 }, { v: [0.24, 0, 0.72], any: 0.9 }, { v: [0.34, 0, 0.36], any: 0.8, weak: 1.6 }, { v: [0.12, 0, 0.84], any: 0.5 },
      { v: 'belly', any: 1 },
    ],
    foot: [{ v: [0.12, 0.03, -0.32], any: 2 }, { v: [0.18, 0.03, -0.26] }, { v: [0.08, 0.03, -0.4] }],
  },
  // on one hip and the elbow below it, the legs trailing
  elbow: {
    at: 0.45,
    sided: true,
    pace: [0.9, 3],
    trunk: [
      { hips: 0.15, up: [-0.04, 0.34, 0.94], front: [0.75, -0.6, 0.2], bend: [10, 0, -6], prop: 'R', on: [0.1, 0, 0.62], any: 1.8, weak: 0.6 },
      { hips: 0.15, up: [0.02, 0.44, 0.9], front: [0.6, -0.72, 0.34], bend: [4, 10, 0], prop: 'R', on: [0.06, 0, 0.6], any: 1.2, weak: 0.2 },
      { hips: 0.14, up: [-0.08, 0.1, 1], front: [0.8, -0.6, 0.06], bend: [22, 0, 6], any: 0.8, weak: 3 },
      { hips: 0.16, up: [0.06, 0.3, 0.95], front: [0.9, -0.3, 0.1], bend: [18, -6, -4], prop: 'R', on: [0.12, 0, 0.6] },
    ],
    head: [{ v: [-20, 0, 0], weak: 0.3 }, { v: [22, 0, 10], weak: 3 }, { v: [-6, 0, 28] }, { v: [0, 12, -26] }, { v: [32, 0, 0], any: 0.7 }],
    hand: [{ v: 'wound', any: 6 }, { v: [0.3, 0, 0.6], any: 1 }, { v: [0.2, 0.05, 0.84], any: 0.8 }, { v: 'thigh', any: 0.8 }],
    foot: [
      { v: [0.1, 0.08, -0.74], any: 1.4, weak: 2 }, { v: [0.24, 0.08, -0.5] }, { v: [0.02, 0.08, -0.62] }, { v: [0.32, 0.08, -0.36], any: 0.7, weak: 0.4 },
    ],
    crawl: 'elbow',
  },
  // ---- on their feet
  cheers: {
    at: 0,
    stands: true,
    pace: [0.18, 0.8],
    trunk: [
      { hips: 0.94, up: [0, 1, 0], front: [0, 0, 1], bend: [-6, 0, 0] }, { hips: 0.9, up: [0.05, 1, 0.04], front: [0, 0, 1], bend: [6, 0, 14] },
      { hips: 0.95, up: [0, 1, -0.05], front: [0, 0, 1], bend: [-12, 0, 0] }, { hips: 0.91, up: [0.06, 1, 0.06], front: [0.1, 0, 1], bend: [4, 8, -14] },
      { hips: 0.88, up: [0, 1, 0.1], front: [0, 0, 1], bend: [12, 0, 6], any: 0.6 },
    ],
    head: [{ v: [-12, 0, 0] }, { v: [-4, 0, 16] }, { v: [2, 6, -22] }, { v: [-20, 0, 6] }],
    hand: [
      { v: [0.3, 2.0, 0.1], any: 2 }, { v: [0.42, 1.84, 0.26], any: 2 }, { v: [0.34, 1.62, 0.3], any: 1.4 }, { v: [0.08, 1.3, 0.38] }, { v: [0.3, 1.02, 0.16] },
      { v: 'hip', any: 0.4 }, { v: [0.5, 1.6, 0.34] }, { v: [0.16, 1.94, 0.3] },
    ],
    foot: [{ v: [0.11, 0, 0.02] }, { v: [0.15, 0, 0.12] }, { v: [0.17, 0, -0.1] }, { v: [0.12, 0, 0.05] }],
    steps: 0.35,
  },
  // angry, or shouting at somebody
  jeers: {
    at: 0,
    stands: true,
    pace: [0.2, 1],
    trunk: [
      { hips: 0.91, up: [0, 0.98, 0.18], front: [0, 0, 1], bend: [14, 0, 0] }, { hips: 0.93, up: [0, 1, 0.05], front: [0, 0, 1], bend: [4, 0, -20] },
      { hips: 0.9, up: [0.05, 0.98, 0.2], front: [0, 0, 1], bend: [18, 0, 16] }, { hips: 0.94, up: [0, 1, -0.04], front: [0.2, 0, 1], bend: [-4, 0, 0], any: 0.7 },
    ],
    head: [{ v: [-8, 0, 0] }, { v: [-14, 0, 6] }, { v: [-6, -8, -8] }],
    hand: [
      { v: [0.36, 1.86, 0.1], any: 2 }, { v: [0.24, 1.5, 0.52], any: 2 }, { v: [0.34, 1.55, 0.18] }, { v: [0.16, 1.25, 0.46] }, { v: [0.3, 0.98, 0.12], any: 1.5 },
      { v: 'hip', any: 0.8 }, { v: 'face', any: 0.3 },
    ],
    foot: [{ v: [0.12, 0, 0.16] }, { v: [0.16, 0, -0.14] }, { v: [0.12, 0, 0] }, { v: [0.14, 0, 0.24], any: 0.7 }],
    steps: 0.3,
  },
  // behind the line, on their feet, looking for whom they will have to fetch
  awaits: {
    at: 0,
    stands: true,
    pace: [0.7, 3.4],
    trunk: [
      { hips: 0.93, up: [0, 1, 0.03], front: [0, 0, 1], bend: [4, 0, 0] }, { hips: 0.9, up: [0.07, 1, 0.03], front: [0.1, 0, 1], bend: [6, 8, 10] },
      { hips: 0.82, up: [0, 0.94, 0.34], front: [0, 0, 1], bend: [14, 0, 0], any: 1.3 }, { hips: 0.94, up: [0.03, 1, 0], front: [0, 0, 1], bend: [-4, 14, -8] },
      { hips: 0.72, up: [0.03, 0.9, 0.44], front: [0, 0, 1], bend: [16, 0, 8] }, { hips: 0.88, up: [0, 0.97, 0.22], front: [-0.1, 0, 1], bend: [10, -10, -18] },
    ],
    head: [{ v: [-6, 0, 0], any: 1.6 }, { v: [-12, 10, 0] }, { v: [-4, 0, 34] }, { v: [-4, 0, -30] }, { v: [16, 0, 8], any: 0.4 }],
    hand: [
      { v: 'thigh', any: 2 }, { v: [0.26, 0.86, 0.06], any: 1.5 }, { v: [0.12, 1.08, 0.3] }, { v: 'knee', any: 0.7 }, { v: 'hip', any: 0.8 }, { v: 'face', any: 0.3 },
      { v: 'other', any: 0.5 },
    ],
    foot: [{ v: [0.13, 0, 0.05] }, { v: [0.17, 0, 0.2] }, { v: [0.16, 0, -0.16] }, { v: [0.12, 0, -0.02] }],
    steps: 0.6,
  },
  // the same, low: on one knee or both, or on their heels, a hand on the ground
  crouches: {
    at: 0,
    pace: [1.1, 4.2],
    trunk: [
      { hips: 0.5, up: [0, 0.95, 0.3], front: [0, -0.3, 0.95], bend: [10, 0, 0], any: 1.3 }, { hips: 0.4, up: [0.04, 0.93, 0.36], front: [0, -0.36, 0.93], bend: [18, 0, 6] },
      { hips: 0.36, up: [0.05, 0.85, 0.52], front: [0, -0.52, 0.85], bend: [14, 0, 0], prop: 'R', on: [0.24, 0, 0.46] }, { hips: 0.54, up: [-0.06, 0.98, 0.16], front: [0, -0.16, 0.98], bend: [4, 8, -12] },
      { hips: 0.46, up: [0.1, 0.9, 0.42], front: [0, -0.42, 0.9], bend: [8, 10, 14], any: 0.8 },
      { hips: 0.32, up: [-0.08, 0.97, 0.22], front: [0.1, -0.22, 0.97], bend: [22, -8, -14], any: 0.9 }, { hips: 0.57, up: [0.02, 0.8, 0.6], front: [-0.12, -0.6, 0.8], bend: [6, 6, 20], any: 0.8 },
    ],
    head: [{ v: [-16, 0, 0], any: 1.6 }, { v: [-20, 8, 0] }, { v: [-10, 0, 32] }, { v: [-10, 0, -30] }, { v: [12, 0, 6], any: 0.4 }],
    hand: [{ v: 'knee', any: 2 }, { v: 'thigh', any: 1.4 }, { v: [0.16, 0.7, 0.34] }, { v: [0.26, 0.0, 0.34], any: 0.6 }, { v: 'other', any: 0.5 }, { v: [0.36, 0.5, 0.2], any: 0.8 }, { v: 'chest', any: 0.4 }],
    foot: [{ v: [0.15, 0, 0.26], any: 1.5 }, { v: [0.13, 0.03, -0.4] }, { v: [0.2, 0, 0.3] }, { v: [0.18, 0, 0.18] }, { v: [0.27, 0, 0.14] }, { v: [0.09, 0.02, -0.3], any: 0.7 }],
  },
  // just out of the front rank: getting their breath back
  spent: {
    at: 0,
    stands: true,
    pace: [0.5, 2.4],
    trunk: [
      { hips: 0.87, up: [0, 0.8, 0.6], front: [0, 0, 1], bend: [18, 0, 0], any: 1.8 }, { hips: 0.84, up: [0.05, 0.72, 0.7], front: [0, 0, 1], bend: [24, 4, 6], any: 1.3 },
      { hips: 0.93, up: [0, 1, 0], front: [0, 0, 1], bend: [-9, 0, 0] }, { hips: 0.9, up: [0.08, 0.98, 0.14], front: [0, 0, 1], bend: [10, 10, 0] },
      { hips: 0.91, up: [-0.04, 0.97, 0.22], front: [0, 0, 1], bend: [14, 0, -10] },
    ],
    head: [{ v: [16, 0, 0], any: 1.6 }, { v: [26, 6, 0] }, { v: [-16, 0, 0] }, { v: [-6, 0, 28], any: 0.7 }, { v: [4, 0, -24], any: 0.7 }],
    hand: [{ v: 'knee', any: 2.6 }, { v: 'thigh', any: 2 }, { v: [0.28, 0.8, 0.04], any: 1.4 }, { v: 'face', any: 0.7 }, { v: 'hip' }, { v: 'chest', any: 0.4 }],
    foot: [{ v: [0.15, 0, 0.04] }, { v: [0.2, 0, 0.14] }, { v: [0.18, 0, -0.14] }, { v: [0.14, 0, 0] }],
    steps: 0.7,
  },
  // ---- at a great funeral
  // crying, and trying not to: hands before the face, on the heart, wiped across the eyes, arms round oneself
  mourns: {
    at: 0,
    stands: true,
    pace: [0.9, 3.4],
    trunk: [
      { hips: 0.94, up: [0, 1, 0.04], front: [0, 0, 1], bend: [12, 0, 0] }, { hips: 0.92, up: [0.03, 1, 0.06], front: [0, 0, 1], bend: [22, 0, 6] },
      { hips: 0.89, up: [0, 1, 0.12], front: [0, 0, 1], bend: [34, 0, 0], any: 0.7 }, { hips: 0.94, up: [-0.04, 1, 0.02], front: [0, 0, 1], bend: [6, 7, -8] },
      { hips: 0.95, up: [0, 1, -0.03], front: [0, 0, 1], bend: [-3, 0, 0], any: 0.5 }, { hips: 0.93, up: [0.05, 1, 0.03], front: [0.3, 0, 1], bend: [14, -8, 12], any: 0.7 },
    ],
    head: [{ v: [26, 0, 0], any: 2 }, { v: [34, 6, 8] }, { v: [18, 14, -10] }, { v: [-6, 0, 0], any: 0.7 }, { v: [10, -10, 34], any: 0.6 }, { v: [-20, 6, 0], any: 0.35 }],
    hand: [
      { v: 'face', any: 1.6 }, { v: 'eyes', any: 2 }, { v: 'chest', any: 1.5 }, { v: 'other', any: 1.2 }, { v: 'belly', any: 1 }, { v: [0.03, 0.95, 0.2], any: 2 },
      { v: 'neck', any: 0.4 }, { v: [0.2, 0.84, 0.06], any: 0.8 }, { v: 'hair', any: 0.3 }, { v: [0.22, 1.3, 0.34], any: 0.3 },
    ],
    foot: [{ v: [0.1, 0, 0.02] }, { v: [0.12, 0, 0.08] }, { v: [0.13, 0, -0.06] }],
    steps: 0.12,
  },
  // aloud: the arms go up, the head goes back, and they fold over it again
  wails: {
    at: 0,
    stands: true,
    pace: [0.5, 1.9],
    trunk: [
      { hips: 0.95, up: [0, 1, -0.06], front: [0, 0, 1], bend: [-12, 0, 0], any: 1.6 }, { hips: 0.86, up: [0, 1, 0.16], front: [0, 0, 1], bend: [40, 0, 0], any: 1.3 },
      { hips: 0.92, up: [0.07, 1, 0], front: [0, 0, 1], bend: [4, 14, 10] }, { hips: 0.9, up: [-0.05, 1, 0.1], front: [0, 0, 1], bend: [24, -8, -10] },
    ],
    head: [{ v: [-30, 0, 0], any: 1.6 }, { v: [28, 0, 0] }, { v: [-18, 12, 12] }, { v: [-10, -12, -20] }],
    hand: [
      { v: [0.34, 1.96, 0.14], any: 2 }, { v: [0.5, 1.6, 0.36], any: 1.6 }, { v: 'hair', any: 1.6 }, { v: 'chest', any: 1.6 }, { v: 'eyes', any: 1 },
      { v: [0.24, 1.36, 0.52], any: 1 }, { v: 'face', any: 0.8 },
    ],
    foot: [{ v: [0.12, 0, 0.02] }, { v: [0.15, 0, 0.12] }, { v: [0.14, 0, -0.1] }],
    steps: 0.25,
  },
  // stands there and is quiet: from one leg to the other, looks between the heads before them, says a word to whoever is beside them
  hushed: {
    at: 0,
    stands: true,
    pace: [1.6, 6],
    trunk: [
      { hips: 0.95, up: [0, 1, 0], front: [0, 0, 1], bend: [3, 0, 0], any: 2 }, { hips: 0.94, up: [0.05, 1, 0], front: [0, 0, 1], bend: [2, 5, 0] },
      { hips: 0.94, up: [-0.04, 1, 0.02], front: [0, 0, 1], bend: [6, -4, 12] }, { hips: 0.96, up: [0, 1, 0.05], front: [0, 0, 1], bend: [-3, 9, 0], any: 0.6 },
      { hips: 0.94, up: [0, 1, 0.02], front: [0, 0, 1], bend: [9, 0, -16], any: 0.7 },
    ],
    head: [{ v: [4, 0, 0], any: 2 }, { v: [16, 0, 0], any: 1.4 }, { v: [-10, 4, 10] }, { v: [2, 6, -34], any: 0.7 }, { v: [4, -4, 40], any: 0.6 }, { v: [24, 0, 4] }],
    hand: [
      { v: [0.03, 0.96, 0.19], any: 3 }, { v: [0.21, 0.83, 0.05], any: 2 }, { v: 'other', any: 1.4 }, { v: 'chest', any: 0.8 }, { v: 'hip', any: 0.5 }, { v: 'face', any: 0.35 },
      { v: 'belly', any: 0.7 }, { v: 'neck', any: 0.2 },
    ],
    foot: [{ v: [0.1, 0, 0.02] }, { v: [0.13, 0, 0.1] }, { v: [0.12, 0, -0.08] }, { v: [0.17, 0, 0.03] }],
    steps: 0.12,
  },
  // out of a window, over the sill: the legs stay in the room. The hips are where the sill is
  looksout: {
    at: -0.12,
    stands: true,
    pace: [1, 4],
    trunk: [
      { hips: 0.95, up: [0, 0.8, 0.6], front: [0, -0.6, 0.8], bend: [6, 0, 0], any: 2 }, { hips: 0.95, up: [0.12, 0.68, 0.72], front: [0, -0.72, 0.68], bend: [2, 0, 16] },
      { hips: 0.95, up: [-0.14, 0.72, 0.68], front: [0, -0.68, 0.72], bend: [10, 0, -18] }, { hips: 0.96, up: [0, 0.93, 0.36], front: [0, -0.36, 0.93], bend: [4, 0, 0] },
    ],
    head: [{ v: [-22, 0, 0], any: 2 }, { v: [-10, 0, 26] }, { v: [-10, 0, -30] }, { v: [8, 0, 0], any: 0.8 }],
    hand: [
      { v: [0.26, 0.98, 0.3], any: 3 }, { v: [0.12, 0.98, 0.34], any: 2 }, { v: 'face', any: 0.8 }, { v: 'eyes', any: 0.7 }, { v: [0.3, 1.0, 0.78], any: 0.7 }, { v: 'chest', any: 0.5 },
    ],
    foot: [{ v: [0.1, 0, 0] }, { v: [0.13, 0, -0.1] }],
    steps: 0.1,
  },
  // ---- packed shoulder to shoulder, looking at a fight
  // on a rail as high as their waist, both arms on it: they look down, point, and rest their chin in a hand
  overrail: {
    at: -0.06,
    stands: true,
    narrow: true,
    pace: [0.7, 3.2],
    trunk: [
      { hips: 0.92, up: [0, 0.9, 0.42], front: [0, -0.42, 0.9], bend: [20, 0, 0], any: 2 }, { hips: 0.9, up: [0.1, 0.88, 0.46], front: [0, -0.46, 0.88], bend: [24, 5, 10] },
      { hips: 0.92, up: [-0.1, 0.9, 0.4], front: [0, -0.4, 0.9], bend: [16, -5, -14] }, { hips: 0.94, up: [0, 0.96, 0.27], front: [0, -0.27, 0.96], bend: [14, 0, 0], any: 0.8 },
      { hips: 0.88, up: [0.05, 0.84, 0.54], front: [0, -0.54, 0.84], bend: [26, 0, 6], any: 0.8 },
    ],
    head: [{ v: [-6, 0, 0], any: 2 }, { v: [4, 0, 14] }, { v: [-10, 5, -18] }, { v: [-4, 0, 40], any: 0.5 }, { v: [10, -6, 0] }],
    hand: [
      { v: [0.1, 1.05, 0.56], any: 3 }, { v: [0.24, 1.05, 0.5], any: 2.5 }, { v: [0.02, 1.07, 0.5], any: 1.5 }, { v: [0.2, 1.2, 0.72], any: 0.9 }, { v: [0.26, 0.86, 0.6], any: 0.7 },
      { v: 'face', any: 0.5 }, { v: [0.3, 1.42, 0.6], any: 0.5 },
    ],
    foot: [{ v: [0.1, 0, -0.02] }, { v: [0.14, 0, -0.14] }, { v: [0.12, 0, 0.06] }, { v: [0.08, 0, -0.26], any: 0.8 }],
    steps: 0.3,
  },
  // the same people when somebody has been hit: half over the rail, an arm out, a fist down on the wood, both hands up
  railroars: {
    at: -0.04,
    stands: true,
    pace: [0.2, 1],
    trunk: [
      { hips: 0.92, up: [0, 0.84, 0.54], front: [0, -0.54, 0.84], bend: [24, 0, 0], any: 1.6 }, { hips: 0.9, up: [0.1, 0.8, 0.6], front: [0, -0.6, 0.8], bend: [28, 4, 16] },
      { hips: 0.94, up: [0, 0.97, 0.22], front: [0, -0.22, 0.97], bend: [8, 0, -18] }, { hips: 0.9, up: [-0.08, 0.86, 0.5], front: [0, -0.5, 0.86], bend: [20, -4, -20] },
      { hips: 0.95, up: [0, 1, 0.04], front: [0, 0, 1], bend: [-4, 0, 6], any: 0.8 },
    ],
    head: [{ v: [-14, 0, 0] }, { v: [-8, 0, 14] }, { v: [-18, 5, -12] }, { v: [-4, -6, 22], any: 0.6 }],
    hand: [
      { v: [0.24, 1.3, 0.84], any: 2 }, { v: [0.3, 1.78, 0.46], any: 1.6 }, { v: [0.2, 1.04, 0.54], any: 2 }, { v: [0.36, 1.56, 0.66], any: 1.6 }, { v: [0.12, 1.02, 0.82], any: 1.2 },
      { v: [0.38, 1.9, 0.24], any: 0.8 }, { v: 'hair', any: 0.3 },
    ],
    foot: [{ v: [0.11, 0, 0.02] }, { v: [0.15, 0, -0.16] }, { v: [0.1, 0, -0.26] }, { v: [0.13, 0, 0.06] }],
    steps: 0.3,
  },
  // no room to do anything in: their weight goes from one foot to the other, and now and then the whole of them to see round somebody
  sways: {
    at: 0,
    stands: true,
    narrow: true,
    pace: [1.2, 4.5],
    trunk: [
      { hips: 0.94, up: [0, 1, 0.03], front: [0, 0, 1], bend: [4, 0, 0], any: 2 }, { hips: 0.92, up: [0.08, 1, 0.03], front: [0, 0, 1], bend: [6, 6, 6] },
      { hips: 0.93, up: [-0.08, 1, 0.02], front: [0, 0, 1], bend: [3, -5, -10] }, { hips: 0.95, up: [0, 1, -0.03], front: [0, 0, 1], bend: [-3, 0, 12] },
      { hips: 0.93, up: [0.03, 0.99, 0.12], front: [0, 0, 1], bend: [8, 10, -6], any: 0.8 },
    ],
    head: [{ v: [2, 0, 0], any: 2 }, { v: [-8, 0, 12] }, { v: [6, 7, -16] }, { v: [0, -8, 10] }, { v: [-4, 0, -38], any: 0.5 }],
    hand: [
      { v: [0.22, 0.86, 0.06], any: 2 }, { v: [0.06, 1.1, 0.28], any: 2 }, { v: 'other', any: 1.6 }, { v: 'hip', any: 0.7 }, { v: 'chest', any: 0.6 }, { v: 'face', any: 0.4 },
      { v: [0.16, 1.28, 0.34], any: 1.2 },
    ],
    foot: [{ v: [0.1, 0, 0.03] }, { v: [0.14, 0, 0.1] }, { v: [0.13, 0, -0.1] }, { v: [0.09, 0, -0.03] }],
    steps: 0.25,
  },
  // they are the ropes: feet apart, one behind, and open hands out in front for whoever is thrown at them
  braces: {
    at: 0,
    stands: true,
    pace: [0.4, 1.8],
    trunk: [
      { hips: 0.88, up: [0, 0.98, 0.18], front: [0, 0, 1], bend: [8, 0, 0], any: 1.6 }, { hips: 0.86, up: [0.06, 0.97, 0.22], front: [0, 0, 1], bend: [12, 0, 12] },
      { hips: 0.9, up: [-0.05, 0.99, 0.12], front: [0, 0, 1], bend: [6, -4, -14] }, { hips: 0.92, up: [0, 1, 0.02], front: [0, 0, 1], bend: [0, 0, 6] },
    ],
    head: [{ v: [-6, 0, 0], any: 1.6 }, { v: [-10, 0, 14] }, { v: [-4, 5, -20] }, { v: [4, 0, 6], any: 0.7 }],
    hand: [
      { v: [0.2, 1.24, 0.4], any: 2.4 }, { v: [0.28, 1.12, 0.36], any: 2 }, { v: [0.14, 1.36, 0.46], any: 1.4 }, { v: [0.34, 1.0, 0.26] }, { v: [0.32, 1.72, 0.3], any: 0.7 },
      { v: [0.2, 0.9, 0.2], any: 0.8 },
    ],
    foot: [{ v: [0.14, 0, 0.14] }, { v: [0.15, 0, -0.22] }, { v: [0.18, 0, 0.02] }, { v: [0.12, 0, -0.12] }],
    steps: 0.4,
  },
}; // prettier-ignore
