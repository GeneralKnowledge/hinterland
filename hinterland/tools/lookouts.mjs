// Where somebody could stand and see a whole town, village or city below them: node hinterland/tools/lookouts.mjs prints them, for a film or for js/visit.js.
// A place counts if it is well above what it looks at, dry, open just in front, and neither ground nor treetops reach into the view.
import '../tests/hooks.mjs';
const { sample, out, water } = await import('../js/map.js'),
  { CITIES } = await import('../js/lands.js'),
  { net } = await import('../js/roads.js'),
  set = net();
const TREE = 15,
  tall = () => (out.hue > 0.3 ? TREE * Math.min(1, out.hue * 1.3) : 0);
export function view(x, z, n) {
  // how high above it one stands, or null where something is in the way
  const top = sample(x, z);
  if (out.hue > 0.55 || out.rock > 0.8 || water(x, z) > top - 0.3) return null;
  const foot = sample(n.x, n.z) + (n.kind === 'city' ? 6 : 1.5),
    up = top - foot,
    L = Math.hypot(n.x - x, n.z - z),
    edge = n.kind === 'city' ? 240 : 45;
  if (up < 14 || Math.hypot(sample(x + 2, z) - sample(x - 2, z), sample(x, z + 2) - sample(x, z - 2)) > 2.4)
    return null; // nobody stands about on a cliff
  for (let r = 6; r < L - edge; r += r < 60 ? 6 : 16) {
    const u = r / L,
      h = sample(x + (n.x - x) * u, z + (n.z - z) * u);
    if (h + tall() * (r < 14 ? 0.6 : 1) > top + 1.7 + (foot - top - 1.7) * (r / (L - edge * 0.5)))
      return null;
  }
  return up;
}
const best = [];
for (const n of [
  ...CITIES.map(c => ({ ...c, name: c.id, kind: 'city' })),
  ...set.nodes.filter(o => o.kind === 'town'),
]) {
  const near = n.kind === 'city' ? 420 : 110,
    far = n.kind === 'city' ? 1500 : 700;
  let b = null;
  for (let a = 0; a < 6.283; a += 0.07)
    for (let d = near; d < far; d *= 1.05) {
      const x = n.x + Math.sin(a) * d,
        z = n.z + Math.cos(a) * d,
        up = view(x, z, n);
      if (up === null) continue;
      const v = (Math.min(up, d * 0.24) - 0.2 * Math.max(0, up - d * 0.34)) / Math.sqrt(d);
      if (!b || v > b.v)
        b = {
          id: n.id,
          name: n.name,
          kind: n.kind,
          x: Math.round(x),
          z: Math.round(z),
          up: Math.round(up),
          d: Math.round(d),
          v: +v.toFixed(2),
        };
    }
  if (b) best.push(b);
}
for (const b of best.sort((a, c) => c.v - a.v)) console.log(JSON.stringify(b));
