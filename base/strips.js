// A field that several families share: each has a strip of it, and grass is left between them. Corn on it is crops.js, which reads `strips` too.
import { smooth } from './random.js';

// No field that was ploughed by eye is a rectangle: the ox team swung out before it turned, so the strips are drawn out into a long curve, one end is
// wider than the other, and the headlands lie askew. f.bow: [how far it swings, where in the swing it begins, how askew, how much wider at one end];
// without it a field is as straight as its numbers say. (u, v) are metres across and along the strips, as if the field were straight.
const swing = (f, b) => {
  const [A, ph, , w] = f.bow,
    t = Math.max(-1.3, Math.min(1.3, b / f.d));
  return [A * Math.sin(2.2 * t + ph), 1 + w * t];
};
// Where a place lies in a field, dx and dz from its middle; and the other way round.
export function within(f, dx, dz) {
  const a = dx * f.c - dz * f.s,
    b = dx * f.s + dz * f.c;
  if (!f.bow) return [a, b];
  const [o, k] = swing(f, b),
    u = (a - o) / k;
  return [u, b - f.bow[2] * u];
}
export function place(f, u, v) {
  let a = u,
    b = v;
  if (f.bow) {
    b = v + f.bow[2] * u;
    const [o, k] = swing(f, b);
    a = u * k + o;
  }
  return [a * f.c + b * f.s, b * f.c - a * f.s];
}
// How far inside its edge a place is; below 0 it is outside. Nobody ploughs into the corners of a bent field.
export const BLUNT = 6;
export const depth = (f, u, v) => {
  const a = f.w - Math.abs(u),
    b = f.d - Math.abs(v);
  return f.bow ? Math.min(a, b, 0.7 * (a + b - BLUNT)) : Math.min(a, b);
};
export const BENT =
  'vec2 bent(vec2 q,vec2 h,vec4 C){float t=clamp(q.y/h.y,-1.3,1.3);q.x=(q.x-C.x*sin(2.2*t+C.y))/(1.+C.w*t);q.y-=C.z*q.x;return q;}';
// Its outline, going round once, `out` metres beyond its edge, with a corner every few metres.
export function outline(f, out = 0, step = 5) {
  const w = f.w + out,
    d = f.d + out,
    l = [],
    n = Math.max(1, Math.round((2 * w) / step)),
    m = Math.max(1, Math.round((2 * d) / step));
  const c = f.bow ? BLUNT + 0.6 * out : 0,
    go = (n, at) => {
      for (let i = 0; i < n + (c > 0); i++) l.push(place(f, ...at((2 * i) / n - 1)));
    };
  go(n, t => [(w - c) * t, -d]);
  go(m, t => [w, (d - c) * t]);
  go(n, t => [(c - w) * t, d]);
  go(m, t => [-w, (c - d) * t]);
  return l;
}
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
