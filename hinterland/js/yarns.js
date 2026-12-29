// What somebody says who tells what has happened to them. Nothing is made up here: who, where, how deep, how near and what for come out of the moment
// (base/memory.js), and the sentence only holds them together. There is no line for somebody to whom nothing has happened.
//   yarn(m, call, day)       m: a moment as the one who tells it has it, call(id, m): what somebody is called, day: today
//   bicker(why, n)           what two say to each other who are about to go at it: [the one, the other]
import { hash } from 'base/random.js';

const DEEP = [[14, 'over my shoes'], [30, 'halfway to my knees'], [48, 'up to my knees'], [66, 'over my knees'], [88, 'up to my belt'], [999, 'up to my ribs']], // prettier-ignore
  deep = cm => DEEP.find(([n]) => cm < n)[1],
  FOR = { cards: 'the cards', cheat: 'the cards', debt: 'money', grudge: 'something old', elbow: 'an elbow', beer: 'nothing at all' }, // prettier-ignore
  GOODS = { food: 'the food', wood: 'the wood', iron: 'the iron', arms: 'the arms', coin: 'the money', goods: 'everything in it' }, // prettier-ignore
  up = s => s[0].toUpperCase() + s.slice(1);
export function yarn({ facts, ...o }, call, day) {
  if (!facts?.kind) return null;
  const m = { ...o, ...facts },
    one = l => l[Math.floor(hash(+String(m.id).replace(/\D/g, ''), 3, 2131) * l.length)],
    ago = Math.floor(day) - Math.floor(m.day),
    when = ago < 1 ? 'tonight' : ago < 3 ? 'the other night' : ago < 9 ? 'a few days ago' : ago < 24 ? 'a couple of weeks ago' : ago < 96 ? 'earlier this year' : ago < 192 ? 'last winter' : 'years back', // prettier-ignore
    // where they were: beside some place, or only so far from here
    by = m.place ? `near ${m.place}` : m.far ? (m.far > 350 ? 'a long way down the road' : 'not three hundred steps from this door') : 'out there', // prettier-ignore
    mine = m.by === undefined, // else it was done to them
    they = call(mine ? m.to : m.by, { facts });
  switch (m.kind) {
    case 'snow':
      return one([
        `It was ${deep(m.deep)} ${by}, and it had only begun.`,
        `${up(when)} I walked ${m.far} steps in snow ${deep(m.deep)}. I counted them. It was something to do.`,
        `I could not see my own hands ${by}. The snow was ${deep(m.deep)}, and then I smelled the smoke from here.`, // prettier-ignore
      ]);
    case 'rescue':
      return mine
        ? one([
            `I fell over ${they} ${by}. I took it for a log. Then the log said something.`,
            `${they} was sitting in the snow ${by}, quite comfortable. That is how it goes, at the end. I got them up.`, // prettier-ignore
            `I carried ${they} here from ${by}, ${ago < 1 ? 'tonight' : when}. Heavier than they look.`,
          ])
        : one([
            `${they} saved my life ${when}. I was down in the snow ${by}, and I had stopped being cold.`,
            `I would be out there yet, ${by}, if ${they} had not come by. ${they}! Whatever they drink, I pay.`, // prettier-ignore
            `The snow was ${deep(m.deep)} and I sat down in it, only for a moment. ${they} dragged me here by the collar.`, // prettier-ignore
          ]);
    case 'beast': {
      const did = { shouted: 'I shouted at it, and it stood still, and then it was not there', ran: 'I ran. You should not run, they say. I ran', 'kept quiet': 'I kept walking and did not look round again' }[m.did]; // prettier-ignore
      return one([
        `There was something ${by}, beside the road, ${m.near} steps off. It went when I went. ${did}.`,
        `Laugh if you like. Something came along behind me ${by}, in the dark, no more than ${m.near} steps away. ${did}.`, // prettier-ignore
        `It was too big for a dog. ${m.near} steps from me, ${by}, and it made no sound in the snow. ${did}.`, // prettier-ignore
      ]);
    }
    case 'robbed': {
      const what = m.goods?.length ? (GOODS[m.goods[0]] ?? m.goods[0]) : 'what I had';
      return `They stopped my cart ${by}, ${when}, and took ${what}. ${m.fell ? `${m.fell > 1 ? `${m.fell} of us` : 'One of us'} did not get up again.` : 'We let them have it. It was only a cart.'}`; // prettier-ignore
    }
    case 'fight':
      return mine
        ? one([
            `${they} and I went at it ${when}, about ${FOR[m.why] ?? 'the dice'}. I am still standing, as you see.`, // prettier-ignore
            `Ask ${they} how it was ${when}. No, do not. I hit harder than I meant to.`,
            `It was ${FOR[m.why] ?? 'the dice'}. It is always something. ${up(when)} I hit ${they}, and felt better for as long as it takes to sit down.`, // prettier-ignore
          ])
        : one([
            `This tooth? ${they}, ${when}. It was about ${FOR[m.why] ?? 'the dice'}. I had it coming, or half of it.`, // prettier-ignore
            `${they} knocked me down in here ${when}. I have not forgotten where I put it.`,
            `See this ear? It used to sit higher. ${they} did that ${when}, about ${FOR[m.why] ?? 'the dice'}.`,
            `${they} hits like a mule. I know, because ${when} I was where the mule was looking.`,
          ]);
    case 'quarrel':
      return `${they} and I had words ${when}, about ${FOR[m.why] ?? 'nothing'}. They were mostly the same word.`;
    case 'thrown out':
      return mine
        ? `I put ${they} out into the snow ${when}. It cools them.`
        : `They put me out ${when}, into snow ${deep(m.deep)}. She let me into the straw afterwards. I have been in worse company.`; // prettier-ignore
    case 'fire':
      return `I sat at a fire that was not mine, ${when}${m.what ? `, and was given ${m.what === 'food' ? 'something to eat' : `a ${m.what}`}` : ''}. I do not know who it was. One knows enough.`;
    case 'friends':
      return `${they} and I sat in here snowed in, ${when}. You learn what somebody is like when nobody can leave.`;
  }
  return null;
}
export const bicker = (why, n = 0) =>
  ({
    cards: ['That is every hand since supper!', 'Then stop playing.'],
    cheat: ['Show me your sleeve. Show me!', 'Show me yours!'],
    debt: [n ? `${n} coin. You have ${n} coin of mine!` : 'You owe me!', 'In this weather?'],
    grudge: ['You again. There is a whole room, and it has to be you.', 'I was here first.'],
    elbow: ['That was my beer. That was all of my beer.', 'Then drink it with your elbows in.'],
  })[why] ?? ['Say that again.', 'I said nothing!'];
