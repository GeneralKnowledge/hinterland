// How tall somebody stands: from their parents, from how they grew up, and from their age. Most are near the middle; somebody very tall or very short turns up
// once in a few hundred, and their children take a part of it along.
//
// Two numbers are kept with a person, and only these: `grows`, what their blood gives them, 0 in the middle and seldom beyond 2 either way (blood(), at birth);
// `thin`, how hungry they grew up, 0 to 1 (hungry(), while they grow). Where neither is known it follows from their number, always the same for the same one.
// 1 is 1.8 m, as everywhere (`tall` in crowd.js). A door or a ceiling is asked for in metres: ducks().
import { hash, smooth } from './random.js';
import { sexOf } from './clothes.js';

const MAN = 0.985, // 1.77 m
  WOMAN = 0.925, // 1.67 m
  STEP = 0.036, // one of `grows`, 6.5 cm
  LOST = 0.06, // what a childhood of nothing but hunger takes
  GROWN = 17,
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  round = v => Math.round(v * 100) / 100;

// What is somebody's own: as heights really are spread, but for one in 250, who is far out.
function own(id, salt) {
  const h = k => hash(id, k, 2207 + salt),
    n = Math.sqrt(-2 * Math.log(1 - 0.9999 * h(1))) * Math.cos(6.28319 * h(2));
  return h(3) < 0.004 ? (h(4) < 0.5 ? -1 : 1) * (2.4 + 1.8 * h(5)) : n;
}
// parents: their `grows`, as many as are known. id: the number of whoever is born; salt: another for each world that counts from 1.
// However many generations go by, a people grows neither taller nor more alike.
export function blood(id, parents = [], salt = 0) {
  const l = parents.filter(v => v !== undefined).slice(0, 2);
  return round(l.reduce((n, v) => n + 0.45 * v, 0) + Math.sqrt(1 - 0.2025 * l.length) * own(id, salt));
}
// A day of theirs, if they are still growing. much: how hungry it was, 0 to 1. year: how many days one has.
export function hungry(p, age, much, year) {
  if (much > 0 && age < GROWN - 1)
    p.thin = Math.min(1, Math.round(((p.thin ?? 0) + much / (8 * year)) * 1e5) / 1e5); // eight years of it are the worst there is
}

const known = new WeakMap();
// p: { id, name, sex, grows, thin }. kin: 'human', or 'old' and 'machine', who are built otherwise.
export function stature(p, age = 30, kin = 'human') {
  let k = known.get(p);
  if (!k || k.name !== p.name || k.grows !== p.grows || k.thin !== p.thin || k.sex !== p.sex) {
    const she = sexOf(p) ?? hash(p.id, 6, 2207) < 0.5;
    k = {
      name: p.name,
      sex: p.sex,
      grows: p.grows,
      thin: p.thin,
      up: clamp((she ? WOMAN : MAN) + STEP * (p.grows ?? own(p.id, 0)) - LOST * (p.thin ?? 0), 0.76, 1.2),
      odd: 0.12 * hash(p.id, 2, 897),
    };
    known.set(p, k);
  }
  if (kin === 'old') return 1.22 + k.odd;
  if (kin === 'machine') return 1.04 + k.odd;
  return k.up * (age < GROWN ? 0.42 + 0.58 * smooth(0, GROWN, age) : 1 - 0.02 * smooth(55, 80, age));
}
// How far somebody has to bend to get under something `low` metres above their feet, as `stoop` in crowd.js.
export function ducks(tall, low) {
  const over = 1.8 * tall + 0.03 - low;
  return over <= 0 ? 0 : Math.min(1.1, Math.acos(Math.max(-1, 1 - over / (0.72 * tall))));
}
