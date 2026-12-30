// The skins of all animals (menagerie.js, rig.js), made once at home and sent along with the game: a phone needs many seconds to work them out, and they come out
// the same every time. `node base/tools/shapes.mjs` writes shapes.json, and the tests say when it is behind. Whatever is not there is worked out as before.
//   await fetched()              asks for the file; a game calls this as early as it likes, and nobody has to wait for it
//   stored(rig, 'far' | 'fine')  that skin, or null
// In the file each number of a corner is one of 16384 steps between the least and the most there is of it in that skin: on a horse, a sixth of a millimetre.
import * as THREE from 'base/vendor/three.module.min.js';
import { MENAGERIE } from './menagerie.js';

const FINE = { position: 16383, aFace: 16383, normal: 1023, aTint: 255, aMuch: 255 }; // steps
let book = null,
  asked = null;

export const nameOf = rig => {
  for (const k in MENAGERIE) {
    const i = MENAGERIE[k].indexOf(rig);
    if (i >= 0) return `${k} ${i}`;
  }
  return null;
};
// g: a skin of rig.js. Returns { head, bytes }.
export function packed(g) {
  const head = { n: g.attributes.position.count, index: g.index.count, closed: g.userData.closed, parts: [] },
    out = [];
  for (const [name, a] of Object.entries(g.attributes))
    for (let c = 0; c < a.itemSize; c++) {
      let lo = Infinity,
        hi = -Infinity;
      for (let i = c; i < a.array.length; i += a.itemSize) {
        lo = Math.min(lo, a.array[i]);
        hi = Math.max(hi, a.array[i]);
      }
      const whole = name === 'aBone' || name === 'aMat',
        kinds = [...new Set(a.array.filter((_, i) => i % a.itemSize === c))].sort((x, y) => x - y),
        few = kinds.length <= (whole ? 256 : 4), // kept as they are
        steps = few ? 0 : (FINE[name] ?? 65535),
        wide = steps > 255 ? 2 : 1;
      head.parts.push([name, a.itemSize, c, ...(few ? [0, kinds] : [steps, lo, hi])]);
      if (few && kinds.length === 1) continue;
      // each as far from the one before: neighbours are alike, and that packs well
      const l = new Uint8Array(head.n * wide);
      for (let i = 0, was = 0; i < head.n; i++) {
        const v = a.array[i * a.itemSize + c],
          q = few ? kinds.indexOf(v) : Math.round(((v - lo) / (hi - lo)) * steps),
          d = q - was;
        l[i] = d & 255;
        if (wide > 1) l[head.n + i] = (d >> 8) & 255;
        was = q;
      }
      out.push(l);
    }
  const l = new Uint8Array(head.index * 2);
  for (let i = 0, was = 0; i < head.index; i++) {
    const q = g.index.array[i],
      d = q - was;
    l[i] = d & 255;
    l[head.index + i] = (d >> 8) & 255;
    was = q;
  }
  out.push(l);
  return { head, bytes: out };
}
export function unpacked({ n, index, closed, parts }, bytes, at = 0) {
  const g = new THREE.BufferGeometry(),
    all = {};
  for (const [name, size, c, steps, a, hi] of parts) {
    const to = (all[name] ??= {
        size,
        l: name === 'aBone' ? new Uint8Array(n * size) : new Float32Array(n * size),
      }).l,
      wide = steps > 255 ? 2 : 1,
      one = !steps && a.length === 1,
      mask = wide > 1 ? 65535 : 255,
      k = steps ? (hi - a) / steps : 0;
    for (let i = 0, q = 0, o = c; i < n; i++, o += size) {
      if (!one) q = (q + bytes[at + i] + (wide > 1 ? bytes[at + n + i] << 8 : 0)) & mask;
      to[o] = steps ? a + q * k : a[q];
    }
    if (!one) at += n * wide;
  }
  for (const name in all) g.setAttribute(name, new THREE.BufferAttribute(all[name].l, all[name].size));
  const l = new Uint16Array(index);
  for (let i = 0, q = 0; i < index; i++)
    l[i] = q = (q + bytes[at + i] + (bytes[at + index + i] << 8)) & 65535;
  g.setIndex(new THREE.BufferAttribute(l, 1));
  g.userData.closed = closed;
  return g;
}
export async function open({ heads, zip }) {
  const s = atob(zip),
    b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  const bytes = new Uint8Array(
    await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),
  );
  return { heads, bytes };
}
export const fetched = (url = new URL('./shapes.json', import.meta.url)) =>
  (asked ??= (async () => {
    try {
      const r = await fetch(url);
      if (r.ok) book = await open(await r.json());
    } catch {
      // an old browser, or no such file: they are worked out
    }
    return !!book;
  })());
export const known = () => !!book;
export function stored(rig, what) {
  const h = book?.heads[`${nameOf(rig)} ${what}`];
  return h ? unpacked(h, book.bytes, h.at) : null;
}
