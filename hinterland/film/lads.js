// The Lads: two friends, a lake, and the days it takes to put up a cabin. Their own days are in js/lads.js; here they are asked for the
// moments the film wants of them. Everything is measured from their fireside: x to the right, z away from the water.
import { PLACE as P } from '../js/lads.js';
import { move } from '../js/director.js';

const from = { x: 90, z: 2340, yaw: 0 },
  { sin, cos, PI, floor, min } = Math,
  on = (z, x = 0) => [P.dock[0] + x, z],
  // a place seen from the front of the cabin
  cab = (x, z) => {
    const [X, Z, a] = P.cabin;
    return [X + x * cos(a) + z * sin(a), Z - x * sin(a) + z * cos(a)];
  },
  // What the two of them do in a shot: age in days, act(i, t) for each of them; the rest as in lads.direct.
  lads = (age, act, more = {}) => ({
    from,
    sky: 'clear',
    grade: 'gold',
    stop: 4,
    hand: 0.35,
    ease: 'even',
    cast: Object.fromEntries(['dag', 'fenn'].map((n, i) => [n, g => () => g.edge.lads.at(i)])),
    set(g, d) {
      g.edge.lads.direct = { age, act: (i, l) => act(i, d.t, l), ...more };
    },
    each(g, t, dt, d) {
      const l = g.edge.lads.direct;
      if (typeof age === 'function') l.age = age(t);
      more.each?.(l, t, dt, d);
    },
    end(g) {
      g.edge.lads.direct = null;
    },
  }),
  log = (i, act, more) => ({
    x: i ? 0.5 : -0.5,
    z: P.trunk[1] - 0.17,
    yaw: 0,
    seat: 'trunk',
    do: act,
    side: i ? -1 : 1,
    ...more,
  }),
  walk = (a, b, u, act, more) => ({
    x: a[0] + (b[0] - a[0]) * u,
    z: a[1] + (b[1] - a[1]) * u,
    yaw: Math.atan2(a[0] - b[0], a[1] - b[1]),
    do: act,
    ...more,
  });

