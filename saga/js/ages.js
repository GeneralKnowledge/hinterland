// The first part of the film: from a bare sea to a green island and down into the valley where people will live. Rows of what the camera and the time do:
// [second, when (birth.js), x, y, z of the eye, x, y, z of what it looks at, opening in degrees, how high the sun stands, from which side, brightness, ash, clouds]
import { curve } from 'megacity/js/film.js';
import { toIsland } from './site.js';
import { lerp, smooth } from 'base/random.js';

const V = [-1500, -1900]; // the first volcano
export const LIFT = 7.5; // what is 0 in the valley of the towns lies so high over the first sea
const down = (x, y, z, X, Y, Z) => {
  const [a, b] = toIsland(x, z),
    [c, d] = toIsland(X, Z);
  return [a, y + LIFT, b, c, Y + LIFT, d];
};
// where the film of the towns begins: the same spot, seen from the same place
export const ARRIVES = { eye: [-160, 640, 1010], at: [-20, 0, 60], fov: 40 };
const SHOTS = [
  {
    name: 'sea',
    seconds: 7,
    keys: [
      [0, 0, 4200, 26, 9800, -1200, 150, -1900, 34, 0.055, 3.75, 1.5, 0, 0.7],
      [7, 0.02, 3800, 46, 8300, -1400, 190, -1900, 34, 0.075, 3.75, 1.5, 0, 0.7],
    ],
    say: [[1.2, 5.6, 'First there is only water']],
  },
  {
    name: 'fire',
    seconds: 10,
    keys: [
      [0, 0.024, 700, 40, 1500, -1500, 300, -1900, 44, 0.09, 3.75, 1.35, 0.05, 0.5],
      [4.5, 0.16, 300, 150, 900, -1500, 420, -1900, 48, 0.05, 3.8, 1.6, 0.3, 0.4],
      [10, 0.27, 2900, 760, 4300, -1500, 500, -1900, 44, -0.05, 3.9, 2.2, 0.45, 0.3],
    ],
    say: [[1, 6, 'Then the floor of the sea splits open']],
  },
  {
    name: 'grows',
    seconds: 12,
    keys: [
      [0, 0.3, 15500, 3400, 11800, -600, 500, -1500, 36, -0.12, 3.9, 2.6, 0.4, 0.15],
      [5, 0.62, 14200, 5200, 15200, -200, 300, -600, 38, -0.12, 4.0, 2.6, 0.4, 0.15],
      [12, 0.98, 6500, 7600, 22500, 0, 0, 0, 40, 0.1, 4.1, 1.35, 0.3, 0.2],
    ],
    say: [[1, 8, 'Layer upon layer, for six hundred thousand years']],
  },
  {
    name: 'rain',
    seconds: 19,
    keys: [
      [0, 1.0, 3000, 8600, 24500, 0, 0, 0, 38, 0.32, 4.2, 1.05, 0.12, 0.5],
      [6, 1.22, -10500, 7600, 20800, -500, 0, 300, 37, 0.55, 4.5, 1, 0, 0.8],
      [13, 1.62, -15200, 5200, 10800, 200, 100, 600, 36, 0.7, 5.0, 1, 0, 0.75],
      [19, 1.97, -9800, 3300, 13200, 300, 0, 900, 36, 0.62, 5.5, 1, 0, 0.5],
    ],
    say: [
      [0.8, 5.5, 'The fires go out. It begins to rain'],
      [6.4, 11.5, 'Water finds the easiest way down, and cuts it deeper'],
      [12.4, 17.8, 'Where the rivers bring soil, something green takes hold'],
    ],
  },
  {
    name: 'valley',
    seconds: 9,
    keys: [
      [0, 1.97, -5200, 2500, 12800, 250, 60, 1500, 36, 0.6, 5.6, 1, 0, 0.35],
      [5, 2, ...down(1900, 1050, 1900, 120, 40, 60), 38, 0.62, 5.7, 1, 0, 0.12],
      [9, 2, ...down(...ARRIVES.eye, ...ARRIVES.at), ARRIVES.fov, 0.66, 5.8, 1, 0, 0],
    ],
    say: [[2.5, 8, 'Five million years later, at the mouth of one of those rivers, somebody comes ashore']],
  },
];
// Later, when people live on it: all of the island at dusk, with the lights of whoever has settled there by then (spread.js).
const DUSK = {
  name: 'spread',
  seconds: 11,
  air: 420000,
  keys: [
    [0, 2, 1500, 5200, 15500, 300, 0, 1500, 38, 0.16, 5.15, 1.15, 0, 0.2],
    [5.5, 2, -5200, 9800, 18500, 200, 0, 700, 39, 0.04, 5.2, 2.1, 0, 0.18],
    [11, 2, -9500, 9400, 15800, 200, 0, 300, 39, -0.02, 5.25, 3.2, 0, 0.15],
  ],
};
export class Ages {
  constructor(birth) {
    this.birth = birth;
    this.shots = [...SHOTS, DUSK].map(s => ({
      ...s,
      at: s.keys[0].slice(1).map((_, i) =>
        curve(
          s.keys.map(k => k[0]),
          s.keys.map(k => k[i + 1]),
        ),
      ),
    }));
  }
  // One picture: the shot, the second in it, and a clock of its own for waves and smoke.
  draw(shot, t, clock, target, w, h) {
    const { birth } = this,
      [when, x, y, z, X, Y, Z, fov, high, side, exposure, ash, cloud] = shot.at.map(f => f(min(t, shot.seconds))),
      // held upright there is less room at the sides
      wide = w < h ? lerp(1, 1.5, smooth(1, 0.5, w / h)) : 1;
    birth.set(when);
    birth.light({ high, side, exposure, ash, cloud, air: shot.air ?? 115000 });
    // a hand holds it
    const k = 0.0012 * Math.hypot(X - x, Y - y, Z - z);
    birth.look([x, y, z], [X + k * Math.sin(clock * 0.7), Y + k * Math.sin(clock * 0.53 + 1), Z + k * Math.cos(clock * 0.61)], fov * wide); // prettier-ignore
    birth.draw(target, w, h, clock);
    return { when, age: birth.age };
  }
}
const { min } = Math;
