// One shape looked at by itself: how many triangles, how large, and whether any of them are there for nothing. For the gallery of everything a game
// has made (tools/weigh.mjs).
//   examine(geometry) -> { triangles, corners, bytes, size, flat, twice, print }
//   flat, twice: triangles without any area, and those that lie exactly where another one lies    print: the same for two shapes that are the same
//   judge(thing, old) -> [what is wrong with it, in words], old: the same thing in weights.json
export function examine(g) {
  const P = g.attributes.position,
    I = g.index?.array,
    n = Math.floor((I?.length ?? P?.count ?? 0) / 3);
  let bytes = I?.byteLength ?? 0;
  for (const a of Object.values(g.attributes)) bytes += (a.array ?? a.data?.array)?.byteLength ?? 0;
  if (!P || !n) return { triangles: 0, corners: 0, bytes, size: 0, flat: 0, twice: 0, print: '' };
  const lo = [1e9, 1e9, 1e9],
    hi = [-1e9, -1e9, -1e9],
    at = i => [P.getX(i), P.getY(i), P.getZ(i)];
  let print = 2166136261;
  const mix = v => (print = Math.imul(print ^ (Math.round(v * 1e4) | 0), 16777619)),
    corners = P.count,
    pts = new Array(corners);
  for (let i = 0; i < corners; i++) {
    const p = (pts[i] = at(i));
    for (let k = 0; k < 3; k++) {
      if (p[k] < lo[k]) lo[k] = p[k];
      if (p[k] > hi[k]) hi[k] = p[k];
      mix(p[k]);
    }
  }
  const size = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]),
    seen = new Set(),
    tiny = (size * 1e-5) ** 2,
    // other numbers for each corner, such as which garment it belongs to or which way it is moved: only where they agree too does it lie in the same place
    more = Object.entries(g.attributes).filter(([k, a]) => !/^(position|normal|uv|color)$/.test(k) && !a.isInstancedBufferAttribute && a.count === corners).map(([, a]) => a), // prettier-ignore
    word = i => {
      let s = pts[i].map(v => Math.round((v / (size || 1)) * 1e5)).join();
      for (const a of more) for (let k = 0; k < a.itemSize; k++) s += `;${a.getComponent(i, k).toFixed(2)}`;
      return s;
    };
  // where the shader puts the corners, and they all lie in one place here, nothing can be said about their area
  let flat = 0,
    twice = 0;
  for (let t = 0; t < n; t++) {
    const [i, j, k] = I ? [I[t * 3], I[t * 3 + 1], I[t * 3 + 2]] : [t * 3, t * 3 + 1, t * 3 + 2];
    if (!pts[i] || !pts[j] || !pts[k]) continue;
    const [a, b, c] = [pts[i], pts[j], pts[k]],
      u = b.map((v, q) => v - a[q]),
      w = c.map((v, q) => v - a[q]),
      area = Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]);
    const s = [word(i), word(j), word(k)];
    if (s[0] === s[1] || s[1] === s[2] || s[0] === s[2] || (!more.length && area < tiny)) {
      flat++;
      continue;
    }
    // turned the other way round it is the back of the same leaf, and may be meant: only the same way round counts
    const m = s.indexOf(s.slice().sort()[0]),
      key = `${s[m]}|${s[(m + 1) % 3]}|${s[(m + 2) % 3]}`;
    if (seen.has(key)) twice++;
    else seen.add(key);
  }
  return {
    triangles: n,
    corners,
    bytes,
    size: +size.toFixed(2),
    flat,
    twice,
    print: `${n}:${(print >>> 0).toString(36)}`,
  };
}
const k = n =>
  n >= 1e6 ? `${(n / 1e6).toFixed(1)} million` : n >= 2000 ? `${Math.round(n / 1000)},000` : String(n);
const share = v => (v < 0.0005 ? 'nothing' : `${(v * 100).toFixed(1)}%`);
// Triangles for each dot, on a picture of 660,000 dots as a telephone has: more than one or two is more than anybody can see.
export const vain = (triangles, dots, of) => triangles / Math.max(1, (dots / (of || 660000)) * 660000);
// thing: { seen, sun, each, copies, dots, of, shapes: [examine()...] }, the most it ever was
export function judge(t, old) {
  const w = [],
    all = t.seen + t.sun;
  if (all > 150000) w.push(`very heavy: ${k(all)} triangles in one picture`);
  if (t.dots !== undefined && t.seen > 30000 && vain(t.thick ?? t.seen, t.dots, t.of) > 4)
    w.push(`mostly unseen: ${k(t.thick ?? t.seen)} triangles, for ${share(t.dots / t.of)} of the picture`);
  for (const s of t.shapes) {
    if (s.triangles > 3000 && s.size > 0 && s.size < 1.5)
      w.push(`very fine for its size: ${k(s.triangles)} triangles, ${s.size} m`);
    if (s.flat > 60 && s.flat > s.triangles * 0.05)
      w.push(`${k(s.flat)} of ${k(s.triangles)} triangles have no area`);
    if (s.twice > 60 && s.twice > s.triangles * 0.02)
      w.push(`${k(s.twice)} of ${k(s.triangles)} triangles are there twice`);
  }
  if (t.kept > 1) w.push(`the same shape is kept ${t.kept} times`);
  if (old && all > 5000 && all > old * 1.25) w.push(`has grown from ${k(old)} to ${k(all)} triangles`);
  if (old === null && all > 40000) w.push(`new, and heavy: ${k(all)} triangles`);
  return [...new Set(w)];
}
