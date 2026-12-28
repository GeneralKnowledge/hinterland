// The people from close by: their faces, their hands and how they walk. For looking at after a change to any of these.
import { at, move } from '../js/director.js';

const market = {
    T: 0.42,
    day: 5,
    from: at('cities', 'Meridian, the market'),
    ease: 'even',
    hand: 0.5,
    stop: 2.8,
  },
  lake = { T: 0.565, sky: 'fair', from: { x: 96, z: 2338, yaw: 0 }, ease: 'even', hand: 0.4, stop: 4 };
export const shots = [
  {
    ...market,
    name: 'face',
    seconds: 3,
    cast: { one: (g, d) => d.near() },
    cam: move.push({ on: 'one', part: 'face', size: 'chest', side: 28, rise: 2, fov: 20 }),
  },
  {
    ...market,
    name: 'hands',
    seconds: 3,
    cast: { one: (g, d) => d.near() },
    cam: move.orbit({ on: 'one', part: 'hands', size: 'close', side: -40, by: 30, rise: 4, fov: 22 }),
  },
  {
    ...market,
    name: 'crowd',
    seconds: 4,
    cast: { one: (g, d) => d.near() },
    cam: move.orbit({ on: 'one', part: 'chest', size: 'full', side: 10, by: 50, rise: 5, fov: 34 }),
  },
  {
    ...lake,
    name: 'stroll',
    seconds: 5,
    walk: [
      [4, 0],
      [-8, 0],
    ],
    pace: 2.1,
    cam: move.track({ on: 'hero', size: 'full', part: 'hands', side: 84, drift: 14, rise: 2, fov: 26 }),
  },
  {
    // up a slope that is not even
    ...lake,
    name: 'hill',
    seconds: 4.5,
    from: { x: -100, z: 1675, yaw: 0 },
    walk: [
      [2, 0],
      [-10, 0],
    ],
    pace: 2.1,
    cam: move.track({ on: 'hero', size: 'full', part: 'hands', side: 84, drift: 14, rise: 2, fov: 26 }),
  },
  {
    // across hollows and humps
    ...lake,
    name: 'humps',
    seconds: 4.5,
    from: { x: 75, z: 1850, yaw: 0 },
    walk: [
      [2, 0],
      [-10, 0],
    ],
    pace: 2.1,
    cam: move.track({ on: 'hero', size: 'full', part: 'hands', side: 84, drift: 14, rise: 2, fov: 26 }),
  },
  {
    ...lake,
    name: 'hero',
    seconds: 3,
    who: true,
    cam: move.orbit({ on: 'hero', part: 'face', size: 'chest', side: 12, by: 40, rise: 2, fov: 22 }),
  },
];
