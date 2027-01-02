// How deep a shield goes into whoever carries it, or into nobody: the flat of it against head, trunk and legs (solid.js), metres. Their own left arm holds it and does
// not count. For tests and for counting.
const RINGS = [0, 0.11, 0.22, 0.31];
export function depth({ shield: S, caps }) {
  if (!S) return 0;
  const l = Math.hypot(...S.out) || 1,
    n = S.out.map(v => v / l),
    e = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0],
    u = cross(n, e),
    k = Math.hypot(...u),
    v = cross(n, u.map(q => q / k)); // prettier-ignore
  let most = 0;
  for (const r of RINGS)
    for (let i = 0; i < (r ? 12 : 1); i++) {
      const c = (Math.cos((i * Math.PI) / 6) * r) / k,
        s = Math.sin((i * Math.PI) / 6) * r,
        p = S.at.map((q, j) => q + (u[j] * c + v[j] * s) * (S.r / 0.33));
      for (const b of caps) if (b.part !== 'arm') most = Math.max(most, b.r - away(p, b.a, b.b));
    }
  return most;
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function away(p, a, b) {
  const d = b.map((v, i) => v - a[i]),
    q = p.map((v, i) => v - a[i]),
    t = Math.max(
      0,
      Math.min(1, (q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2)),
    );
  return Math.hypot(...q.map((v, i) => v - d[i] * t));
}
