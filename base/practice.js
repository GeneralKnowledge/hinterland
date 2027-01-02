// What somebody who boxes has learnt besides being good at it: seven things that the body knows, each of them by having done it and by nothing else. No points are given out. How
// much of what they did is counted by the boxing itself (Boxer.did in boxing.js), what it changes there is small (Boxer.knows), and this is how the one becomes the other.
//   learns(knows, did, { well, fed, tired })   after an hour of it. Changes knows, and gives what has grown past a step: [{ what, step }]
//   fades(knows, last, day)    what has not been done for a while goes, slowly
//   shows(dials)               what somebody else is good at, and so can show: one of KNOWS. wants(knows, did): what they lack most, of what they try to do
//   steps(v)                   0 nothing yet, 1 begun, 2 it is there, 3 it is theirs, 4 others talk of it
//   strains(today, worn)       what it does to somebody who goes on when it is enough: 0 nothing, or how badly
const { min, max, floor } = Math,
  clamp = (v, a = 0, b = 1) => max(a, min(b, v));
export const KNOWS = ['reach', 'hooks', 'kicks', 'sets', 'feet', 'breath', 'tired'];
// So much of each is a good hour.
const HOUR = { reach: 15, hooks: 12, kicks: 7, sets: 7, feet: 16, breath: 75, tired: 20 },
  LEARNS = 0.1,
  STEPS = [0.1, 0.28, 0.5, 0.72],
  REMEMBERS = 4; // days
export const ENOUGH = 3; // times a day, and from then on it is too much
export const steps = v => STEPS.filter(s => v >= s).length;

export function learns(knows, did, { well = 1, fed = true, worn = 0, over = 0 } = {}) {
  const grown = [];
  for (const k of KNOWS) {
    const n = min(1.4, (did[k] ?? 0) / HOUR[k]);
    if (n < 0.12) continue;
    const was = knows[k] ?? 0,
      // nothing goes in any more once one is tired enough; only being tired is learnt by that
      fresh = k === 'tired' ? 1 : (1 - 0.5 * min(1, worn)) * (over > 0 ? 0.4 : 1);
    knows[k] =
      Math.round(1000 * min(0.95, was + LEARNS * n * (1 - was) * well * (fed ? 1 : 0.5) * fresh)) / 1000;
    if (steps(knows[k]) > steps(was)) grown.push({ what: k, step: steps(knows[k]) });
  }
  return grown;
}
// last: on which day each was last done
export function fades(knows, last, day) {
  for (const k of KNOWS)
    if (knows[k] > 0 && day - (last[k] ?? day) > REMEMBERS)
      knows[k] = Math.round(1000 * knows[k] * 0.985) / 1000;
}
export function shows({ skill = 0.5, strong = 0.5, tough = 0.5, quick = 0.5, style } = {}) {
  if (style === 'kicker') return 'kicks';
  const l = [['hooks', strong], ['tired', tough], ['feet', quick], ['sets', skill + 0.05], ['reach', (skill + quick) / 2 + 0.04]]; // prettier-ignore
  return l.sort((a, b) => b[1] - a[1])[0][0];
}
export function wants(knows, did) {
  return KNOWS.filter(k => k !== 'kicks' || (did?.kicks ?? 0) > 1).sort((a, b) => (knows[a] ?? 0) - (knows[b] ?? 0))[0]; // prettier-ignore
}
export function strains(today, worn) {
  const over = today - ENOUGH;
  return over < 0 ? 0 : clamp(0.12 * (over + 1) + 0.5 * max(0, worn - 0.35), 0, 0.6);
}
// Of what was done with a stone, on a rope or round the sand, which the boxing does not count: n: how well, 1 as for most.
export const OTHER = { stones: n => ({ hooks: 5 * n }), rope: n => ({ breath: 45 * n }), sand: n => ({ feet: 9 * n, breath: 75 * n, tired: n > 0.9 ? 6 : 0 }) }; // prettier-ignore
