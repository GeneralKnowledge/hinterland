// What somebody says who asks about a thing (base/needs.js turn()): put together from the ask alone, the good, how many, by when, the other place and
// whoever moved it, and because() of the deed behind it. Nothing here is written for one good: a good that has only its entry in base/everyday.js is
// said as well as eggs. A few frames for each way an ask can turn, and which one by the ask's id.
//   says(a, { name, book, day }) => ['I need 6 eggs ...', 'That was after ...']
import { GOODS, some } from 'base/everyday.js';
import { because } from './told.js';

const cap = s => s[0].toUpperCase() + s.slice(1),
  // w: { them: '6 eggs', many: 'eggs', when, pay, to, foe }
  FRAMES = {
    lack: [
      w => `I need ${w.them}, ${w.when}. ${w.pay} in coin, to whoever brings them.`,
      w =>
        `${cap(w.them)}. That is all I am short of. There are ${w.pay} in coin in it, if they come ${w.when}.`,
      w =>
        `Have you any ${w.many}? I need ${w.them}, and I would give ${w.pay} in coin. ${cap(w.when)}, if it can be.`,
    ],
    spare: [
      w =>
        `I have more ${w.many} than this house can eat before they go off. Take ${w.them}, sell them where they are wanted, and bring me ${w.pay} in coin. What is over is yours.`,
      w =>
        `Somebody must want ${w.many}. Not here: here everybody has ${w.many}. Take ${w.them} off my hands, and bring me ${w.pay} in coin for them, ${w.when}.`,
      w =>
        `${cap(w.them)}, and nobody to eat them. If you know anybody who will take them, I want ${w.pay} in coin and you can keep the rest.`,
    ],
    carry: [
      w =>
        `These are for ${w.to}, where they have none. ${cap(w.them)}. Would you carry them there? ${w.pay} in coin for your trouble.`,
      w =>
        `I said I would send ${w.them} to ${w.to}, and here they are, and here I am. If you are going that way, there are ${w.pay} in coin in it.`,
      w =>
        `${cap(w.them)} for ${w.to}, ${w.when}. I cannot leave the house. ${w.pay} in coin, and they will thank you there too.`,
    ],
    back: [
      w =>
        `${w.foe} of ${w.to} took ${w.them} from us, and everybody saw it. I want them back, ${w.when}. ${w.pay} in coin, if you bring them.`,
      w =>
        `${cap(w.them)}. ${w.foe} came over from ${w.to} and walked off with them. Bring them back, or as many, and there are ${w.pay} in coin.`,
      w =>
        `I know who has our ${w.many}: ${w.foe}, in ${w.to}. I only want them back. ${w.pay} in coin, ${w.when}.`,
    ],
    find: [
      w =>
        `${cap(w.them)} have gone from our shelf, and nobody saw who took them. Find out who it was, and there are ${w.pay} in coin.`,
      w =>
        `Somebody has had our ${w.many}. ${cap(w.them)}, gone in the night. I would give ${w.pay} in coin to know who.`,
      w =>
        `${cap(w.them)} were here, and now they are not. Somebody knows where they went. ${w.pay} in coin for a name.`,
    ],
    hush: [
      w =>
        `If anybody from ${w.to} asks about ${w.them}, you saw nothing. ${w.pay} in coin says you saw nothing.`,
      w =>
        `You were not here, and you do not know anything about any ${w.many}. Here are ${w.pay} in coin, for not knowing it.`,
      w => `There is talk in ${w.to} about ${w.them}. Do not add to it. ${w.pay} in coin.`,
    ],
  };
// The words of an ask, as the one who asks would say them, and why, where they have not said so already: whoever has too few or too many. Nobody who
// asks for silence says what it is about, and whoever asks who it was does not know.
export function says(a, { name, book, day }) {
  const dir = a.dir ?? 'lack',
    G = GOODS[a.good],
    e = a.e != null ? book?.get(a.e) : null,
    left = Math.ceil(a.until - day),
    w = {
      them: some(a.good, a.n),
      many: G.many,
      when: left <= 1 ? 'by tonight' : `within ${left} days`,
      pay: a.pay,
      to: a.to ? name(a.to) : 'the next place',
      foe: a.foe ?? 'somebody',
    },
    l = FRAMES[dir],
    text = [l[a.id % l.length](w)],
    why = e && (dir === 'lack' || dir === 'spare') && because({ kind: 'ask', why: [a.e] }, name, book);
  if (why) text.push(why);
  return text;
}