export const shots = [
  // the first morning: mist, a roof of branches, a small fire
  {
    ...lads(0.02, i => (i ? log(1, 'roast') : { x: -1.7, z: -6.9, yaw: 0.25, do: 'scoop' })),
    name: 'morning',
    seconds: 6,
    T: [0.02, 0.05],
    day: 1,
    sky: 'fair',
    stop: 5.6,
    cam: [
      { at: [-15, 0.35, -17], look: [1.5, 1.9, 0], fov: 27 },
      { at: [-7.5, 0.9, -12.6], look: [0, 1.0, -1.5], fov: 27 },
    ],
  },
  {
    ...lads(3, (i, t) =>
      i
        ? walk([12, 6], [2, 1.5], t / 8, 'carry')
        : { x: P.chop[0] - 0.45, z: P.chop[1] + 0.85, yaw: -0.49, do: 'split', time: t + 1.41 },
    ),
    name: 'split',
    seconds: 3.4,
    T: 0.085,
    stop: 2,
    cam: [
      { at: [3.6, 0.5, -3.6], look: [5.3, 0.98, -0.9], fov: 31 },
      { at: [3.9, 0.7, -3.5], look: [5.3, 1.05, -0.8], fov: 30 },
    ],
  },
  // logs on their shoulders, and the camera walks along
  {
    ...lads(5, (i, t) => walk([14.5, -1.0], [3.5, -3.2], (t * 1.25 + 2.2 - i * 2.7 + 1) / 11.2, 'shoulder')),
    name: 'carry',
    seconds: 3.6,
    T: 0.1,
    stop: 2.4,
    cam: move.track({
      on: 'dag',
      part: 'chest',
      size: 2.7,
      turn: true,
      side: 48,
      drift: 30,
      rise: -2,
      fov: 24,
      frame: [0.28, 0],
    }),
  },
  // twelve days
  {
    ...lads(
      t => 1 + 12.05 * min(1, t / 6.6),
      (i, t) => {
        const n = floor(t * 1.9 + i * 0.5),
          k = (n * 3 + i) % 5, // never both at the same place
          done = t > 6.5,
          [x, z] = done ? cab(-0.2 + i * 0.95, -3.7) : cab(-2.2 + k * 1.1, -3.05);
        return {
          x,
          z,
          yaw: P.cabin[2] + (done ? 0 : PI),
          do: done ? (i ? 'fold' : 'cheer') : k % 2 ? 'saw' : 'hammer',
        };
      },
    ),
    name: 'cabin',
    seconds: 8.5,
    T: [0.06, 0.615],
    stop: 8,
    cam: [
      { at: [0.2, 0.9, -4.2], look: [9.2, 1.5, 4.6], fov: 32 },
      { at: [10.5, 2.0, -7.5], look: [9.3, 1.45, 4.6], fov: 30 },
    ],
  },
  // withies, and focus goes to who is telling the story
  {
    ...lads(8, i => (i ? log(1, 'weave') : log(0, 'chat', { laugh: 0.4 })), {
      each: (l, t) => (l.weave = { k: 0.35 + 0.5 * min(1, t / 4), at: [0.5, P.trunk[1] - 0.57] }),
    }),
    name: 'weave',
    seconds: 4.4,
    T: 0.57,
    stop: 1.8,
    pull: [0.5, 0.72],
    cam: [
      { at: [1.75, 0.95, -1.5], look: [0.36, 0.82, 0.05], fov: 26, focus: [0.5, 0.72, -0.15] },
      { at: [1.35, 1.12, -1.9], look: [0.05, 0.92, 0.2], fov: 25, focus: [-0.45, 1.2, 0.25] },
    ],
  },
  {
    ...lads(8.3, (i, t) =>
      i
        ? { x: on(0)[0] + 0.45, z: -14.35, yaw: 0, seat: 'pier', pier: true, do: t > 2.4 ? 'laugh' : 'sit' }
        : {
            x: on(0)[0] - 0.42,
            z: -14.35 + 0.45 * min(1, Math.max(0, t - 2) / 0.45),
            yaw: 0,
            seat: 'pier',
            pier: true,
            do: t > 2 ? 'haul' : 'fish',
          },
    ),
    name: 'fish',
    seconds: 4.8,
    T: 0.575,
    stop: 2.8,
    cam: [
      { at: [-10.6, 0.1, -18.3], look: [-5.9, 0.5, -14.9], fov: 34 },
      { at: [-9.6, 0.4, -19.4], look: [-5.8, 0.85, -14.9], fov: 35 },
    ],
  },
  {
    ...lads(
      t => 6 + 15 * min(1, t / 4),
      i =>
        i
          ? { x: P.garden[0] + 1.5, z: P.garden[1] - 2.35, yaw: PI, do: 'water' }
          : { x: P.garden[0] + 0.1, z: P.garden[1] - 0.2, yaw: 2.6, do: 'plant' },
      { has: { shelter: 0 } },
    ),
    name: 'garden',
    seconds: 4,
    T: [0.08, 0.2],
    cam: [
      { at: [-13.1, 1.7, 1.6], look: [-9.3, 0.3, 5.0], fov: 31 },
      { at: [-12.4, 1.35, 1.2], look: [-9.0, 0.4, 5.0], fov: 30 },
    ],
  },
  // off the end of the landing stage, one after the other
  {
    ...lads(9, (i, t, l) => {
      const T = t - i * 0.7,
        run = 1.2;
      return T < run
        ? { x: on(0)[0] + (i ? 0.25 : -0.25), z: -14.6 + (run - T) * 4.6, yaw: 0, do: 'stand', pier: true }
        : l.leap(i, T - run);
    }),
    name: 'dive',
    seconds: 4.6,
    T: 0.555,
    sky: 'fair',
    stop: 5.6,
    cam: [
      { at: [-13.6, 0.15, -20.6], look: [-5.4, 0.1, -16], fov: 29 },
      { at: [-12.8, 0.1, -21.4], look: [-5.5, -0.5, -17], fov: 29 },
    ],
    tall: {
      cam: [
        { at: [-13.6, 0.15, -20.6], look: [-4.9, 0.1, -13.2], fov: 29 },
        { at: [-12.8, 0.1, -21.4], look: [-5.2, -0.5, -16.6], fov: 29 },
      ],
    },
  },
  // malt and hot water
  {
    ...lads(9.3, (i, t) =>
      i
        ? { x: P.brew[0] - 0.35, z: P.brew[1] - 0.62, yaw: 3.7, do: 'stir' }
        : walk([-2, -4.5], [P.brew[0] - 1.4, P.brew[1] - 0.6], min(1, (t * 1.2 + 2.2) / 7), 'bring'),
    ),
    name: 'brew',
    seconds: 3.8,
    T: 0.585,
    stop: 2,
    cam: [
      { at: [6.2, 1.1, 0.2], look: [3.95, 0.92, 2.7], fov: 25 },
      { at: [5.5, 1.35, -0.3], look: [3.8, 1.06, 2.6], fov: 25 },
    ],
  },
  // Fenn in the wood with a bow
  {
    ...lads(11, (i, t) => (i ? walk([26, 128], [13, 131], (t * 1.1 + 2) / 13, 'bow') : null)),
    name: 'bow',
    seconds: 3.6,
    T: 0.07,
    sky: 'fair',
    grade: 'film',
    bright: 1.4,
    stop: 2,
    cam: move.track({
      on: 'fenn',
      part: 'chest',
      size: 2.8,
      turn: true,
      side: 48,
      drift: 24,
      rise: 0,
      fov: 22,
      frame: [0.3, 0],
    }),
  },
  // two weeks on: the first beer
  {
    ...lads(14.6, (i, t) =>
      t < 2.7
        ? log(i, 'cheers', { time: t + 0.1, laugh: 0.3 + 0.5 * min(1, t) })
        : log(i, 'drink', { time: 1.1 + Math.max(0, t - 2.7 - 0.6 * i), laugh: 0.3 }),
    ),
    name: 'cheers',
    seconds: 5.5,
    T: 0.632,
    bright: 1.35,
    stop: 2,
    cam: [
      { at: [2.3, 1.05, -2.0], look: [0, 1.05, 0.3], fov: 25 },
      { at: [1.7, 1.1, -1.75], look: [0.02, 1.08, 0.3], fov: 26 },
    ],
  },
  // one evening, from the light on the water to the lights in the sky
  {
    ...lads(16, (i, t, l) => {
      const e = l.evening(i, t + 40, true);
      return log(i, t > 8.5 ? 'sit' : e.do, { laugh: t > 8.5 ? 0 : e.laugh, time: e.time });
    }),
    name: 'evening',
    seconds: 14,
    T: [0.54, 0.79],
    aurora: [0, 1.8],
    grade: 'night',
    bright: 1.15,
    hand: 0,
    stop: 11,
    cam: [
      { at: [-2.8, 1.7, 7.2], look: [-0.6, 2.6, -8], fov: 34 },
      { at: [2.2, 1.6, 6.6], look: [-0.3, 4.6, -8], fov: 46 },
    ],
    tall: {
      cam: [
        { at: [-1.2, 1.7, 7.2], look: [0.5, 2.6, -8], fov: 34 },
        { at: [2.2, 1.6, 6.6], look: [-0.3, 4.6, -8], fov: 46 },
      ],
    },
  },
  // and up over their roof
  {
    ...lads(16, (i, t) => log(i, i ? 'drink' : 'sit', { time: t + 1.5 })),
    name: 'lights',
    seconds: 8,
    T: [0.79, 0.797],
    aurora: 1.8,
    grade: 'night',
    bright: 1.15,
    hand: 0,
    stop: 11,
    warm: 40,
    cam: [
      { at: [1.7, 1.9, 6.6], look: [0, 4.8, -8], fov: 46 },
      { at: [4, 8.5, 24], look: [0.4, 10.6, -12], fov: 50 },
    ],
  },
];
// The name comes up over the last of the night (the film is 72.4 s long) and outlasts the picture by a moment.
export const cut = {
  fade: { evening: 0.6, lights: 0.8 },
  in: 1,
  out: 1.6,
  words: [{ text: 'The Lads', size: 0.111, y: 0.42, from: 67.4, to: 72.3, in: 1.4, out: 0.5 }],
};
export const title = 'The Lads';
export const sound = () => import('./sound/lads.js');
export const credits = [
  'Guitar, fiddle and cello: recordings from tonejs-instruments by Nicholaus P. Brosowsky, CC BY 3.0, tuned and filtered',
  'Sounds: Kenney and authors on OpenGameArt and Freesound, CC0',
];
