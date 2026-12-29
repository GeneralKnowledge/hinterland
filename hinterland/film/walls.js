// The walls of both cities, always from the same places, to be held against an earlier picture: from above, at a gate, from their foot, from inside.
//   node hinterland/tools/film.mjs walls look=1 raw=1 at=1 [only=hart-above,...]
// Before the wall in the direction `a` (degrees), or before a gate ('gate 0'), looking in: x to the right, z outwards, 0 where the wall stands.
const before = (city, a) => g => {
  const c = g.cities.find(c => c.name === city),
    { line } = c.rampart;
  if (typeof a === 'string') {
    const o = c.rampart.gates[+a.split(' ')[1] % c.rampart.gates.length];
    return { x: c.at.x + o.x, z: c.at.z + o.z, yaw: o.yaw };
  }
  const q = (a * Math.PI) / 180;
  let r = 330;
  while (r > 60 && line.off(r * Math.cos(q), r * Math.sin(q)) > 0) r -= 1;
  return { x: c.at.x + r * Math.cos(q), z: c.at.z + r * Math.sin(q), yaw: Math.PI / 2 - q };
};
const still = (name, city, a, at, look, fov = 50, T = 0.3) => ({
  name,
  seconds: 1,
  T,
  day: 3,
  sky: 'clear',
  from: before(city, a),
  hand: 0,
  stop: 11,
  cam: [
    { at, look, fov },
    { at, look, fov },
  ],
});
// About a piece of the wall as it is in this world, seen from (x, y, z) before its middle. pick: which one.
const at = (name, city, pick, cam, look, fov = 60, T = 0.3) => ({
  ...still(name, city, 0, cam, look, fov, T),
  from: g => {
    const c = g.cities.find(c => c.name === city);
    if (!c.rampart.w) c.rampart.look(true);
    const { w, stairs } = c.rampart,
      p =
        w.parts
          .filter(p => pick(p, stairs))
          .sort((a, b) => b.mends.length + b.props - a.mends.length - a.props)[0] ?? w.parts[0],
      s = w.line.sides[p.side];
    return { x: c.at.x + p.x, z: c.at.z + p.z, yaw: Math.atan2(s.nx, s.nz) };
  },
});
const wet = p => p.holes.some(h => h.kind === 'water');
export const shots = [
  still('hart-gate2', 'hartholm', 'gate 1', [-20, 14, 60], [0, 6, 0], 60),
  still('hart-gate-in', 'hartholm', 'gate 0', [2, 1.7, -40], [0, 7, 0], 60),
  still('meri-gate2', 'meridian', 'gate 1', [16, 5, 50], [0, 9, 0], 62),
  at('hart-water', 'hartholm', wet, [-10, 3, 24], [2, 1, 0]),
  at('hart-water-in', 'hartholm', wet, [6, 6, -20], [0, 0, 0]),
  at('meri-water', 'meridian', wet, [-14, 3, 28], [2, 0, 0], 65),
  at('hart-hill', 'hartholm', p => Math.abs(p.g1 - p.g0) > 5, [-24, 8, 60], [0, 2, 0]),
  still('hart-above', 'hartholm', 45, [0, 260, 250], [0, 0, -190], 62),
  still('hart-steep-above', 'hartholm', 315, [0, 90, 190], [0, 0, -40], 60),
  still('hart-gate', 'hartholm', 'gate 0', [14, 3, 62], [0, 10, 0], 60),
  still('hart-foot', 'hartholm', 200, [-26, 1.7, 30], [14, 6, 0], 60),
  still('hart-steep', 'hartholm', 318, [-40, -4, 60], [10, 4, 0], 55),
  still('hart-inside', 'hartholm', 45, [0, 1.7, -4], [40, 5, 3], 65),
  still('hart-night', 'hartholm', 200, [-26, 1.7, 30], [14, 6, 0], 60, 0.86),
  at('hart-mended', 'hartholm', p => p.easy > 0.5, [-12, 2, 24], [2, 4, 0]),
  at('hart-top', 'hartholm', p => p.easy > 0.5 && p.gate === null, [-9, 12, -9], [10, 7, 0], 65),
  at('hart-stairs', 'hartholm', (p, s) => s.has(p.i), [6, 11, -17], [-2, 3, -2], 65),
  still('meri-above', 'meridian', 45, [0, 260, 250], [0, 0, -190], 62),
  still('meri-gate', 'meridian', 'gate 0', [14, 3, 62], [0, 10, 0], 60),
  still('meri-foot', 'meridian', 200, [-26, 1.7, 30], [14, 6, 0], 60),
  still('meri-steep', 'meridian', 30, [-40, 6, 60], [10, 4, 0], 55),
  still('meri-inside', 'meridian', 45, [0, 1.7, -6], [40, 5, -2], 65),
  at('meri-mended', 'meridian', p => p.easy > 0.5, [-12, 2, 24], [2, 4, 0]),
  at('meri-stairs', 'meridian', (p, s) => s.has(p.i), [4, 2.2, -14], [-2, 4, -2], 65),
];
