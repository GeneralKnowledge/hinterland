// In words: everything that happens when those from the wood come for the crown, and what they learn from the people they fetch (base/conquest.js, base/learning.js). Part of
// told.js: kind: f(e, { by, to, at }), a sentence. by, to: what the deed's two are called; at: the place it is about.
import { MINDS } from 'base/learning.js';
const men = n => (n === 1 ? 'one of them' : `${n} of them`),
  POST = { ear: 'who had the ruler’s ear', judge: 'who judged there', coin: 'who kept the coin there' };
export const CONQUERED = {
  // what they learn
  'took for what they know': (e, { by, to }) => `${by} came to ${to} at night and took ${e.name}${e.post ? `, ${POST[e.post]}` : `, ${MINDS[e.what].who}`}, and nothing else. They want to be taught.`, // prettier-ignore
  'came for somebody': (e, { by, to }) => `${by} came to ${to} at night for ${MINDS[e.what].who}, and somebody was awake.`, // prettier-ignore
  'learned it': (e, { by }) => `${by} can ${MINDS[e.what].can} now. ${e.name} has shown them how. ${MINDS[e.what].odd[e.odd] ?? ''}`.trim(), // prettier-ignore
  // one chief calls
  'called the others': (e, { by, to }) => `${e.name} of ${by} has sent to everybody who lives in the wood: whoever wants to eat out of a king’s bowl should come, and bring something to hit with. It is ${to} that is meant.`, // prettier-ignore
  'joined the horde': (e, { by, to }) => `${men(e.n)} from ${by} have gone over to ${to}.`,
  'soldiers ran to them': (e, { by, to }) => `soldiers of ${by} who were never paid have gone over to ${to}, ${e.n} so far.`, // prettier-ignore
  'a horde gathers': (e, { by, to }) => `there are more fires in the wood than anybody has counted before. ${by} have called, and ${e.n} have come. ${e.name} leads them, and speaks of ${to}.`, // prettier-ignore
  'fed the horde': (e, { by, to }) => `${by} came to ${to} by daylight and ate what was in the barn.`,
  // the king's child
  'took the heir': (e, { by, to }) => `${e.name}, ${e.child ? `${e.of}’s own child` : `of ${e.of}’s own blood`}, ${e.n} years old, rode out from ${to} and did not come back. The horse did. ${by} have a guest.`, // prettier-ignore
  'tried for the heir': (e, { by, to }) => `${by} lay in wait on the road from ${to} for ${e.name}, and came away with one fewer than they had been.`, // prettier-ignore
  'paid for the heir': (e, { to }) => `${e.name} has sent ${e.n} coin into the wood to ${to}, for ${e.of}.`, // prettier-ignore
  'kept both': (e, { by }) => `${by} have counted ${e.name}’s coin twice. ${e.of} is still with them.`,
  'would not pay': (e, { to }) =>
    `${e.name} will not give ${to} one coin for ${e.of}, and has said so aloud.`,
  'the heir came home': (e, { by, to }) =>
    `${e.name} is back in ${to}, after ${e.n} day${e.n === 1 ? '' : 's'} with ${by}${{ paid: '. It was paid for', 'let go': '. They had stopped looking, and the gate was open', left: '. There was nobody left to run from', fetched: ', on a soldier’s horse' }[e.how] ?? ''}.${e.n > 60 ? ' They eat with their hands now, and sleep on the floor.' : ''}`, // prettier-ignore
  // the field, and the wall
  'marched on the horde': (e, { by, to }) => `${e.n} soldiers of ${by} have gone into the wood after ${to}.${e.king ? ` ${e.name} rides in front, crown and all.` : ''}`, // prettier-ignore
  'the horde marches': (e, { by, to }) => `${by} are on the road, ${e.n} in all, with ${e.name} in front. They are going to ${to}, and do not hide.`, // prettier-ignore
  'stormed the city': (e, { by, to }) =>
    `${by} ran at the walls of ${to}, ${e.n} of them${e.opened === 'house' ? `, and ${e.name ?? 'somebody from a great house'} had a gate opened for them` : e.opened === 'people' ? ', and somebody from the poor streets had drawn the bolts' : e.opened === 'guard' ? ', and the watch at one gate looked the other way' : e.trebuchet || e.ram || e.throws ? `, with ${[e.ladders && 'ladders', e.ram && 'a ram', (e.trebuchet || e.throws) && 'stones from behind'].filter(Boolean).join(' and ')}` : e.ladders ? (e.ladders > 1 ? ', with ladders' : ', with ladders somebody had taught them to build') : ''}.`, // prettier-ignore
  'the horde is no more': (e, { by, to }) =>
    ({
      broke: `${e.name} were beaten${e.by === e.to ? ` by ${to}` : ''}, and ${e.n ? `${e.n} ran back into the trees` : 'nobody ran away'}.`,
      'fell apart': `${e.name} had eaten everything there was, and one morning most of the fires were cold. ${e.n} went home.`, // prettier-ignore
      scattered: `there is nobody left to lead ${e.name}, and those who had come went home.`,
    })[e.how] ?? `${by} have gone home.`,
  'took the city': (e, { by, to }) => `${to} has fallen. ${by} walked up the steps with mud on their feet, ${e.n} of them, and ${e.name} sat down first.`, // prettier-ignore
  // who has it now
  'took the seat': (e, { to }) => `${e.name} sits on the seat of ${to} in a wet hide${e.king ? `, where ${e.king} sat` : ''}, and nobody was asked.`, // prettier-ignore
  'a puppet on the seat': (e, { by, to }) => `${e.of}, ${e.n} years old, wears the crown of ${to}. ${e.name} of ${by} stands behind the seat and says what ${e.of} has just decided.`, // prettier-ignore
  'killed with their house': (e, { by }) =>
    `${by} had ${e.name === e.by ? 'somebody of the same name' : e.name} killed, for having been born in the wrong house.`,
  'leads them now': (e, { by, to }) => `${e.name} leads ${by} now, and so ${to} too.`,
  'is the law now': (e, { by, to }) => `it was called out in ${to} that everybody has to live as ${by} do. This time: ${e.says}.`, // prettier-ignore
  'judged their way': (e, { by, to }) => `${e.name} of ${to} was judged as ${by} do it: ${e.says}.`,
  'gathered in the square': (e, { by, to }) => `there was a fire on the market of ${to} that night, and drums. ${by} do there now what they used to do between the trees, and everybody has to look.`, // prettier-ignore
  'fought for the lead': (e, { by, to }) =>
    e.court
      ? `${e.name} went at ${e.of} with a knife, before the seat of ${to}. ${e.won ? `${e.of} is dead.` : `The spears of ${by} were quicker.`}`
      : `${e.name} and ${e.of} fought before the seat of ${to} over who leads ${by}. ${e.won ? e.name : e.of} got up again.`, // prettier-ignore
  'the city rose': (e, { by, to }) =>
    `${by} rose against ${to}${e.name ? `, and ${e.name} went first${e.puppet ? ', with the crown still on' : ''}` : ''}. ${e.dead ? `${e.dead} died` : 'Hardly anybody died'}, and ${e.won ? 'it was enough' : 'it was not enough'}.`, // prettier-ignore
  'the yoke is broken': (e, { by, to, side }) => {
    const y = e.years < 0.4 ? 'a season' : e.years < 1.5 ? 'a year' : `${Math.round(e.years)} years`,
      who = e.name ?? 'somebody else',
      s = { 'the people': `${side} has thrown out ${to}, after ${y}.`, 'the puppet': `${who} wears the crown of ${side} without anybody standing behind it. ${to} had ${y}.`, freed: `soldiers of ${by} have driven ${to} out of ${side}, after ${y}.`, 'lost it': `${who} has ${side} now, and ${to} have lost it, after ${y}.`, 'died out': `there is nobody left of those who came out of the wood and took ${side}. They had it for ${y}.`, 'grew like them': `nobody in ${side} can say any more who came out of the wood with ${to} and who was always there. It took ${y}.` }[e.how]; // prettier-ignore
    return s + (e.left ? ` One thing has stayed: ${e.left}.` : '');
  },
};
