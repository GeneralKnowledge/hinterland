// How long anything can run: one rule of breath, heat and strength for deer, wolves and people. No drawing in it, and nothing about who hunts whom.
//
//   const q = fresh('deer', { stout: 0.9 });                     each runner keeps one
//   v = run(q, dt, want, { warm, snow, wet, hurt, load });       want: how fast it would like to go. Comes back with how fast it can
//   spent(q)                                                     it can go no further, and stands
//
// Three things run out, each at its own pace:
//   wind   a sprint. Gone in under a minute, back in about as long.
//   heat   every stride makes some. An animal that gallops breathes in step with its legs and cannot pant, so it only cools when it stands or
//          walks; a person sweats and cools while running. That difference is the whole hunt.
//   worn   what the muscles live on. It does not come back before the next day.
//
// What is known of the real ones:
//   People of the Kalahari ran kudu down over 25 to 35 km, at 6 to 10 km/h on the whole, in under two hours to nearly five, at 39 to 42 degrees. Five
//   of ten hunts succeeded. Losing the trail was the main reason to give up; a tired animal takes shorter steps, kicks up more sand and rests more
//   and more often, bulls with heavy horns tire first, and the weakest leaves the herd and hides (Liebenberg 2006, Current Anthropology 47).
//   The same was done in many places, in great heat or on crusted snow, where it pays as well as other ways of hunting (Morin and Winterhalder
//   2024, Nature Human Behaviour 8).
//   Red deer hunted with hounds ran 19 km and for about three hours; what their muscles live on was used up. About half got away (Bateson and Bradshaw 1997;
//   Bateson, On the Human, 2009).
//   Wolves run 56 to 64 km/h for some kilometres and lope at 8 or 9 for hours, and mostly fail (nps.gov/yell; Wikipedia, Hunting behavior of gray wolves).
//
// A day here is much shorter than a real one, and so is a hunt: three hours of the world's clock are about four and a half minutes. Speeds are
// those that legs are drawn at, so what counts is who is faster than whom, and for how long.
import { smooth } from './random.js';

// top: metres a second in a sprint, as in life (paces.js); of: the speed the next figures are for; steady: what it can keep up; wind: seconds of sprint; heat: seconds at that speed until it can no longer, on a mild
// day; cool: seconds to lose all of that standing still; sweat: how much of that goes on while it runs; worn: seconds at that speed until its strength is gone. sprints: it hunts by sprinting in turns; a person
// keeps one pace and runs only at the very end.
export const RUNNERS = {
  deer: { top: 17, of: 9.8, steady: 7, wind: 5.3, heat: 92, cool: 330, sweat: 0.1, worn: 330 },
  calf: { top: 14, of: 8.8, steady: 6, wind: 4.5, heat: 70, cool: 330, sweat: 0.1, worn: 200 },
  wolf: {
    sprints: true,
    top: 15.5,
    of: 9.4,
    steady: 6.6,
    wind: 5.5,
    heat: 190,
    cool: 150,
    sweat: 0.4,
    worn: 900,
  },
  person: { top: 8, of: 8, steady: 6.6, wind: 26, heat: 210, cool: 120, sweat: 0.75, worn: 1500 },
};
export const fresh = (kind, { stout = 1 } = {}) => ({ kind, stout, wind: 1, heat: 0, worn: 0 });
export const spent = q => q.heat >= 1 || q.worn >= 1;
// 0 rested, 1 about to drop: what shows in how it holds its head, how long its steps are, and how near it lets somebody come.
export const tired = q =>
  Math.min(1, Math.max(smooth(0.45, 1, q.heat), smooth(0.55, 1, q.worn), 0.35 * (1 - q.wind)));
// How fast it can go at this moment.
export function best(q, { snow = 0, hurt = 0 } = {}) {
  const K = RUNNERS[q.kind];
  if (spent(q)) return 0;
  const steady = K.steady * (1 - 0.45 * smooth(0.6, 1, q.heat)) * (1 - 0.35 * smooth(0.5, 1, q.worn)),
    sprint =
      (K.top - K.steady) *
      smooth(0, 0.3, q.wind) *
      (1 - smooth(0.55, 0.95, q.heat)) *
      (1 - 0.7 * smooth(0.4, 1, q.worn));
  return (steady + sprint) * (1 - 0.35 * snow) * (1 - 0.4 * hurt);
}
// warm: 0 a frosty night, 0.5 a mild day, 1 the middle of a hot one. snow: 0..1 how deep, for its legs. wet: it stands in water. hurt: 0..1. load: 0..1 of what it can carry.
export function run(q, dt, want, how = {}) {
  const K = RUNNERS[q.kind],
    { warm = 0.5, snow = 0, wet = false, hurt = 0, load = 0 } = how,
    v = Math.min(want, best(q, how)),
    // the cost goes up faster than the speed does
    work = (v / K.of) ** 1.4 * (1 + 0.7 * snow + 0.5 * load),
    still = 1 - smooth(0.12 * K.of, 0.4 * K.of, v),
    air = (wet ? 2.5 : 1) * (1.5 - warm);
  if (v > K.steady)
    q.wind = Math.max(0, q.wind - (((v - K.steady) / (K.top - K.steady)) * (dt / K.wind)) / q.stout);
  else q.wind = Math.min(1, q.wind + (dt / (K.wind * 1.4)) * (1 - 0.7 * (v / K.steady)) * (1 - 0.6 * q.heat));
  q.heat += ((work * (0.65 + 0.7 * warm)) / K.heat / q.stout) * dt;
  q.heat -= (air * (still + (1 - still) * K.sweat) * dt) / K.cool;
  q.worn += ((work * (1 + hurt)) / K.worn / q.stout) * dt;
  // once it has had to stand, it takes a while before it can go on
  if (q.heat >= 1) q.down = true;
  else if (q.heat < 0.72) q.down = false;
  q.heat = Math.min(1, Math.max(0, q.heat));
  q.worn = Math.min(1, q.worn);
  return q.down ? Math.min(v, 0.9) : v;
}
// Hours on: as good as new after a night, and strength comes back more slowly than breath.
export function rest(q, days) {
  q.wind = 1;
  q.heat = Math.max(0, q.heat - days * 12);
  q.worn = Math.max(0, q.worn - days * 1.6);
  q.down = false;
}
