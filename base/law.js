// One law for every place and everybody, whoever is playing included: what a crime weighs, how earlier ones count, what is done about it, and what it
// takes to come back. Who rules decides how hard. Nothing here knows how a crime became known: whoever asks has to have seen or heard of it.
//   record: what somebody has been found guilty of in one place, [{ day, w }], kept by whoever judges there (lives/law.js, hinterland/js/law.js)
export const FADE = 288; // days until something that was judged no longer counts
export const CRIMES = {
  waived: 0.6, hushed: 0.7, bribed: 0.7, defaulted: 0.7, tookback: 0.8, theft: 1, squeezed: 1.1, embezzled: 1.3, struck: 1.1, forbidden: 1.1,
  unbidden: 1.2, robbed: 1.6, burnt: 5, killed: 8,
}; // prettier-ignore
// What is done, from the least to the most. All but the first are made known; the last two in front of everybody.
export const SENTENCES = ['warned', 'fined', 'shamed', 'banished'];
const STEPS = [1.3, 1.95, 2.6],
  clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
  part = v => Math.round(v * 100) / 100;

// How much one deed weighs. worth: in coin, where something was taken.
export const weight = (kind, worth = 0) => part((CRIMES[kind] ?? 0) * (kind === 'killed' ? 1 : 1 + clamp(worth, 0, 120) / 150)); // prettier-ignore
export const past = (record = [], day) => part(record.reduce((a, r) => a + r.w * Math.max(0, 1 - (day - r.day) / FADE), 0)); // prettier-ignore
// hard: 0 a mild ruler, 1 a hard one. lean: how much whoever judges is on their side, -1..1; more: what else they are known to have done meanwhile.
// Gives { kind, sum, need }: need is what it takes to come back (amends), in days.
export function sentence({ w, before = 0, more = 0, hard = 0.5, lean = 0 }) {
  const sum = part(
      (w + before + 0.5 * more) * (0.8 + 0.4 * clamp(hard, 0, 1)) * (1 - 0.35 * clamp(lean, -1, 1)),
    ),
    kind = SENTENCES[STEPS.filter(s => sum >= s).length];
  return { kind, sum, need: kind === 'banished' ? Math.round(clamp(14 * sum, 36, 140)) : 0 };
}
// A city's case, whoever stands there. judge: whoever has that post, or the ruler, { just, bold, greed }, each 0..1. cases: [{ kind, worth }], all that is
// known; record: as above; lean: how much the judge is on their side. Gives { kind, sum, need, w, fine }: w goes into the record, with the day.
export function tries({ cases, record = [], day, judge, lean = 0 }) {
  const { just = 0.5, bold = 0.5, greed = 0.5 } = judge ?? {},
    [w = 0, ...more] = cases.map(c => weight(c.kind, c.worth)).sort((a, b) => b - a),
    o = sentence({ w, more: more.reduce((a, x) => a + x, 0), before: past(record, day), hard: 0.35 + 0.5 * bold - 0.4 * (just - 0.5), lean }); // prettier-ignore
  return {
    ...o,
    w,
    fine: o.kind === 'warned' ? 0 : Math.round((6 + 9 * Math.min(o.sum, 12)) * (0.7 + 0.6 * greed)),
  };
}
// What a fine comes to. Whoever is only warned gives back what it was worth.
export const fine = (kind, worth, what) => Math.max(kind === 'warned' ? 2 : 6, Math.round({ killed: 60, struck: 8, burnt: 50 }[what] ?? worth * { warned: 1, fined: 1.5, shamed: 2, banished: 1.5 }[kind])); // prettier-ignore
// Making up for it, each in days of staying away. A day is a day; the rest is worth more, because it is harder.
export const AMENDS = { day: 1, paid: 10, kindness: 6, word: 8, wronged: 12 };
// o: { days, paid (yes or no), kindness (how often), word (how many speak for them), wronged (yes or no) }
export const amends = o => Math.round((o.days ?? 0) * AMENDS.day + (o.paid ? AMENDS.paid : 0) + Math.min(4, o.kindness ?? 0) * AMENDS.kindness + Math.min(3, o.word ?? 0) * AMENDS.word + (o.wronged ? AMENDS.wronged : 0)); // prettier-ignore
