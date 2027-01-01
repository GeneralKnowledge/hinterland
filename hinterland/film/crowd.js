// The packed street of the arena (js/throngs.js), from above and from among them: how a crowd goes through itself.
//   node hinterland/tools/film.mjs crowd out=/tmp/crowd
const shot = (name, u, v, cam, more) => ({
  name,
  seconds: 6,
  T: 0.36,
  sky: 'clear',
  grade: 'plain',
  stop: 11,
  hand: 0.1,
  ease: 'even',
  play: true,
  from(g) {
    if (g.arena.bout !== 'street') g.arena.start('street');
    const [x, z] = g.arena.throng.at(u, v),
      [X, Z] = g.arena.throng.at(u + 1, v);
    return { x, z, yaw: Math.atan2(x - X, z - Z) };
  },
  cam,
  ...more,
});
export const shots = [
  shot('above', -12, 0, [
    { at: [0, 13, 6], look: [0, 0, -7], fov: 40 },
    { at: [0, 13, 1], look: [0, 0, -12], fov: 40 },
  ]),
  shot('among', -18, 0.6, [
    { at: [0, 1.75, 0], look: [0, 1.5, -9], fov: 46 },
    { at: [0.3, 1.75, -4], look: [0, 1.5, -13], fov: 46 },
  ]),
];
export const cut = { in: 0.2, out: 0.3 };
