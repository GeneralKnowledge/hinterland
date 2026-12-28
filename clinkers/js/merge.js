// Several shapes as one. Each has position, normal and aLook, and an index.
import * as THREE from 'base/vendor/three.module.min.js';
export function mergeGeometries(list) {
  const P = [],
    N = [],
    L = [],
    I = [];
  for (const g of list) {
    const b = P.length / 3;
    for (const v of g.attributes.position.array) P.push(v);
    for (const v of g.attributes.normal.array) N.push(v);
    for (const v of g.attributes.aLook.array) L.push(v);
    for (const i of g.index.array) I.push(b + i);
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  o.setAttribute('aLook', new THREE.Float32BufferAttribute(L, 2));
  o.setIndex(I);
  return o;
}
