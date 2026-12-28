// What is written in the book of what happened (base/ledger.js), said in words. name(id): what a place, a side or a gang is called.
import { RANKS } from 'base/trade.js';
const who = (id, name) => (id === 'you' ? 'you' : id ? name(id) : 'nobody knows who'),
  HEIR = {
    ruler: {
      good: 'They say this one is fair.',
      bad: 'Nobody says anything about this one out loud.',
      middling: 'Nobody expects much either way.',
    },
    commander: {
      good: 'The guards stand straighter already.',
      bad: 'The guards are not impressed.',
      middling: 'The guards are waiting to see.',
    },
  },
  SEAT = { ruler: 'ruler', commander: 'commander' };
export function told(e, name, when) {
  const by = who(e.by, name),
    to = who(e.to, name),
    at = when ? when + ': ' : '',
    up = s => at + s[0].toUpperCase() + s.slice(1);
  switch (e.kind) {
    case 'robbed':
      return up(
        e.by === 'you'
          ? `you robbed a cart belonging to ${to}.`
          : `a cart ${e.node ? `from ${name(e.node)} ` : ''}was robbed${e.dead > 0 ? `, and ${e.dead} died` : ''}.`,
      );
    case 'tavern fight':
      return up(`${e.who} and ${e.of} fought in the tavern in ${name(e.node)}, ${{ debt: `over ${e.n} coin`, cheat: 'over the dice', grudge: 'as they do', beer: 'over nothing' }[e.what]}.`); // prettier-ignore
    case 'fight':
      return up(`${by} fought ${to}${e.dead ? ` and ${e.dead} died` : ''}.`);
    case 'gathered':
      return up(`${e.name ?? 'a gang'} took to the wild.`);
    case 'broken':
      return up(`${e.name ?? 'a gang'} was broken up${e.by ? ` by ${by}` : ' by hunger'}.`);
    case 'asked':
      return up(`${e.name} asked you to find out what became of a cart, for ${to}.`);
    case 'given a gift':
      return up(`${e.by} gave you ${e.name}.`);
    case 'stopped waiting':
      return up(`${e.by} stopped waiting by the road outside ${to}.`);
    case 'built':
      return up(`${by} built ${`a ${e.what === 'shaped' ? 'cabin' : e.what}`}.`);
    case 'moved in':
      return up(`${e.name} moved into an empty cabin.`);
    case 'given':
      return up(`${by} let ${e.name} keep a cabin.`);
    case 'left':
      return up(`${e.name} moved on.`);
    case 'new homestead':
      return up(`${e.name} began a homestead beside ${name(e.to)}.`);
    case 'became a hamlet':
      return up(`${name(e.to)} has grown to five houses, and people call it ${e.name}.`);
    case 'stole crops':
      return up(`${by} took ${e.what} from the garden of ${e.name}.`);
    case 'settled land':
      return up(`${e.name} began to farm new land.`);
    case 'claimed':
      return up(`${by} took a ${e.what === 'shaped' ? 'cabin' : e.what} that was yours.`);
    case 'burnt':
      return up(
        `${e.by ?? 'somebody'} set fire to ${e.to === 'you' ? 'your cabin' : 'a cabin'}. The walls still stand.`,
      );
    case 'mended':
      return up(`${by} mended an old cabin.`);
    case 'cleared':
      return up(`${by} met ${e.n} people in the deep forest who will not wait there again.`);
    case 'murdered':
      return up(`${by} killed ${e.name} in ${to}.`);
    case 'killed':
      return up(`${by} killed ${e.name}, who worked at ${to}.`);
    case 'helped':
      return up(`${by} fought beside ${to}.`);
    case 'fed':
      return up(`${by} brought food to ${to} when there was none.`);
    case 'bad harvest':
      return up('the rains failed, and there was little to bring in.');
    case 'hungry':
      return up(`${name(e.to)} was going hungry.`);
    case 'road given up':
      return up(`${e.name} of ${name(e.by)} would not take the road any more.`);
    case 'left empty':
      return up(`the last people left ${name(e.to)}.`);
    case 'settled':
      return up(`people settled in ${name(e.to)} again.`);
    case 'trader killed':
      return up(`${e.name}, who drove for ${name(e.to)}, was killed on the road${e.by ? ` by ${by}` : ''}.`);
    case 'sworn':
      return up(
        `${e.name} of ${name(e.by)} went after ${to}, for ${e.of}, their ${e.is === 'son' || e.is === 'daughter' ? 'parent' : e.is === 'father' || e.is === 'mother' ? 'child' : e.is === 'cousin' ? 'cousin' : 'kin'}.`,
      );
    case 'sent':
      return up(`${name(e.by)} sent ${RANKS[e.rank]?.name ?? 'somebody'} after ${to}.`);
    case 'accused':
      return up(`${name(e.by)} found its dead, and the men of ${to} standing over them.`);
    case 'slain':
      return up(`${e.name}, ${SEAT[e.what]} of ${to}, was killed by ${by}.`);
    case 'died':
      return up(`${e.name}, ${SEAT[e.what]} of ${to}, died at ${e.age}.`);
    case 'overthrown':
      return up(`${e.by} put ${e.name} out and took ${to}.`);
    case 'crowned':
      return up(`${e.name} became ${SEAT[e.what]} of ${name(e.by)}. ${HEIR[e.what][e.sort]}`);
    case 'hoard found':
      return up(`${by} opened a shed in ${to}, and ${e.name} had been keeping grain in it.`);
    case 'thief found':
      return up(`${by} opened a shed in ${to}, and it was full of what ${e.name} had stolen.`);
    case 'arms missing':
      return up(`they counted the armoury of ${to}, and ${e.n} spears were not there.`);
    case 'arms back':
      return up(`the spears that were missing in ${to} are back${e.by === 'you' ? ', because of you' : ''}.`);
    case 'arms found':
      return up(`guards of ${to} found their own spears in a robbers' camp.`);
    case 'hanged':
      return up(`${e.name} was hanged in ${to} for selling the city's spears${e.wrong ? '. Not everybody believes it' : ''}.`); // prettier-ignore
    case 'cleared':
      return up(`${e.name} was let go in ${to}. It had been somebody else.`);
    case 'arms stolen':
      return up(`arms were stolen from ${to}.`);
    case 'armoury burnt':
      return up(`the armoury of ${to} burnt.`);
    case 'war':
      return up(`${by} went to war with ${to}.`);
    case 'peace':
      return up(
        `${by} and ${to} stopped fighting${e.won ? `, with ${name(e.won)} on top` : ', both worn out'}.`,
      );
    case 'marched':
      return up(`${e.n} marched out of ${by}, for ${name(e.node)}.`);
    case 'goods returned':
      return up(`${by} brought ${to} the ${e.what} it had lost${e.half ? ', or half of it' : ''}.`);
    case 'opened its gate':
      return up(`${by} was hungry, and opened its gate to ${to}.`);
    case 'informed on':
      return up(`you said ${e.name}'s name to somebody who wrote it down.`);
    case 'taken away':
      return up(`${e.name}, who baked in ${to}, was taken away for sending bread to ${name(e.node)}.`);
    case 'burnt':
      return up(`the men of ${by} burnt ${to}.`);
    case 'foraged':
      return up(`the men of ${by} took all there was at ${to}.`);
    case 'set out':
      return up(
        `${e.name} left ${name(e.by)} ${{ fetch: 'to get back what was stolen', bread: `to ask for bread in ${name(e.to)}`, plea: `to complain in ${name(e.to)}`, cure: 'to fetch medicine', proof: 'to clear somebody they know' }[e.what]}.`,
      );
    case 'fetched':
      return up(`${e.name} of ${name(e.by)} crept into the camp of ${name(e.from)} and took the ${{ food: 'grain', wood: 'timber', wares: 'cloth and pots' }[e.what] ?? e.what} back.`); // prettier-ignore
    case 'bread given':
      return up(`${by} gave ${e.name} bread for ${to}${e.war ? ', in the middle of the war' : ''}.`);
    case 'bread stolen':
      return up(`${e.name} of ${name(e.by)} took a sack of grain from ${to}.`);
    case 'heard':
      return up(`${e.who ?? by} listened to ${e.name} of ${to}, and promised guards for the road.`);
    case 'not heard':
      return up(`${e.name} of ${to} walked all the way to ${name(e.by)}, and nobody there listened.`);
    case 'came home':
      return up(`${e.name} came home to ${name(e.by)} with the ${{ food: 'grain', wood: 'timber', wares: 'cloth and pots' }[e.what] ?? e.what}.`); // prettier-ignore
    case 'came home empty':
      return up(`${e.name} came home to ${name(e.by)} with nothing.`);
    case 'got well':
      return up(`${e.who} in ${to} got well. ${e.by === 'you' ? 'You' : e.name} brought the medicine.`);
    case 'died waiting':
      return up(`${e.name} died in ${to}. ${e.of} had gone for medicine.`);
    case 'waylaid':
      return up(`${e.name} of ${to} was robbed on the road by ${by}, and left sitting there.`);
    case 'joined them':
      return up(`${e.name} left ${name(e.by)} to get something back from ${to}, and stayed with them.`);
    case 'never came back':
      return up(
        e.by
          ? `${e.name} of ${to} was killed by ${by}, on an errand for the town.`
          : `${e.name} left ${to} on an errand, and never came back.`,
      );
    case 'promise broken':
      return up(`you told ${e.name} of ${to} that you would see to it, and did not.`);
    case 'goods sold':
      return up(`${e.what} with the marks of ${to} on it was sold in ${name(e.node)}.`);
    case 'blamed':
      return up(
        `a badge of the guards of ${by} was found beside a robbed cart, and ${to} would like to know why.`,
      );
    case 'cheated':
      return up(`${by} kept money that belonged to ${to}.`);
    case 'plot shown':
      return up(`${by} was caught trying to set ${to} against its own city.`);
    case 'taken':
      return up(`${by} took ${name(e.node)} from ${to}.`);
    case 'sacked':
      return up(`${by} got into ${to} and emptied its armoury.`);
    case 'went over':
      return up(
        `${name(e.by)} had enough of ${name(e.from)}${e.name ? ` and of ${e.name}` : ''}, and went over to ${to}.`,
      );
    default:
      return up(`${e.kind}.`);
  }
}
