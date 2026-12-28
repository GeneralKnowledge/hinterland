// Where a brook is held up by a bank of earth to turn a wheel: which stretch of it will do, and what that does to the ground.
// A pond needs a brook that falls about as much in some thirty or forty steps as a wheel is high up to its axle; above the dam the water then stands level
// with the brook where it comes in, and only the lower end has to be banked up. Everything here is measured along the brook: s metres up
// from the dam, t metres to the side the house is on.
import { hash, noise, smooth, lerp } from 'base/random.js';
import { brook, mere } from 'weald/js/shire.js';

const LONG = [24, 56], // how far up the pond may reach
  HIGH = [1.1, 1.95],
  HOUSE = [-5, 4.2], // where the middle of the house is, as [s, t]
  GATE = [-1.75, 1.65], // from where to where, as t, the water goes over
  FACE = -1.1; // the boards the water stands behind, as s
const D = (a, b, x, z) => Math.hypot(a - x, b - z),
  on = (x, z) => ({ ...brook(x, z) });

export const place = (o, s, t) => [o.cx + o.ux * s + o.sx * t, o.cz + o.uz * s + o.sz * t];
export const along = (o, x, z) => {
  const dx = x - o.cx,
    dz = z - o.cz;
  return [dx * o.ux + dz * o.uz, dx * o.sx + dz * o.sz];
};
// How far outside the water's edge a place is; inside the pond it is below nothing.
export function edge(o, x, z) {
  const [s, t] = along(o, x, z);
  if (s < -12 || s > o.long + 14 || Math.abs(t) > 34) return 99;
  const n = 1.3 * noise(x / 8, z / 8, 1442),
    wide = lerp(o.wide, 1.5, smooth(9, o.long, s)) * (0.68 + 0.32 * smooth(0, 9, s)),
    q = t - o.bend * smooth(8, o.long, s) - o.lean * smooth(2, 10, s) * smooth(o.long - 4, 12, s);
  return Math.max(Math.abs(q) + n * smooth(o.long, 14, s) - wide, 1.7 - s, s - o.long - 2);
}
// How far to the side one can walk along the bank, s metres up from the dam, on the side the house is on.
export function rim(o, s) {
  let t = 0;
  while (t < 30 && edge(o, ...place(o, s, t)) < 1.4) t += 0.25;
  return t;
}
// How high the water stands there, or null where this has nothing to say.
export function held(o, x, z) {
  const [s, t] = along(o, x, z);
  return edge(o, x, z) < 0.7 || (s > FACE && s < 3 && t > GATE[0] && t < GATE[1]) ? o.level : null;
}
// The ground with the bank thrown up, the pond behind it, the house's own level place and the way the water goes on. L: what lone.js hands back.
export function basin(o, x, z, h, L) {
  const [s, t] = along(o, x, z),
    e = edge(o, x, z),
    d = D(o.x, o.z, x, z),
    n = noise(x / 5, z / 5, 1413);
  h = lerp(h, o.y, 0.97 * (1 - smooth(5.5, 13, d)) * smooth(1.7, 2.1, t));
  if (e < 9) {
    const b = brook(x, z),
      mouth = s > 15 ? smooth(b.w + 0.8, b.w + 2.6, b.d) : 1,
      bank = o.level + 0.45 + 0.08 * n - Math.max(0, e - 2.3) / 1.8;
    if (e > -0.5) h = lerp(h, Math.max(h, bank), mouth);
    h = lerp(h, o.level - 0.25 - 1.15 * smooth(0.3, -4.5, e), smooth(0.95, -0.35, e));
    L.wet = Math.max(L.wet, smooth(0.8, -0.3, e + 0.4 * n));
    L.clear = Math.max(L.clear, 1 - smooth(4, 9, e + 2 * n));
    // people walk along the top of it
    if (s < 13) L.worn = Math.max(L.worn, 0.5 * smooth(0.55, 0.1, Math.abs(e - 1.5) + 0.2 * n));
  }
  if (s < 3 && s > -11) {
    const side = Math.min(t - GATE[0], GATE[1] - t),
      k = smooth(-0.35, 0.15, side);
    if (k > 0) {
      const low = s > FACE + 0.35 ? o.level - 0.55 : o.tail - 0.5;
      h = lerp(h, s > FACE + 0.35 ? low : Math.min(h, low), k * (s > -7 ? 1 : smooth(-11, -7, s)));
      L.wet = Math.max(L.wet, k);
    }
  }
  L.clear = Math.max(L.clear, 1 - smooth(13, 20, d + 2 * n));
  if (t > 5.5) L.worn = Math.max(L.worn, 0.85 * (1 - smooth(4.5, 8.5, d + 2.2 * n)));
  return h;
}

