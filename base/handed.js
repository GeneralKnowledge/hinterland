// What is told the graphics chip in every frame: only as much of a list as there is of it now, not the room that was kept for the most there may ever be. A phone
// feels each of these.
//   handed(attribute, n)   n: how many entries of it are in use
//   together(g, { name: size }, max)   several attributes for each instance of a geometry g, which change together and go there as one list instead of one by one:
//     { at: { name: attribute }, data, each: numbers for each instance, sends(n) }
import * as THREE from './vendor/three.module.min.js';

export function handed(a, n) {
  a.clearUpdateRanges();
  if (!n) return;
  a.addUpdateRange(0, n * a.itemSize);
  a.needsUpdate = true;
}
export function together(g, sizes, max) {
  const each = Object.values(sizes).reduce((a, b) => a + b, 0),
    data = new Float32Array(max * each),
    list = new THREE.InstancedInterleavedBuffer(data, each).setUsage(THREE.DynamicDrawUsage),
    at = {};
  let from = 0;
  for (const k in sizes) {
    g.setAttribute(k, (at[k] = new THREE.InterleavedBufferAttribute(list, sizes[k], from)));
    from += sizes[k];
  }
  const sends = n => {
    list.clearUpdateRanges();
    if (!n) return;
    list.addUpdateRange(0, n * each);
    list.needsUpdate = true;
  };
  return { at, data, each, sends };
}
