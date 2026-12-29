// Behind the door of the seat of the throne, in the middle of each city (js/city.js builds the outside): a hall two storeys high with the throne at the far
// end, the guard and the kitchen on one side of it, prayer, counsel and the treasure behind counsel on the other, and at the back, past the throne, where whoever
// rules lives. A master mason planned it, so the rooms are written down here; what stands in them is up to base/household.js, and to who lives there.
// The two cities share the mason's idea and not the building: one is the other way round, and no wall stands in the same place.
import { finish } from 'base/chambers.js';
import { STONE } from 'base/homes.js';
import { hash } from 'base/random.js';

export const TOWER = 34, // how wide the lowest tier of it is
  FLOOR = 2.34, // how high its floor lies over the ground of the city
  DOOR = { wide: 1.7, high: 2.6 },
  STEPS = 11; // up to the door
const THICK = 1.2,
  X = TOWER / 2 - THICK,
  BACK = -9;
export function palace(k, turned = false) {
  const by = (i, w) => (hash(k, i, 2047) - 0.5) * w,
    s = turned ? -1 : 1,
    a = 8 + by(1, 0.5), // half the width of the hall
    z0 = by(2, 1), // behind the throne
    [g, l, p, c] = [9 + by(3, 1.6), -3.6 + by(4, 1.2), 10 + by(5, 1.4), 3 + by(6, 1.4)],
    kitchen = 1.4 + by(7, 1),
    guests = -2.4 + by(8, 0.8),
    m = 1.2 + by(9, 1.6),
    n = -4.2 + by(10, 0.8),
    box = (use, x0, x1, z0, z1, high = 3.3) => ({ use, high, pts: s > 0 ? [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] : [[-x1, z0], [-x0, z0], [-x0, z1], [-x1, z1]] }), // prettier-ignore
    parts = [
      box('throne', -a, a, z0, X, 7.5),
      box('guard', -X, -a, g, X),
      box('kitchen', -X, -a, kitchen, g),
      box('store', -X, -a, l, kitchen),
      box('servants', -X, -a, BACK, l),
      box('chapel', a, X, p, X),
      box('council', a, X, c, p),
      box('treasury', a, X, guests, c),
      box('guests', a, X, BACK, guests),
      box('chamber', -a, m, BACK, z0),
      box('study', m, a, n, z0),
      box('children', m, a, BACK, n),
    ],
    // a door in a wall that runs along x (at z) or along z (at x): out of a, into b. to: which way b lies
    door = (a, b, x, z, to, o = {}) => ({ x: s * x, z, wide: 1.06, high: 2, yaw: to[0] ? (s * to[0] * Math.PI) / 2 : to[1] > 0 ? 0 : Math.PI, a, b, leaf: true, ...o }), // prettier-ignore
    doors = [
      door(0, 1, -a, g + 1.6, [-1, 0], { wide: 1.2, leaf: false }),
      door(0, 2, -a, kitchen + 1.5, [-1, 0], { wide: 1.2, leaf: false }),
      door(2, 3, -X + 5.6 + by(11, 1), kitchen, [0, -1]),
      door(3, 4, -X + 1.7 + by(12, 0.6), l, [0, -1]),
      door(0, 5, a, p + 3 + by(13, 1), [1, 0], { wide: 1.2, high: 2.2 }),
      door(0, 6, a, c + 2 + by(14, 1), [1, 0], { wide: 1.2, high: 2.2 }),
      door(6, 7, X - 1.8 + by(15, 0.8), c, [0, -1]),
      door(10, 8, a, n + 0.9, [1, 0]),
      door(0, 9, -a + 1.7 + by(16, 0.8), z0, [0, -1]),
      door(0, 10, a - 1.6 + by(17, 0.6), z0, [0, -1]),
      door(9, 11, m, BACK + 2.4 + by(18, 1.2), [1, 0]),
    ],
    line = (x0, z0, x1, z1) => [s * x0, z0, s * x1, z1],
    cuts = [
      ...[-a, a, m].map(x => line(x, BACK - 1, x, X + 1)),
      ...[z0, g, kitchen, l, p, c, guests, n].map(z => line(-X - 1, z, X + 1, z)),
    ],
    pillar = a * 0.53,
    room = {
      pts: [[-X, BACK], [X, BACK], [X, X], [-X, X]],
      high: 7.5,
      door: { x: 0, z: X, ...DOOR },
      windows: [-1, 1].map(e => ({ x: e * 6.8, z: X, wide: 1.5, sill: 4.8, tall: 2.2 })),
      posts: [-1, 1].flatMap(e => [0.24, 0.52, 0.8].map(t => [e * pillar, z0 + (X - z0) * t, 0.42])),
      pillars: true,
      floor: STONE,
    }; // prettier-ignore
  // the throne where everybody who comes in looks at it, and the tables down both sides, as straight as those who carry them in every feast leave them
  parts[0].place = [
    { kind: 'throne', x: 0, z: z0 + 1.06, yaw: Math.PI },
    ...[-1, 1].map(e => ({ kind: 'candles', x: e * 2.6, z: z0 + 0.5, yaw: Math.PI })),
    ...[0, 1, 2, 3].filter(i => i !== Math.floor(4.6 * hash(k, 30, 2047))).map(i => ({ kind: 'trestle', x: (i & 1 ? 1 : -1) * (2.45 + by(31 + i, 0.24)), z: X - (i > 1 ? 7.6 : 3.9) + by(35 + i, 0.6), yaw: Math.PI / 2 + by(39 + i, 0.09) })),
  ]; // prettier-ignore
  parts[6].place = [
    { kind: 'trestle', x: s * ((a + X) / 2 + by(43, 0.3)), z: (c + p) / 2 + by(44, 0.3), yaw: by(45, 0.12) },
  ]; // where counsel is taken
  room.parts = finish(room, parts, doors, cuts);
  return {
    room,
    thick: THICK,
    // what is left of the tower behind the last wall
    rest: [[-TOWER / 2, -TOWER / 2, TOWER / 2, BACK - THICK + 0.1, 16]],
  };
}
