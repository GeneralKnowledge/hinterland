// Whoever leads a side decides beforehand how it fights: in what order, at what pace, with something held back or not. They try it out in their head: a small
// battle by the very same rules (battle.js, charge.js) for every way they can think of, against what they believe the others are and will do. Nothing says which
// order is good; that comes out of it, and it is another one on a slope, against spears, or with fewer men.
//   skill  0 to 1: how many ways they think of, and how near the truth is what they believe about the others. Somebody without any thinks of one, and that is running at them
//   rash   0 to 1: how little their own dead count with them
//   past   what they have seen come of it, [{ form, comes, went: -1 to 1, how much better than hoped, day }]: what cost them a battle they do not lightly try again, whatever they work out
const { min, max, round } = Math;
export const ORDERS = [
  { form: 'line', comes: 'charges' },
  { form: 'wall', comes: 'holds' },
  { form: 'deep', comes: 'charges' },
  { form: 'wedge', comes: 'charges' },
  { form: 'wall', comes: 'walks' },
  { form: 'line', comes: 'charges', back: 0.25 },
  { form: 'line', comes: 'runs' },
  { form: 'loose', comes: 'runs' },
];
const HEADS = 36; // as many as somebody can keep apart in their head stand for all of them
// us, them: sides as muster() in hinterland/js/lines.js takes them, { n, drill, arms, bows }; hill: more than 0 when we stand above; tries(ours, theirs, hill, seed): fights it
// out and gives { us, them }, the parts of each side that are left; r: luck. Gives one of ORDERS, with why: what they saw.
// must: standing still is no way out, since the others stand too
export function decide(
  { skill = 0.5, rash = 0.3, past = [] },
  us,
  them,
  hill,
  tries,
  r = Math.random,
  must = false,
) {
  const n = 1 + round(skill * (ORDERS.length - 1)),
    off = 0.6 * (1 - skill),
    // how many they think there are, and what they think they will do: mostly what anybody does
    many = max(1, them.n * (1 + off * (r() * 2 - 1))),
    k = min(1, HEADS / max(us.n, many)),
    small = (S, n) => ({ ...S, n: max(3, round(n * k)), bows: round((S.bows ?? 0) * k) }),
    foe = { ...small(them, many), ...(must ? {} : ORDERS[0]) };
  const seen = ORDERS.slice(0, n)
      .filter(o => !must || o.comes !== 'holds')
      .map(o => ({ ...o, went: [] })),
    // goes through it once more in their head
    thinks = o => {
      const { us: a, them: b } = tries({ back: 0, ...small(us, us.n), ...o }, foe, hill, 1 + 31 * ORDERS.findIndex(q => q.form === o.form && q.comes === o.comes && q.back === o.back) + 7 * o.went.length), // prettier-ignore
        was = past.filter(q => q.form === o.form && q.comes === o.comes),
        felt = was.reduce((s, q) => s + q.went, 0) / (1 + was.length);
      o.went.push(a * (1 - 0.7 * rash) - b);
      o.v = o.went.reduce((s, v) => s + v, 0) / o.went.length + 0.35 * felt + (o.comes === 'charges' ? 0.25 * rash : 0); // prettier-ignore
    },
    by = (a, b) => b.v - a.v;
  seen.forEach(thinks);
  // what looked best is thought over again, the longer the better they are at it
  for (let i = round(5 * skill); i > 0; i--) thinks(seen.sort(by)[0]);
  const best = seen.sort(by)[0];
  return {
    form: best.form,
    comes: best.comes,
    back: best.back ?? 0,
    hoped: best.went.reduce((s, v) => s + v, 0) / best.went.length,
    thought: seen,
  };
}
// And afterwards they know more. went: how it went, -1 to 1. What stays with them is how far that was from what they had hoped: a battle that nobody could have won
// does not speak against the order it was fought in.
export function learns(who, order, went, day = 0) {
  (who.past ??= []).push({
    form: order.form,
    comes: order.comes,
    went: max(-1, min(1, went - (order.hoped ?? 0))),
    day,
  });
  if (who.past.length > 12) who.past.shift();
}
