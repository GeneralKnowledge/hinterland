// What the camera can do, one shot of each kind: for judging it, and to copy from.
import { at, move } from '../js/director.js';

export const shots = [
  {
    // A bird comes down over the land to the walls of Meridian and goes in through the gate.
    name: 'gate',
    seconds: 6,
    T: 0.055,
    sky: 'fair',
    from: at('cities', 'Meridian, before the gate'),
    ease: 'even',
    hand: 0.6,
    stop: 8,
    grade: 'gold',
    cam: [
      { t: 0, at: [-90, 62, 250], look: [2, 12, -60], fov: 46, roll: 0.1 },
      { t: 0.45, at: [-8, 22, 92], look: [6, 6, -50], fov: 48, roll: 0.03 },
      { t: 0.72, at: [7.6, 5, 8], look: [6.6, 3.4, -60], fov: 50 },
      { t: 1, at: [6, 2.2, -62], look: [4.6, 5, -110], fov: 50 },
    ],
  },
  {
    // Beside a man by the lake, grass going by close to the lens.
    name: 'walk',
    seconds: 4.5,
    T: 0.565,
    sky: 'fair',
    from: { x: 96, z: 2338, yaw: 0 },
    walk: [
      [4, 0],
      [-12, 0],
    ],
    ease: 'even',
    hand: 0.7,
    stop: 2,
    grade: 'gold',
    cam: move.track({
      on: 'hero',
      size: 'full',
      part: 'hands',
      side: 74,
      drift: 24,
      rise: 0,
      fov: 24,
      frame: [0.3, -0.05],
    }),
  },
  {
    // In the market: over somebody's shoulder, and focus goes to the crowd behind them.
    name: 'market',
    seconds: 4,
    T: 0.42,
    day: 5,
    from: at('cities', 'Meridian, the market'),
    cast: { one: (g, d) => d.near() },
    ease: 'even',
    hand: 0.8,
    stop: 1.4,
    pull: [0.35, 0.65],
    cam: [
      { on: 'one', part: 'face', size: 'waist', side: 158, rise: 2, fov: 20, frame: [0.42, 0.15] },
      { on: 'one', part: 'face', size: 'chest', side: 146, rise: 2, fov: 20, frame: [0.5, 0.15], focus: 24 },
    ],
  },
  {
    // From behind somebody up into the air, until the fall fills the picture.
    name: 'fall',
    seconds: 5,
    T: 0.14,
    from: at('vale', 'great fall'),
    who: true,
    ease: 'even',
    hand: 0.4,
    stop: 4,
    cam: [
      { on: 'hero', part: 'chest', size: 'waist', side: 196, rise: 2, fov: 34, frame: [-0.3, -0.1] },
      { on: 'hero', part: 'chest', size: 16, side: 178, rise: 22, fov: 44, frame: [0, -0.55] },
    ],
  },
  {
    // A fire by the lake at night, and somebody standing at it.
    name: 'fire',
    seconds: 4.5,
    T: 0.8,
    day: 5,
    sky: 'clear',
    from: { x: 96, z: 2341, yaw: 0 },
    who: true,
    ease: 'even',
    stop: 1.6,
    grade: 'night',
    warm: 60,
    bright: 1.5,
    set(g) {
      g.st.bag.wood = 3;
      g.craft.plans()[0].act();
    },
    cam: move.push({
      on: 'hero',
      part: 'hands',
      size: 3.4,
      by: 0.62,
      side: 160,
      rise: 1,
      fov: 28,
      frame: [0.3, 0],
    }),
  },
  {
    // The sun goes down over the lake, the stars come out, and the northern lights.
    name: 'night',
    seconds: 6,
    T: [0.612, 0.765],
    day: 2,
    sky: 'clear',
    aurora: [0, 1],
    bright: 1.25,
    from: { x: 90, z: 2340, yaw: 0 },
    ease: 'even',
    stop: 8,
    hand: 0,
    grade: 'night',
    cam: [
      { at: [-3, 1.6, 6], look: [0, 6, -40], fov: 50 },
      { at: [3, 2.2, 8], look: [0, 10, -40], fov: 50 },
    ],
  },
];
export const cut = { fade: { fire: 0.5, night: 0.7 }, in: 0.6, out: 1 };
