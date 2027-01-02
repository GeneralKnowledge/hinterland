// Who has what to do in the fields today, and what the harvest leaves standing there. It follows from the day (season.js) and from which course
// each strip is on (strips.js), so nobody has to remember it.
import { corn, season, LAST } from './season.js';
import { strips, courseOf, seedOf, place, depth } from './strips.js';
import { STRAW } from './homes.js';
import { put } from './goods.js';
import { hash } from './random.js';

// How each kind of work looks (moves.js), and how much sooner it has to be done than the rest.
export const WORK = {
  reap: ['farm-harvest'],
  sow: ['farm-plantseed'],
  plough: ['shovel-dig'],
  weed: ['fixing-kneeling', 'farm-watering'],
  glean: ['pick-up', 'fixing-kneeling'],
};
const HASTE = { reap: 9, sow: 5, plough: 4, weed: 1.2, glean: 0.5 };
// How every strip of field f of place h stands: [{ n, u, wide, ...corn() }].
export const standing = (h, f, day) =>
  strips(f).map(o => ({ ...o, ...corn(day, courseOf(o.n, seedOf(h, f))) }));
// A strip that needs somebody today; r: 0..1, whose turn it is. null: there is nothing to do.
export function task(h, f, day, r) {
  const l = standing(h, f, day).filter(o => o.work),
    all = l.reduce((v, o) => v + HASTE[o.work], 0);
  let k = r * all;
  return l.find(o => (k -= HASTE[o.work]) < 0) ?? null;
}
// How much hay and straw is stacked, 0..3: most after midsummer, and eaten by spring.
export function stacks(day) {
  const { u } = season(day);
  return u < 0.08 ? 1 : u < 0.3 ? 0 : u < 0.4 ? 2 : u < 0.8 ? 3 : 2;
}
const DRY = 9; // days that sheaves stand in the field before they are carted in
// Changes when anything drawn here does.
export const turn = day => {
  const { u } = season(day);
  return `${stacks(day)}${LAST.map(t => +(u >= t && u < t + DRY / 96)).join('')}`;
};
// Sheaves set up against each other in rows on whatever has just been cut. y(x, z): the ground; b: in the frame of h.
export function sheaves(b, h, f, day, y) {
  for (const o of standing(h, f, day)) {
    if (o.what !== 'stubble' || o.days > DRY) continue;
    const across = Math.max(1, Math.round(o.wide / 5)),
      along = Math.floor((2 * f.d - 3) / 3.6);
    for (let i = 0; i < across; i++)
      for (let j = 0; j < along; j++) {
        const r = q => hash(o.n * 31 + i * 7 + j, q, seedOf(h, f)),
          u = o.u + ((i + 0.5) / across - 0.5) * o.wide + 0.5 * (r(1) - 0.5),
          v = (j + 0.5) * 3.6 - f.d + 1.5 + 0.7 * (r(2) - 0.5);
        if (r(3) < 0.12 || depth(f, u, v) < 0.8) continue;
        const [X, Z] = place(f, u, v),
          x = f.x + X,
          z = f.z + Z;
        stook(put(b, x, y(x, z), z, r(4) * 3.14));
      }
  }
}
// Four sheaves, each tied below the ears, leaning together.
function stook(b) {
  for (const a of [0.2, 1.7, 3.4, 4.9]) {
    const q = put(b, Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2, 1.5708 - a),
      o = { mat: STRAW, pitch: -0.2, solid: false };
    q.block(0, -0.06, 0.1, 0.36, 0.72, 0.36, { ...o, tx: 0.5, tz: 0.5 });
    q.block(0, 0.63, -0.03, 0.17, 0.36, 0.17, { ...o, tx: 2.3, tz: 2.3 });
  }
}
