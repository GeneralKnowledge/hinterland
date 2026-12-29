// How children play together. Everybody in a game goes by the same clock, so that it holds together with nobody keeping count: NAME(o, s) says where each
// of them is after so many seconds, [{ x, z, yaw, act, going }], as `live` in people.js wants it. o: { x, z: the middle, n: how many play, r: how much
// room there is, k: a number of its own, spots: [[x, z]] to hide behind, one for each, home: [x, z] where whoever seeks stands and counts }
import { hash, smooth } from './random.js';
import { track } from './rounds.js';

const { sin, cos, PI, floor, min, max, hypot, atan2 } = Math,
  to = (x, z, X, Z) => atan2(x - X, z - Z), // the yaw of somebody at x, z who looks at X, Z
  // They run for a while and then get their breath back: seconds of running in s seconds, and whether they are at it.
  spell = (s, run, rest) => {
    const t = s % (run + rest);
    return [floor(s / (run + rest)) * run + min(t, run), t < run];
  },
  // A place on a loop that never looks the same twice, about so many metres along it.
  loop = (o, m) => {
    const a = (m / o.r) * 1.15 + o.k,
      q = o.r * (0.62 + 0.3 * sin(a * 1.7 + o.k * 3));
    return [o.x + q * cos(a), o.z + q * sin(a)];
  },
  running = (o, m, side = 0) => {
    const [x, z] = loop(o, m),
      [X, Z] = loop(o, m + 0.2),
      yaw = to(x, z, X, Z);
    return { x: x + side * cos(yaw), z: z - side * sin(yaw), yaw };
  };

