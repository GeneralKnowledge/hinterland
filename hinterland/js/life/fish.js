// The fish of one lake, and what they are worth. Only rules and plain data, no picture, so that it can be tested by itself: what is in the
// water and grows back, where the shoals are at an hour, how long it takes until something bites, what a net brings up, what a town pays.
import { hash, noise, smooth } from 'base/random.js';

// most: how many one lake can feed. food: how many a fish feeds for a day. coin: what a hungry town with none would think fair.
// pulls: how often it has to be brought in while it tires. shoal: how many shoals of it there are.
export const KINDS = {
  roach: { one: 'a roach', many: 'roach', most: 130, food: 1, coin: 1, pulls: 1, shoal: 2 },
  perch: { one: 'a perch', many: 'perch', most: 80, food: 1, coin: 2, pulls: 1, shoal: 2 },
  trout: { one: 'a trout', many: 'trout', most: 30, food: 2, coin: 4, pulls: 2, shoal: 1 },
  pike: { one: 'a pike', many: 'pike', most: 10, food: 4, coin: 8, pulls: 4, shoal: 1 },
};
const ALL = Object.keys(KINDS);
export const BASKET = 24, // how many one can carry
  GROWS = 0.11;

// ---- the water
export const stocked = () => Object.fromEntries(ALL.map(k => [k, KINDS[k].most * 0.85]));
// One day: those that are left breed, the fewer there is room for the slower; and everybody else who fishes there takes some.
export function daily(lake, others = 1) {
  for (const k of ALL) {
    const { most } = KINDS[k],
      n = lake[k];
    lake[k] = Math.max(0, Math.min(most, n + n * GROWS * (1 - n / most) - others * 0.028 * n * (n / most)));
  }
}
export const full = lake => ALL.reduce((v, k) => v + lake[k] / KINDS[k].most, 0) / ALL.length;
// How willing they are: at first light and towards evening, less at noon, more when it rains.
export function lively(day, rain = 0) {
  const h = day - Math.floor(day),
    v = Math.max(
      1 - smooth(0.1, 0.24, h),
      smooth(0.44, 0.55, h) * (1 - smooth(0.7, 0.8, h)),
      smooth(0.95, 1, h),
    );
  return Math.min(1, 0.3 + 0.7 * v + 0.3 * rain);
}
// Where the shoals are: [{ kind, x, z }]. at: { x, z, r } the lake. They wander slowly and keep to water that is deep enough, deep(x, z).
export function shoals(at, lake, day, deep = () => true) {
  const l = [];
  let i = 0;
  for (const kind of ALL)
    for (let s = 0; s < KINDS[kind].shoal; s++, i++) {
      if (lake[kind] < KINDS[kind].most * 0.08) continue;
      const seed = 1540 + i,
        a = 6.283 * (hash(Math.round(at.x), i, seed) + 0.9 * noise(day * 1.1, i * 7.3, seed)),
        want = 0.42 + 0.34 * noise(day * 1.6, i * 3.7, seed + 40);
      for (let u = want; u > 0.05; u -= 0.1) {
        const x = at.x + Math.cos(a) * at.r * u,
          z = at.z + Math.sin(a) * at.r * u;
        if (!deep(x, z)) continue;
        l.push({ kind, x, z });
        break;
      }
    }
  return l;
}
// ---- the line. How many bites a second there are at (x, z), and of what: { rate, of: { kind: share } }.
// far: where a shoal begins to be too far off to notice the hook, and where it no longer does.
export function bites(x, z, near, lake, day, rain = 0, far = [3, 13]) {
  const w = lively(day, rain),
    of = {};
  let rate = 0;
  for (const k of ALL) {
    const n = 0.006 * (lake[k] / KINDS[k].most) * (KINDS[k].coin > 3 ? 0.25 : 1);
    of[k] = n;
    rate += n;
  }
  for (const s of near) {
    const v =
      (0.15 * (lake[s.kind] / KINDS[s.kind].most) * (1 - smooth(...far, Math.hypot(s.x - x, s.z - z)))) /
      KINDS[s.kind].pulls ** 0.5;
    of[s.kind] += v;
    rate += v;
  }
  return { rate: rate * w, of };
}
export function which(of, u) {
  let n = u * ALL.reduce((v, k) => v + of[k], 0);
  for (const k of ALL) if ((n -= of[k]) <= 0) return k;
  return 'roach';
}
// ---- a net that has been down for so many days, at (x, z). u: numbers 0..1 to draw from.
export function netted(x, z, days, near, lake, u) {
  const got = {},
    n = Math.round(smooth(0, 0.55, days) * (2 + 7 * u()) * (0.25 + 0.75 * full(lake))),
    { of } = bites(x, z, near, lake, 0);
  for (let i = 0; i < n; i++) {
    const k = which(of, u());
    if (lake[k] < 1) continue;
    lake[k]--;
    got[k] = (got[k] ?? 0) + 1;
  }
  return { got, torn: (got.pike ?? 0) > 0 && u() < 0.6 };
}

// ---- in hand
export const count = c => ALL.reduce((v, k) => v + (c[k] ?? 0), 0),
  feeds = c => ALL.reduce((v, k) => v + (c[k] ?? 0) * KINDS[k].food, 0);
const some = (n, k) => (n === 1 ? KINDS[k].one : `${n} ${KINDS[k].many}`);
export const named = c =>
  ALL.filter(k => c[k])
    .map(k => some(c[k], k))
    .join(', ')
    .replace(/, ([^,]*)$/, ' and $1');
// What a town gives for them all. hunger: 0..1, from the town itself. glut: how much fish it has bought lately; every few days it is forgotten.
export function worth(c, hunger = 0, glut = 0) {
  let v = 0;
  for (const k of ALL) v += (c[k] ?? 0) * KINDS[k].coin;
  if (!v) return 0;
  // the more there already is the less is given for the next one
  return Math.max(1, Math.round((1 + 0.8 * hunger) * 34 * Math.log(1 + v / (34 + glut))));
}
