// What everybody has in common who belongs to somebody else for bread and a roof, whoever it is they belong to: a great house in a city (bound.js), the house that owns a village (lives/lords.js),
// an order with a place of its own. They are a people of a kind, with a name, a mark, and something they believe: most of them go along with it, and not only because they have to.
// Whoever keeps such people goes on keeping its own list, because a household in a city, a family in a village and a man at a gate are not written down alike. Nothing is kept in here.
//
// Their two ways. Which of them it is, is settled once for each place, by its word.
//   breadfolk   bread is a promise. Whoever has eaten at a door belongs behind it, and so does the door to them. Nobody eats before the first piece lies on the step.
//   the bound   everybody is tied to somebody, and only they know to whom. They wear a rope, and tie a knot in it for every year. Nobody falls who is tied.
// How many of them hold with it is faith, 0 to 1. It grows where they are kept well and have been for long, and is gone fast where they go hungry. Where it is high hardly anybody runs or
// rises, and when they are let go some of them stay.
export const WAYS = {
    breadfolk: {
      wish: 'to belong behind a door',
      rite: 'step', // at noon they stand until the first piece lies on the step
      says: [
        'The first piece is for the step. Then we eat. Somebody who eats first has forgotten whose it is.',
        'Bread is a promise. They keep it at noon, and we keep it for the rest of the day.',
        'In the year when nothing grew there was one door that was open. That is where we come from, all of us.',
        'You do not throw bread away. You do not count it either. You say whose it is.',
        'Those who buy theirs eat it alone. I have seen it. They do not even look up.',
      ],
      doubts: [
        'I put the first piece on the step like everybody. The dogs have it before we have sat down.',
        'They say the door was open in the bad year. They do not say who had shut all the others.',
      ],
      stays: 'They were told that they could go. They asked who would lay the first piece on the step.',
    },
    'the bound': {
      wish: 'to be tied to somebody who stands',
      rite: 'knot', // in the evening they stand together, and who has a year behind them ties it
      says: [
        'Everybody is tied to somebody. We are the ones who know to whom.',
        'One knot for every year. My mother’s rope was so short at the end that we had to tie it for her.',
        'Nobody falls who is tied. Look at those who are not.',
        'When one of us dies the rope is opened, knot by knot, and everybody says what they remember of that year.',
        'A lord is tied as well. He has to hold the other end, and he can never put it down.',
      ],
      doubts: [
        'I tie the knot like the others. I tie it so that it would open.',
        'They say that he holds the other end. I have pulled at it. Nobody noticed.',
      ],
      stays: 'They were told that they were free. They looked at the rope, and then they went on carrying.',
    },
  },
  WORDS = Object.keys(WAYS);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
  tidy = v => Math.round(v * 1000) / 1000,
  // what a house has given out: madder, weld, woad, alder, a green out of two pots, and what is left in the last one
  COLOURS = [0x7c3a2a, 0x8f7434, 0x3d4f6c, 0x38302c, 0x4a5f3e, 0x62405a];
// The colour of their forearms. id: of whoever they belong to, with its number at the end.
export const hue = id => COLOURS[(parseInt(String(id).replace(/^\D+/, '')) * 7) % COLOURS.length];
export const way = word => WAYS[word] ?? WAYS.breadfolk;
// How many hold with it, one day later. care: 0..1, how well they are kept; years: for how long there have been such people there; hungry: 0..1.
export function believes(faith = 0.2, { care = 0.5, years = 0, hungry = 0 } = {}) {
  const to = clamp(0.1 + 0.55 * care + 0.3 * Math.min(1, years / 25) - 0.8 * hungry);
  return tidy(faith + (to - faith) * (to < faith ? 0.02 : 0.006));
}
// What is left of wanting to run, or to rise, where so many hold with it.
export const restless = faith => 1.3 - 0.9 * clamp(faith ?? 0.2);
// Who stays, when everybody may go. u: a number of chance, 0..1, for each of them.
export const stays = (faith, u) => u < 0.5 * clamp((faith ?? 0) - 0.35);
// What somebody says of it. u, v: two numbers of their own, 0..1: whether they hold with it, and which of the things one says.
export function creed(word, faith, u, v) {
  const w = way(word),
    l = u < faith ? w.says : w.doubts;
  return l[Math.floor(v * l.length)];
}
