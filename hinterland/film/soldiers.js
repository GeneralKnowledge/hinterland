// Soldiers in the arena's street (js/throngs.js): a triumph, a show of force, and a search from door to door.
//   node hinterland/tools/film.mjs soldiers out=/tmp/soldiers live=1
// second: how far into it the shot begins
const shot = (name, bout, second, seconds, [u, v], cam, more) => ({
  name,
  seconds,
  T: 0.36,
  sky: 'clear',
  grade: 'plain',
  stop: 11,
  hand: 0.15,
  ease: 'even',
  play: true,
  from(g) {
    if (g.arena.bout !== bout) g.arena.start(bout);
    const { throng } = g.arena,
      event = more?.door && throng.raided.search.events.find(e => e.type === more.door),
      to = (event ? event.t - 1.5 : second) - 6,
      now = () => throng.raided?.t ?? throng.t;
    // what went before has to have happened, or nobody would stand where they do
    while (now() < to) g.arena.update(1 / 12, { day: g.st.T, playing: true });
    if (more?.door) {
      // before the house where that happens, with the camera looking at its door
      const h = throng.raided.search.homes.find(h => h.id === event.house);
      return { x: h.x + h.ox * 5.2 - h.oz * 2.2, z: h.z + h.oz * 5.2 + h.ox * 2.2, yaw: Math.atan2(h.ox * 5.2 - h.oz * 2.2, h.oz * 5.2 + h.ox * 2.2) }; // prettier-ignore
    }
    if (more?.falls) {
      // until somebody is down there, and then beside them
      let w;
      for (let i = 0; i < 900 && !w; i++) {
        g.arena.update(1 / 30, { day: g.st.T, playing: true });
        w = g.arena.people.makeway.hits.find(w => (more.falls === 'pulls' ? w.hit?.pulls : w.hit?.pushed));
      }
      const [X, Z] = throng.at(u, 0),
        [X1, Z1] = throng.at(u + 1, 0);
      return { x: w.at.x, z: w.at.z, yaw: Math.atan2(X - X1, Z - Z1) };
    }
    const [x, z] = throng.at(u, v),
      [X, Z] = throng.at(u + 1, v);
    return { x, z, yaw: Math.atan2(x - X, z - Z) };
  },
  cam,
  ...more,
});
export const shots = [
  shot(
    'triumph',
    'march',
    46,
    6,
    [6, -0.4],
    [
      { at: [0, 2.3, 0], look: [0, 1.6, 9], fov: 46 },
      { at: [0, 2.6, -2.5], look: [0, 1.5, 7], fov: 46 },
    ],
  ),
  shot(
    'above',
    'march',
    48,
    5,
    [4, 0],
    [
      { at: [1, 9, -9], look: [0, 0, 5], fov: 46 },
      { at: [1, 10, -4], look: [0, 0, 10], fov: 46 },
    ],
  ),
  shot(
    'pulled',
    'force',
    38,
    7,
    [0, 0],
    [
      { at: [1.1, 2.4, -3.6], look: [0.2, 0.7, 0.4], fov: 50 },
      { at: [1.2, 2.3, -3.1], look: [0.2, 0.5, 0.4], fov: 46 },
    ],
    { falls: 'pulls' },
  ),
  shot(
    'trodden',
    'force',
    43,
    8,
    [-9, 1.4],
    [
      { at: [2.7, 2.7, -3.4], look: [0, 0.4, 0.4], fov: 46 },
      { at: [2.8, 2.6, -2.6], look: [0, 0.3, 0.3], fov: 42 },
    ],
    { falls: true },
  ),
  shot(
    'search',
    'raid',
    60,
    6,
    [-24, -1],
    [
      { at: [0, 6, 0], look: [0, 0, -14], fov: 48 },
      { at: [0, 5, -4], look: [0, 0, -18], fov: 48 },
    ],
  ),
  shot(
    'door',
    'raid',
    76,
    10,
    [0, 0],
    [
      { at: [0, 2, 0.3], look: [0, 1, -5], fov: 48 },
      { at: [0, 2, -0.3], look: [0, 1, -5], fov: 48 },
    ],
    { door: 'killed' },
  ),
];
export const cut = { in: 0.2, out: 0.3 };
