// A field that several families share: each has a strip of it, and grass is left between them. Corn on it is crops.js, which reads `strips` too.
import { smooth } from './random.js';

// How bare a strip field is at `a` metres across it from its middle: 1 on a strip, 0 on the grass left between two. f: { w, strips }.
export function balk(f, a) {
  if (!f.strips) return 1;
  const u = (a + f.w) / f.strips,
    e = Math.min(u - Math.floor(u), Math.ceil(u) - u) * f.strips;
  return smooth(0.15, 0.55, e);
}
