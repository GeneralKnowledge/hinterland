// The settlements outside the gates of both cities, always from the same places.
//   node hinterland/tools/film.mjs outside look=1 raw=1 at=1 [only=hart-above,...]
import { CITIES } from '../js/lands.js';
import { shiresNear } from 'weald/js/shire.js';

// Seen from (x, y, z) before the first of a kind that is there, whichever way it faces: its front looks to -z of its own frame.
const at = (name, city, kind, cam, look, fov = 55, T = 0.3, pick = 0, state) => ({
  name,
  seconds: 1,
  T,
  day: 3,
  sky: 'clear',
  hand: 0,
  stop: 11,
  from: g => {
    const c = CITIES.find(c => c.id === city);
    if (state) g.edge.outside.set(city, state);
    const l = g.edge.outside.town(c, true).things.filter(o => o.kind === kind),
      o = l[Math.min(pick, l.length - 1)] ?? { x: 290, z: 0, yaw: 0 };
    return { x: c.x + o.x, z: c.z + o.z, yaw: o.yaw + Math.PI };
  },
  cam: [
    { at: cam, look, fov },
    { at: cam, look, fov },
  ],
});
const BIG = { many: 620, years: 45 }; // what it may come to when nobody minds
// The wood round a village of the forest.
const village = (name, x, z, cam, look, fov = 60) => ({ ...at(name, 'hartholm', 'hut', cam, look, fov), from: () => ({ x, z, yaw: 0 }) }); // prettier-ignore
// What stops at the edge of a village, before the n-th thing that is there; villages by how many have stopped, most first.
const fringe = (name, x, z, which, n, cam, look, fov = 60) => ({
  ...at(name, 'hartholm', 'hut', cam, look, fov),
  from: g => {
    const l = shiresNear(x, z, 3000)
        .flatMap(o =>
          o.places.filter(p => g.roads.trade.s.nodes['wood:' + p.id] && p.folk && p.sort !== 'machine'),
        )
        .map(h => ({ ...h, plots: h.homes }))
        .map(h => ({
          id: `by ${h.id}`,
          x: h.x,
          z: h.z,
          h: {
            ...h,
            world: {
              s: {
                places: {
                  [h.id]: { houses: h.plots.length, folk: h.folk, huts: 2 },
                },
              },
            },
          },
        })) // prettier-ignore
        .map(c => ({ c, t: g.edge.outside.town(c, true) }))
        .sort((a, b) => b.t.things.length - a.t.things.length),
      { c, t } = l[which],
      o = (n < 0 ? t.state.had[0] : t.things[n]) ?? { x: 45, z: 0, yaw: 0 };
    console.log('SHOT', name, c.h.name, c.h.sort, c.h.plots.length, t.things.map(o => o.kind).join(' '));
    g.roads.trade.s.nodes['wood:' + c.h.id].huts = 2; // two families without a house
    g.edge.outside.clear();
    return { x: c.x + o.x, z: c.z + o.z, yaw: o.yaw + Math.PI };
  },
});
export const shots = [
  fringe('edge-a', -800, 4640, 0, 0, [0, 16, 30], [0, 0, -4]),
  fringe('edge-b', -800, 4640, 1, 0, [0, 16, 30], [0, 0, -4]),
  fringe('edge-e', -800, 4640, 1, -1, [-9, 5, 15], [1, 0.5, 0]),
  fringe('edge-f', -800, 4640, 0, -1, [8, 5, 15], [0, 0.5, 0]),
  fringe('edge-c', -800, 4640, 2, 1, [6, 2.2, 10], [0, 1, 0]),
  fringe('edge-d', -800, 4640, 0, 0, [4, 1.9, 9], [0, 1, 0]),
  village('birchholt', -800, 4640, [0, 70, 150], [0, 0, 20]),
  at('hart-wood', 'hartholm', 'hut', [16, 2.2, -14], [40, 3, -40], 65, 0.3, 14),
  at('hart-stumps', 'hartholm', 'hut', [26, 2.4, -34], [48, 0.4, -50], 60, 0.3, 14),
  at('hart-above', 'hartholm', 'wagons', [0, 42, 62], [0, 0, 4], 60),
  at('hart-wagons', 'hartholm', 'wagons', [-13, 2.6, 15], [2, 1, 0]),
  at('hart-road', 'hartholm', 'stall', [6, 2, 8], [-14, 1, -3], 62, 0.3, 3),
  at('hart-stall', 'hartholm', 'stall', [1.6, 1.7, 5.5], [0, 1.1, 0]),
  at('hart-huts', 'hartholm', 'hut', [3, 1.9, 7], [0, 1, 0]),
  at('hart-huts2', 'hartholm', 'hut', [-4, 2.1, 9], [0, 1, 0], 60, 0.3, 14),
  at('hart-ale', 'hartholm', 'ale', [4, 2, 7], [0, 1.2, 0]),
  at('hart-shelter', 'hartholm', 'shelter', [-6, 2.2, 9], [0, 1.2, 0]),
  at('hart-wash', 'hartholm', 'wash', [3, 2, 6], [0, 0.8, 0]),
  at('hart-fire', 'hartholm', 'fire', [6, 3, 8], [0, 0.8, 0]),
  at('meri-above', 'meridian', 'wagons', [0, 42, 62], [0, 0, 4], 60),
  at('meri-wagons', 'meridian', 'wagons', [-13, 2.6, 15], [2, 1, 0]),
  at('meri-road', 'meridian', 'stall', [7, 2.6, 10], [-12, 1, -2], 62, 0.3, 3),
  at('big-hart-above', 'hartholm', 'wagons', [0, 70, 90], [0, 0, 0], 62, 0.3, 0, BIG),
  at('big-hart-lane', 'hartholm', 'fire', [0, 1.8, 6], [0, 2, -6], 65, 0.3, 4, BIG),
  at('big-hart-road', 'hartholm', 'stall', [-5, 2.2, 9], [0, 2, 0], 65, 0.3, 6, BIG),
  at('big-meri-above', 'meridian', 'wagons', [0, 70, 90], [0, 0, 0], 62, 0.3, 0, BIG),
  at('big-meri-lane', 'meridian', 'fire', [0, 1.8, 6], [0, 2, -6], 65, 0.3, 3, BIG),
];