// One is it, the others are off; and now and then it is another's turn.
export function tag(o, s) {
  const [t, on] = spell(s, 17, 6),
    m = t * 2.5,
    turn = s / 23,
    k = floor(turn),
    f = smooth(0.08, 0.62, turn - k);
  return Array.from({ length: o.n }, (_, i) => {
    // whoever is behind gets in front of the next while they run
    const place = q => (((i + q) % o.n) + o.n) % o.n,
      back = (place(k) * (1 - f) + place(k + 1) * f) * 1.35,
      p = running(o, m - back, 0.5 * sin(t * 0.8 + i * 2.1));
    return on ? { ...p, going: true } : { ...p, yaw: to(p.x, p.z, o.x, o.z), act: i % 2 ? 'kneel' : 'idle-subtle' }; // prettier-ignore
  });
}
// Each with a hoop off an old barrel, round and round.
export function hoops(o, s) {
  return Array.from({ length: o.n }, (_, i) => {
    const [t, on] = spell(s + i * 7, 21 + i * 3, 7),
      p = running(o, t * 2.1 + i * 2.6 * o.r, 0);
    return on ? { ...p, going: true, act: 'hoop' } : { ...p, act: 'hoop' };
  });
}
// Two knights on sticks, or four: they ride at each other, pass, turn and do it again.
export function joust(o, s) {
  const L = max(2.5, o.r - 0.6),
    a = o.k * 2.4,
    W = 0.55,
    round = [];
  for (const e of [1, -1])
    for (let i = 0; i <= 5; i++) round.push([e * W * cos((i / 5) * PI), e * (L + W * sin((i / 5) * PI))]);
  // up one side and down the other
  const l = track(round.map(([u, v]) => [o.x + u * cos(a) + v * sin(a), o.z - u * sin(a) + v * cos(a)]), true), // prettier-ignore
    half = l.long / 2,
    [t, on] = spell(s, half / 2.6, 3.5); // from one end to the other, and a rest to shout things
  return Array.from({ length: o.n }, (_, i) => {
    const p = l.at(t * 2.6 + (i % 2) * half - floor(i / 2) * 1.5 + PI * W * 0.7);
    if (i > 1) return { ...p, going: on, act: on ? 'horse' : 'cheer-one-arms' };
    return { ...p, going: on, act: 'horse' };
  });
}
// Round in a ring, the other way about, and then everybody claps.
export function ring(o, s) {
  const R = max(0.75, o.n * 0.21 + 0.1),
    t = s % 24,
    v = 0.85 / R,
    a = v * (smooth(0, 1, min(t, 9) / 9) * 9 - smooth(0, 1, max(0, min(9, t - 10)) / 9) * 9),
    going = t < 9 || (t > 10 && t < 19);
  return Array.from({ length: o.n }, (_, i) => {
    const b = a + (i / o.n) * 2 * PI,
      x = o.x + R * cos(b),
      z = o.z + R * sin(b);
    // half sideways, as people dance who hold hands
    if (going) return { x, z, yaw: t < 9 ? atan2(sin(b), -cos(b)) + 0.5 : atan2(-sin(b), cos(b)) - 0.5, going, act: undefined, exact: true }; // prettier-ignore
    return { x, z, yaw: to(x, z, o.x, o.z), act: t < 19 ? 'idle-subtle' : i % 3 ? 'clapping' : 'cheer-two-arms' }; // prettier-ignore
  });
}
// Knucklebones, on the ground between them.
export function bones(o, s) {
  const turn = floor(s / 7);
  return Array.from({ length: o.n }, (_, i) => {
    const b = o.k + (i / o.n) * 2 * PI + 0.3 * hash(i, o.k, 2071),
      x = o.x + 0.78 * cos(b),
      z = o.z + 0.78 * sin(b);
    return { x, z, yaw: to(x, z, o.x, o.z), act: turn % o.n === i ? 'fixing-kneeling' : 'sit-ground-idle' };
  });
}
// The first has a cloth over their eyes; the others come as near as they dare.
export function blind(o, s) {
  const c = q => [o.x + 0.45 * o.r * sin(q * 0.23 + o.k), o.z + 0.45 * o.r * sin(q * 0.31 + 1)],
    [x, z] = c(s),
    [X, Z] = c(s + 0.4);
  return Array.from({ length: o.n }, (_, i) => {
    if (!i) return { x, z, yaw: to(x, z, X, Z), going: true, act: 'grope' };
    const b = (i / (o.n - 1)) * 2 * PI + s * 0.16 + o.k,
      q = 1.75 + 0.55 * sin(s * 0.5 + i * 2),
      u = x + q * cos(b),
      v = z + q * sin(b);
    return { x: u, z: v, yaw: to(u, v, x, z), act: ['clapping', 'jump-start', 'cheer-one-arms'][(i + floor(s / 9)) % 3], going: false }; // prettier-ignore
  });
}
// The first counts at home while the others run off; then goes looking, from one to the next, and whoever is found runs home.
export function hide(o, s) {
  const { home, spots } = o,
    COUNT = 13,
    walk = 1.3,
    run = 2.6,
    n = o.n - 1,
    d = (a, b) => hypot(a[0] - b[0], a[1] - b[1]),
    // when each is found: they go round in the order the places are given
    found = [];
  let t = COUNT;
  for (let i = 0; i < n; i++) found.push((t += d(i ? spots[i - 1] : home, spots[i]) / walk) && (t += 2)); // prettier-ignore
  const back = t + (n ? d(spots[n - 1], home) / walk : 0),
    all = back + 9,
    now = s % all,
    go = (a, b, since, v) => {
      const u = min(1, max(0, (since * v) / (d(a, b) || 1)));
      return { x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u, yaw: to(...a, ...b), going: u < 1 }; // prettier-ignore
    },
    by = i => [home[0] + 1.3 * cos(i * 1.9 + o.k), home[1] + 1.3 * sin(i * 1.9 + o.k)]; // where they wait when they are home
  const l = [];
  let i = found.findIndex(q => now < q);
  if (now < COUNT) l.push({ x: home[0], z: home[1], yaw: o.k, act: 'pray' });
  else if (i < 0) l.push(go(spots[n - 1], home, now - t, walk));
  else l.push(go(i ? spots[i - 1] : home, spots[i], now - (i ? found[i - 1] : COUNT), walk));
  if (!l[0].going && now >= COUNT) l[0].act = i < 0 ? 'cheer-one-arms' : 'interact';
  for (i = 0; i < n; i++) {
    const at = by(i);
    let q = now < found[i] ? go(at, spots[i], now - 0.4 * i, run) : go(spots[i], at, now - found[i], run);
    if (q.going) q.act = undefined;
    else if (now < found[i]) q = { ...q, yaw: to(q.x, q.z, ...home), act: 'kneel' };
    else q = { ...q, yaw: to(q.x, q.z, ...home), act: now > back ? 'cheer-two-arms' : 'idle-subtle' };
    l.push(q);
  }
  return l;
}
export const GAMES = {
  tag: { play: tag, n: [3, 6], r: 5.5 },
  hoops: { play: hoops, n: [1, 2], r: 5.5 },
  joust: { play: joust, n: [2, 4], r: 5 },
  ring: { play: ring, n: [4, 8], r: 2.5 },
  bones: { play: bones, n: [2, 4], r: 1.5 },
  blind: { play: blind, n: [4, 7], r: 4 },
  hide: { play: hide, n: [3, 5], r: 3 },
};
