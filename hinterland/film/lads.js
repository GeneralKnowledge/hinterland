// The Lads: two friends, a lake, and the days it takes to put up a cabin. Their own days are in js/lads.js; here they are asked for the
// moments the film wants of them. Everything is measured from their fireside: x to the right, z away from the water.
import { PLACE as P } from '../js/lads.js';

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
    set(g, d) {
      d.clock = 0;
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
    seat: 0.39,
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
  // first morning: mist, a lean-to, a small fire
  {
    ...lads(0.02, i => (i ? log(1, 'roast') : { x: -1.7, z: -6.9, yaw: 0.25, do: 'scoop' })),
    name: 'morning',
    seconds: 5.5,
    T: [0.02, 0.045],
    day: 1,
    sky: 'fair',
    cam: [
      { at: [-16, 0.4, -17], look: [2, 1.6, 0], fov: 38 },
      { at: [-9, 1.1, -13.5], look: [0.5, 1.1, 0], fov: 36 },
    ],
  },
  {
    ...lads(3, (i, t) =>
      i
        ? log(1, 'look')
        : { x: P.chop[0] - 0.45, z: P.chop[1] + 0.85, yaw: -0.49, do: 'split', time: t + 0.5 },
    ),
    name: 'split',
    seconds: 3.2,
    T: 0.08,
    cam: [
      { at: [4.1, 0.45, -3.4], look: [5.4, 0.95, -0.6], fov: 42 },
      { at: [4.5, 0.55, -3.1], look: [5.4, 0.95, -0.6], fov: 38 },
    ],
  },
  // a log on the shoulder, the camera walks along
  {
    ...lads(5, (i, t) =>
      walk([P.logs[0] - 2, P.logs[1] - 7.6], [P.logs[0] - 9.5, P.logs[1] - 9.4], (t * 1.25 - i * 2.1 + 2.1) / 7.7, 'shoulder'),
    ),
    name: 'carry',
    seconds: 3.6,
    T: 0.1,
    cam: [
      { at: [12.6, 1.1, -3.1], look: [11.6, 1.25, 1.5], fov: 40 },
      { at: [8.2, 1.1, -4.1], look: [7.2, 1.25, 0.5], fov: 40 },
    ],
  }, // prettier-ignore
  // twelve days in eight seconds
  {
    ...lads(
      t => 1 + 12.05 * min(1, t / 7),
      (i, t) => {
        const n = floor(t * 1.9 + i * 0.5),
          k = (n * 3 + i * 2) % 5,
          [x, z] = t > 6.9 ? cab(-0.4 + i * 1.1, -3.6) : cab(-2.2 + k * 1.1, k === 4 ? -1 : -3.05);
        return { x: x + (k === 4 && t < 6.9 ? 3.5 : 0), z, yaw: t > 6.9 ? P.cabin[2] : P.cabin[2] + PI, do: t > 6.9 ? (i ? 'fold' : 'cheer') : k % 2 ? 'saw' : 'hammer' }; // prettier-ignore
      },
    ),
    name: 'cabin',
    seconds: 8,
    T: [0.08, 0.5],
    cam: [
      { at: [-1.5, 1.5, -5.5], look: [8.8, 1.4, 4.4], fov: 46 },
      { at: [8, 2.6, -8], look: [9.1, 1.5, 4.6], fov: 44 },
    ],
  },
  // hands and withies
  {
    ...lads(8, (i, t) => (i ? log(1, 'weave') : log(0, 'chat')), {
      each: (l, t) => (l.weave = { k: 0.35 + 0.5 * min(1, t / 4), at: [0.5, P.trunk[1] - 0.57] }),
    }),
    name: 'weave',
    seconds: 4,
    T: 0.57,
    cam: [
      { at: [1.45, 1.0, -1.0], look: [0.5, 0.72, 0], fov: 34 },
      { at: [1.0, 1.2, -1.75], look: [0.2, 0.95, 0.3], fov: 40 },
    ],
  },
  {
    ...lads(8.3, (i, t) =>
      i
        ? { x: on(0)[0] + 0.45, z: -14.35, yaw: 0, seat: 0, pier: true, do: t > 2.4 ? 'laugh' : 'sit' }
        : { x: on(0)[0] - 0.42, z: t > 2 ? -13.9 : -14.35, yaw: 0, seat: 0, pier: true, do: t > 2 ? 'haul' : 'fish' },
    ),
    name: 'fish',
    clouds: [0.1, 0.2],
    seconds: 5,
    T: 0.565,
    cam: [
      { at: [-9.4, 0.15, -17.2], look: [-5.1, 0.6, -14.6], fov: 40 },
      { at: [-8.2, 0.5, -17.8], look: [-5.2, 0.9, -14.8], fov: 40 },
    ],
  }, // prettier-ignore
  // off the end of the landing stage, one after the other
  {
    ...lads(9, (i, t, l) => {
      const T = t - i * 0.75,
        run = 1.5;
      return T < run
        ? { x: on(0)[0] + (i ? 0.25 : -0.25), z: -14.6 + (run - T) * 4.6, yaw: 0, do: 'stand', pier: true }
        : l.leap(i, T - run);
    }),
    name: 'dive',
    clouds: [0.1, 0.2],
    seconds: 5,
    T: 0.5,
    cam: [
      { at: [-11.5, 0.0, -18.2], look: [-5.2, 0.2, -15], fov: 48 },
      { at: [-11, 0.0, -19], look: [-5.2, -0.3, -16.5], fov: 46 },
    ],
  },
  {
    ...lads(
      t => 6 + 14 * min(1, t / 4),
      (i, t) =>
        i ? { x: P.garden[0] - 0.4, z: P.garden[1] - 2.6, yaw: PI, do: 'water' } : { x: P.garden[0] + 1.2, z: P.garden[1] + 2.4, yaw: 0.2, do: 'plant' },
    ),
    name: 'garden',
    seconds: 4,
    T: [0.1, 0.3],
    cam: [
      { at: [-12.9, 2.0, 2.0], look: [-9.3, 0.2, 5.6], fov: 42 },
      { at: [-11.9, 1.7, 1.5], look: [-9.2, 0.3, 5.6], fov: 40 },
    ],
  }, // prettier-ignore
  {
    ...lads(9.3, (i, t) =>
      i
        ? { x: P.brew[0] - 0.35, z: P.brew[1] - 0.62, yaw: 3.7, do: 'stir' }
        : walk([-2, -4.5], [P.brew[0] - 1.4, P.brew[1] - 0.6], min(1, (t * 1.2 + 2.2) / 7), t > 3.6 ? 'pour' : 'bring'),
    ),
    name: 'brew',
    seconds: 4,
    T: 0.58,
    cam: [
      { at: [5.6, 1.15, 0.6], look: [3.7, 0.95, 2.7], fov: 40 },
      { at: [5.1, 1.35, 0.2], look: [3.6, 1.05, 2.6], fov: 38 },
    ],
  }, // prettier-ignore
  // two weeks on: the first beer
  {
    ...lads(14.6, (i, t) => (t < 2.7 ? log(i, 'cheers', { time: t + 0.1, laugh: 0.3 + 0.5 * min(1, t) }) : log(i, i ? 'laugh' : 'drink', { time: 1.0 + (t - 2.7) }))), // prettier-ignore
    name: 'cheers',
    seconds: 5.5,
    T: 0.635,
    cam: [
      { at: [1.75, 1.1, -1.55], look: [0, 1.02, 0.3], fov: 38 },
      { at: [1.25, 1.12, -1.3], look: [0.02, 1.08, 0.3], fov: 36 },
    ],
  },
  // one evening, from the light on the water to the lights in the sky
  {
    ...lads(16, (i, t, l) => {
      const e = l.evening(i, t * 1.0 + 40, true);
      return log(i, t > 8.5 ? 'sit' : e.do, { laugh: t > 8.5 ? 0 : e.laugh, time: e.time });
    }),
    name: 'evening',
    seconds: 13,
    T: [0.53, 0.79],
    aurora: [0, 1.8],
    cam: [
      { at: [-2.2, 1.55, 4.6], look: [-0.5, 2.0, -8], fov: 50 },
      { at: [1.9, 1.75, 4.5], look: [-0.3, 2.9, -8], fov: 50 },
    ],
  },
  {
    ...lads(16, (i, t) => log(i, i ? 'drink' : 'sit', { time: t + 1.5 })),
    name: 'lights',
    seconds: 9,
    T: [0.8, 0.81],
    aurora: 1.8,
    cam: [
      { at: [1.4, 1.7, 5], look: [0, 3.0, -8], fov: 46 },
      { at: [3, 9, 24], look: [0, 9, -12], fov: 52 },
    ],
  },
];
