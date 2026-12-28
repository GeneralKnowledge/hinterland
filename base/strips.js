// A field that several families share: each has a strip of it, and grass is left between them. Corn on it is crops.js, which reads `strips` too.
import { smooth } from './random.js';

// How bare a strip field is at `a` metres across it from its middle: 1 on a strip, 0 on the grass left between two. f: { w, strips }.
export function balk(f, a) {
  if (!f.strips) return 1;
  const u = (a + f.w) / f.strips,
    e = Math.min(u - Math.floor(u), Math.ceil(u) - u) * f.strips;
  return smooth(0.15, 0.55, e);
}
// Which of the three courses (season.js) the n-th strip of a field is on; seed: a whole number of the field's own, 0 to 96. A field that is
// one piece is its strip 0. The shaders work it out the same way, in whole numbers, so that everybody agrees.
export const seedOf = (h, f) => Math.abs(Math.round(h.x + f.x)) % 97;
export const courseOf = (n, seed) => ((n * n * 5 + n * seed + seed) % 7) % 3;
export const COURSE = 'float courseOf(float n,float s){return mod(mod(n*n*5.+n*s+s,7.),3.);}';
// The strips of a field, each { n, u: its middle across the field, wide }.
export const strips = f =>
  f.strips
    ? Array.from({ length: Math.max(1, Math.floor((2 * f.w) / f.strips)) }, (_, n) => ({
        n,
        u: (n + 0.5) * f.strips - f.w,
        wide: f.strips,
      }))
    : [{ n: 0, u: 0, wide: 2 * f.w }];