// A place for one near the village p, or null. l: who already lives about; ask: the ground as it was before anybody did (lone.js).
export function millpond(p, o, l, ask) {
  let best = null,
    worth = 0;
  for (let i = 0; i < 420; i++) {
    const a = i * 2.4,
      r = 80 + 0.57 * i,
      x = p.x + Math.cos(a) * r,
      z = p.z + Math.sin(a) * r,
      b = on(x, z);
    if (b.d > 14 || b.w < 1.7 || b.w > 3.5) continue;
    const c = on(b.x, b.z);
    if (c.d > 1 || c.w < 1.7 || D(c.x, c.z, p.x, p.z) < 85) continue;
    const v = fit(c, p, o, l, ask);
    if (v && v.worth > worth) [best, worth] = [v, v.worth];
  }
  if (!best) return null;
  delete best.worth;
  const k = Math.floor(1e4 * hash(Math.round(best.x), Math.round(best.z), 1441));
  return { id: 'wheel ' + p.id, kind: 'wheel', of: p.id, k, trail: null, ...best };
}
function fit(c, p, o, l, ask) {
  // which way is up
  let up = null;
  for (let k = 0; k < 16; k++) {
    const q = on(c.x + Math.cos(k * 0.3927) * 7, c.z + Math.sin(k * 0.3927) * 7);
    if (q.d < 2 && (!up || q.level > up.level)) up = q;
  }
  if (!up) return null;
  const below = on(c.x + ((c.x - up.x) * 4) / 7, c.z + ((c.z - up.z) * 4) / 7).level;
  let was = c,
    now = up,
    run = D(c.x, c.z, up.x, up.z);
  while (run < LONG[0] || now.level - below < 1.4) {
    if (run > LONG[1]) break;
    const e = D(now.x, now.z, was.x, was.z) || 1,
      n = on(now.x + ((now.x - was.x) / e) * 4, now.z + ((now.z - was.z) / e) * 4);
    if (n.d > 3 || n.w < 1.4) return null;
    run += D(n.x, n.z, now.x, now.z) || 1;
    was = now;
    now = n;
  }
  const f = D(now.x, now.z, c.x, c.z);
  if (f < 0.93 * run) return null;
  // the wheel stands square to the last few steps of the brook, not to the whole of it
  let ux = lerp(up.x - c.x, ((now.x - c.x) / f) * 7, 0.35),
    uz = lerp(up.z - c.z, ((now.z - c.z) / f) * 7, 0.35);
  const u = Math.hypot(ux, uz);
  ux /= u;
  uz /= u;
  const foot = on(c.x - ux * 4, c.z - uz * 4),
    level = now.level,
    tail = foot.level,
    high = level - tail;
  if (foot.d > 1.1 || foot.w < 1.6 || high < HIGH[0] || high > HIGH[1] || c.level > level - 0.7) return null;
  if (on(c.x - ux * 10, c.z - uz * 10).d > 2.4) return null;
  const s = (p.x - c.x) * -uz + (p.z - c.z) * ux > 0 ? 1 : -1, // the house is on the village's side
    m = {
      cx: c.x,
      cz: c.z,
      ux,
      uz,
      sx: -uz * s,
      sz: ux * s,
      level,
      tail,
      long: f,
      wide: 8 + 3.5 * hash(Math.round(c.x), Math.round(c.z), 1443),
      lean: 3 * (hash(Math.round(c.x), Math.round(c.z), 1444) - 0.5),
    };
  m.bend = along(m, now.x, now.z)[1];
  if (Math.abs(m.bend) > 6) return null;
  [m.x, m.z] = place(m, ...HOUSE);
  m.y = tail + 0.85;
  m.yaw = Math.atan2(-m.sx, -m.sz);
  m.up = Math.sign(ux * Math.cos(m.yaw) - uz * Math.sin(m.yaw)); // which way along the house the water comes from
  if (ask.road(m.x, m.z) < 14 || ask.apart(m.x, m.z) < 80) return null;
  for (const [e, t] of [
    [0, 0],
    [14, 0],
    [14, 15],
    [14, -15],
    [f - 2, 0],
    [2, 12],
    [2, -12],
    [-8, 0],
  ]) {
    // prettier-ignore
    const [x, z] = place(m, e, t),
      y = ask.ground(x, z),
      q = mere(x, z);
    if (ask.road(x, z) < 14 || (q.m && q.e < q.m.r + 60) || y < tail - 1.2 || y > level + 2.4) return null;
    if (p.fields.some(g => D(p.x + g.x, p.z + g.z, x, z) < Math.max(g.w, g.d) + 12)) return null;
    if (o.places.some(g => D(g.x, g.z, x, z) < 80) || o.ruins.some(g => D(g.x, g.z, x, z) < g.r + 25))
      return null;
    if (l.some(g => D(g.x, g.z, x, z) < 60)) return null;
  }
  m.worth = 2 - Math.abs(high - 1.55) - D(m.x, m.z, p.x, p.z) / 400;
  return m;
}
export { GATE, FACE };
