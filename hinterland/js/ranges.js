// Where wild horses could live (base/horses.js): open grass, level enough to run on, out of sight of every house and off the roads, with water within a morning's
// walk. Only where. roads.js asks once, when it knows where everybody lives.
import { shares, ERG, ASHLAR, CITIES } from './lands.js';
import { sample, out, water } from './map.js';

const { hypot, abs, cos, sin, min, max } = Math,
  STEP = 110,
  WIDE = 850, // how far a herd goes in its days
  APART = 1500, // one herd's grass from another's
  MANY = 3,
  SPOTS = 6;
const D = (a, b) => hypot(a[0] - b[0], a[1] - b[1]);

// Level grass without trees r metres round about.
export function open(x, z, r = 45) {
  const h = sample(x, z);
  if (out.hue > 0.15 || out.rock > 0.12 || water(x, z) > h - 0.4) return false;
  for (const e of [r * 0.45, r])
    for (let k = 0; k < 8; k++) {
      const X = x + e * cos(k * 0.785 + e),
        Z = z + e * sin(k * 0.785 + e),
        y = sample(X, Z);
      if (abs(y - h) > e * 0.17 || out.hue > 0.3 || out.rock > 0.3 || water(X, Z) > y - 0.3) return false;
    }
  return true;
}
// The nearest shore, with room to stand: [x, z], or null.
function shore(x, z) {
  for (let r = 30; r < 700; r += 30)
    for (let k = 0; k < 20; k++) {
      const c = cos(k * 0.314 + r),
        s = sin(k * 0.314 + r);
      if (water(x + c * r, z + s * r) < sample(x + c * r, z + s * r) + 0.1) continue;
      for (let e = r - 6; e > r - 36; e -= 5) {
        const y = sample(x + c * e, z + s * e);
        if (water(x + c * e, z + s * e) < y - 0.25)
          return [Math.round(x + c * (e - 4)), Math.round(z + s * (e - 4))];
      }
      return null;
    }
  return null;
}
// nodes: every place, ways: the roads as [[x, z] ...]. Gives [{ spots: [[x, z] ...], water: [x, z] }], as many herds as there is room for.
export function ranges(nodes, ways) {
  const xs = nodes.map(n => n.x),
    zs = nodes.map(n => n.z),
    l = [],
    old = nodes.filter(n => n.kind !== 'farm');
  for (let x = min(...xs) - 600; x < max(...xs) + 600; x += STEP)
    for (let z = min(...zs) - 1500; z < max(...zs) + 1100; z += STEP) {
      const w = shares(x, z);
      if (w[ERG] > 0.3 || w[ASHLAR] > 0.75) continue; // sand
      let near = 1e9;
      for (const n of nodes) near = min(near, hypot(n.x - x, n.z - z) - (n.kind === 'city' ? 260 : 0));
      if (near < 270 || near > 2400 || CITIES.some(c => hypot(c.x - x, c.z - z) < 560)) continue;
      const q = [Math.round(x), Math.round(z)];
      if (ways.some(way => way.some(p => D(p, q) < 60)) || !open(x, z)) continue;
      l.push(q);
    }
  const found = [];
  let left = l;
  while (found.length < MANY && left.length > 2) {
    const far = q => old.reduce((a, n) => min(a, hypot(n.x - q[0], n.z - q[1])), 1e9),
      round = q => left.filter(p => D(p, q) < WIDE),
      c = left.map(q => [round(q).length + min(3, far(q) / 700), q]).reduce((a, b) => (b[0] > a[0] ? b : a))[1], // prettier-ignore
      drink = shore(...c) ?? round(c).map(q => shore(...q)).find(Boolean), // prettier-ignore
      spots = [c];
    // far apart from each other first, so that they really go somewhere
    for (const l = round(c); spots.length < SPOTS && l.length;) {
      const far = q => min(...spots.map(s => D(s, q))),
        q = l.reduce((a, b) => (far(b) > far(a) ? b : a));
      if (far(q) < 150) break;
      spots.push(q);
    }
    if (drink && spots.length > 2) found.push({ spots, water: drink });
    left = left.filter(q => D(q, c) > (drink && spots.length > 2 ? APART : 300));
  }
  return found;
}
