// The same shape with far fewer triangles, for when it is far away: corners that lie close together, face the same way and are of the same
// stuff become one, and what has no size any more is left out. Both sides of something thin stay apart.
// size: how close, in the shape's own measure. same: a number of each corner that must not be mixed (attribute, item).
import * as THREE from './vendor/three.module.min.js';

export function coarser(g, size, same = ['aMat', 0]) {
  const { position: p, normal: n } = g.attributes,
    s = g.attributes[same[0]],
    index = g.index?.array ?? Array.from({ length: p.count }, (_, i) => i),
    at = new Map(),
    to = new Uint32Array(p.count),
    first = [],
    sums = [];
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)],
      [a, b, c] = [n.getX(i), n.getY(i), n.getZ(i)],
      most = Math.max(Math.abs(a), Math.abs(b), Math.abs(c)),
      side = Math.abs(a) === most ? (a > 0 ? 0 : 1) : Math.abs(b) === most ? (b > 0 ? 2 : 3) : c > 0 ? 4 : 5,
      key = `${Math.floor(x / size)},${Math.floor(y / size)},${Math.floor(z / size)},${side},${s ? Math.round(s.getComponent(i, same[1]) * 100) : 0}`;
    let k = at.get(key);
    if (k === undefined) {
      at.set(key, (k = first.length));
      first.push(i);
      sums.push([0, 0, 0, 0, 0, 0, 0]);
    }
    const q = sums[k];
    [x, y, z, a, b, c, 1].forEach((v, j) => (q[j] += v));
    to[i] = k;
  }
  const I = [],
    had = new Set();
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [to[index[i]], to[index[i + 1]], to[index[i + 2]]];
    if (a === b || b === c || a === c) continue;
    const low = Math.min(a, b, c),
      key = low === a ? `${a},${b},${c}` : low === b ? `${b},${c},${a}` : `${c},${a},${b}`;
    if (had.has(key)) continue;
    had.add(key);
    I.push(a, b, c);
  }
  const q = new THREE.BufferGeometry();
  for (const name in g.attributes) {
    const o = g.attributes[name],
      k = o.itemSize,
      d = new o.array.constructor(first.length * k);
    first.forEach((i, j) => {
      for (let c = 0; c < k; c++) d[j * k + c] = o.array[i * k + c];
      if (name !== 'position' && name !== 'normal') return;
      const l = sums[j],
        f = name === 'position' ? 0 : 3,
        by = f ? Math.hypot(l[3], l[4], l[5]) || 1 : l[6];
      for (let c = 0; c < 3; c++) d[j * k + c] = l[f + c] / by;
    });
    q.setAttribute(name, new THREE.BufferAttribute(d, k, o.normalized));
  }
  q.setIndex(I);
  return q;
}
