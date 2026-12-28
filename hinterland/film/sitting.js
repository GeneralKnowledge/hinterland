// People who sit: round the fire of a homestead, before a fisherman's house, in a boat, before the steps of Meridian. For looking at after a change to
// base/seat.js or to anything there is to sit on.
import { move } from '../js/director.js';
import { sites } from '../js/steading.js';
import { byLake } from '../js/lone.js';
import { CITIES } from '../js/lands.js';

const sat = (name, T, from, more = {}, fits = o => o.seat) => ({
  name,
  T,
  day: 5,
  sky: 'fair',
  seconds: 2,
  ease: 'even',
  stop: 8,
  from,
  cast: { one: (g, d) => d.near(fits) },
  cam: move.orbit({ on: 'one', part: 'hands', size: 'full', side: 60, by: -100, rise: 8, fov: 30 }),
  ...more,
});
const by = (o, x, z) => ({ x: o.x + x, z: o.z + z, yaw: 0 }),
  fisher = () => byLake().find(o => o.kind === 'fish');
export const shots = [
  sat('green', 0.69, () => by(sites[0], 0, 4)),
  sat(
    'ground',
    0.69,
    () => by(sites[0], 0, 4),
    {},
    o => o.act === 'sit-ground-idle',
  ),
  sat('hut', 0.36, () => by(fisher(), 3, 3)),
  // whoever rows out first thing
  sat(
    'boat',
    0.17,
    () => by(fisher(), 0, -20),
    {},
    o => o.rides,
  ),
  sat('throne', 0.2, () =>
    by(
      CITIES.find(c => c.id === 'meridian'),
      26,
      26,
    ),
  ),
];
