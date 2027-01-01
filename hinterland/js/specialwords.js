// What is said in the meetings there is only one of (base/specials.js). In the same form as roadwords.js, and put with the others.
// w.q: the question that is asked just now, { ask, l: three answers }; w.said: what one has done oneself, as somebody else tells it.
import { ROADS } from './roadwords.js';

const ASKS = {
  ruler: (at, w) => `“Who sits on the seat in ${w.place(at)}?”`,
  boss: (at, w) =>
    `“There is a fire in the hills to the ${w.bear(at)}, and people round it. Whom do they ask?”`,
  lost: (at, w) => `“Somebody set out for ${w.place(at)}, and they have stopped looking down the road. What was the name?”`, // prettier-ignore
  near: () => '“If I got up and ran, where would I be first?”',
  most: () => '“In which of them would I be told most often to get out of the way?”',
};
// What is said after an answer: whether it was one, and the next question, if there is another.
const next = w => [w.was ? '“Yes,” they say, and take a pebble out of one pocket and put it into the other.' : '“No,” they say, and look as if that had been their fault.', ...(w.over ? [end(w)] : [w.q.ask])], // prettier-ignore
  end = w => w.did === 'right' ? (w.sum ? `“That was all three. Nobody has had all three.” They let down the rope, and count ${w.sum} in coin into your hand, slowly, in case you would say that it was not necessary.` : '“That was all three. Nobody has had all three.” They let down the rope. There was to have been a prize, but somebody had to eat.') : `“That was ${w.n ? (w.n === 1 ? 'one' : 'two') : 'none'} of three. It is round by the ditch for you.”${w.sum ? ` It costs ${w.sum} in coin, too. That is written down somewhere.` : ''}`; // prettier-ignore
const reply = i => ({
  do: w => `“${w.q.l[i]}.”`,
  tell: w => `Say: “${w.q.l[i]}.”`,
  says: next,
  heard: w => `“${w.q.l[i]},” they say, to hear what it sounds like. “I shall say that, and I shall look as if I had known it.”`, // prettier-ignore
});

Object.assign(ROADS, {
  rags: {
    calls: () => 'Somebody is coming along the road in a very good coat with somebody else’s coat over it.',
    met: w => w.asked ? [`${w.other} stands as one stands when somebody is holding one’s sleeve. Nobody is.`] : ['“You may go on,” says whoever it is. You had been going on. “No. Wait. Is that bread?”', 'They hold out a hand for it, with the palm down.'], // prettier-ignore
    asks: w => [`There is somebody by the road who told me that I might get up. I had not been sitting. ${w.other}, they said, as if I ought to say something.`, 'There is a line round the head, where the hair does not grow. As if from a hat. What hat is that heavy?'], // prettier-ignore
    ways: {
      ask: {
        do: '“Do I know you?”',
        tell: 'Ask them what they were before.',
        heard: w => [
          `They are gone for a while. “${w.other},” they say, when they are back. “Of ${w.home}. They say that ${w.by2} has the chair now, and that there is a draught.”`,
        ],
        says: w => [`“${w.other}. Of ${w.home}.” It is said slowly, so that somebody could have put a stool there. “${w.by2} has my chair now. It is not a good chair. There is a draught.”`, 'Under the hood there is a pale line, all the way round the head.'], // prettier-ignore
      },
      feed: { do: 'Give them one of your bread', tell: 'Bread is bread. Give them some.', says: w => [`They eat all of it, and then look at their fingers, and there is nobody to hold the cloth.`, `“I have no coin. I have a name.” They write it on a piece of your wrapping. “Show that in ${w.home}. There are some at the gate who have not been told that it does not count.”`] }, // prettier-ignore
      sell: { do: w => `“They would give something for you in ${w.home}.”`, tell: 'There is coin in that. Tell them where.', says: w => [`“Fifteen,” says ${w.other}. “I had it written down myself, for the one before me. It seemed a good deal at the time.”`, 'Two who had been walking some way behind you turn out not to have been just walking.'] }, // prettier-ignore
      call: { do: '“Your grace.”', tell: 'Call them what they were called.', says: w => [`It is quite quiet. ${w.other} puts back the hood.`, '“Say that again where there are more people,” they say. “I shall be there. I do not know how yet. I shall come in by the front.”'] }, // prettier-ignore
      pass: { do: '“Good day.”', tell: 'Leave it alone.', says: () => '“You are dismissed,” they say, to your back. It sounds as if it did them good.' }, // prettier-ignore
    },
    ended: {
      pardoned: w => `Somebody at the gate of ${w.home} will turn that piece of wrapping round and round, and let you through.`, // prettier-ignore
      sold: w => w.sum ? `${w.sum} in coin, out of the chest of ${w.home}.` : `In ${w.home} there was nothing in the chest to pay it with.`, // prettier-ignore
      called: w => `By tomorrow they will be saying in ${w.home} that ${w.other} is alive.`,
    },
  },
  sentry: {
    calls: () =>
      '“Halt!” There is a piece of fence across half of the road, and somebody behind it. “The word!”',
    met: w => w.asked ? [`${w.other} has looked at both ends of the road while you were talking, twice.`] : ['“The word,” says the one behind the fence. Their boots are held together with string, and the string has been polished.', '“There is a war. You cannot just walk about.”'], // prettier-ignore
    asks: w => [`Somebody called ${w.other} is standing behind a piece of fence out there and will not let anybody by. There is a war, they say.`, `It has been over for ${w.n} days. I did not like to say it. They had swept the road.`], // prettier-ignore
    ways: {
      ask: { do: '“Who put you here?”', tell: 'Ask who put them there.', heard: w => `“It was ${w.sent},” they say, when they have been to ask. “‘Until you are relieved.’ They have been counting the carts.”`, says: w => `“${w.sent}. ‘Until you are relieved,’ it was.” ${w.other} thinks about it. “They will have a good deal to do. I have been counting the carts. There are more carts than there were. That is how one sees that it is serious.”` }, // prettier-ignore
      tell: { do: '“The war is over.”', tell: 'Tell them that it is over.', says: w => [`“No,” says ${w.other}. “They would have said.” And then, after a while: “How long?” ${w.n} days.`, 'They let go of the fence, and it falls over, and they let it lie. Then they pick it up after all.'] }, // prettier-ignore
      relieve: { do: w => `“${w.sent} sends me. You are relieved.”`, tell: 'Somebody has to relieve them. Do it properly.', says: w => [`${w.other} stands up so straight that something cracks. “Nothing to report,” they say. “Carts. One fox.”`, `They show you how the fence is to be held, and go home to ${w.home}. At the bend they begin to run.`] }, // prettier-ignore
      feed: { do: 'Give them two of your bread', tell: 'Leave it, and bring them something to eat.', says: w => `“From ${w.home}?” asks ${w.other}. You say that it is from ${w.home}. “I knew they had not forgotten,” they say.` }, // prettier-ignore
      pass: { do: 'Go round', tell: 'Go round by the field.', says: w => `“I did not see that,” says ${w.other}. “Next time I shall have to see it.”` }, // prettier-ignore
    },
    ended: {
      'gone home': w =>
        `There will be one more at supper in ${w.home}, who eats with their back to the wall.`,
      stays: () => null,
    },
  },
  riddler: {
    calls: () => 'There is a rope across the road ahead, between two sticks, and somebody is standing by it as one stands by a door.', // prettier-ignore
    met: w => w.i ? [w.q?.ask ?? 'The rope is down.'] : ['“Three questions,” says whoever is standing there. “Whoever knows all three has what is in the bag. Whoever does not goes round by the ditch.”', 'There is a good deal of room between the ends of the rope and anything else. They see you look at it. “One can also go round without being asked,” they say. “Most do.”', w.q.ask], // prettier-ignore
    asks: w => [`${w.other} of ${w.home} is standing out there with a rope across the road, and asks one things. I said that I would think about it.`, w.q?.ask ?? '“That was all three.”', 'It ought not to be difficult. One lives here.'], // prettier-ignore
    ways: {
      a: reply(0),
      b: reply(1),
      c: reply(2),
      turn: { do: '“And who mends the rope?”', tell: 'Ask them something, for once.', says: w => [`“That is,” says ${w.other}. “The rope.” They look along it, from one end to the other. “I have had it from.”`, 'You step over it. When you look round, they have got as far as the knot.'] }, // prettier-ignore
      pass: { do: 'Go round the end of the rope', tell: 'Go round the rope.', says: () => '“Most do,” they say, and make a mark with a stone. There are a great many marks.' }, // prettier-ignore
    },
    ended: {},
  },
  double: {
    calls: () => 'Somebody is coming towards you who walks a little as you do.',
    met: w => w.asked ? [`${w.other} tells it very well. You had not thought of the part with the hands.`] : ['“You will have heard of me,” says whoever it is, and waits for you to say so.', `“${w.said},” they say. “That was me.”`], // prettier-ignore
    asks: w => ['Somebody I do not know told me on the road what they had done. It was very good.', `It was what I had done. They call themselves what I am called, and I know that their name is ${w.other}.`], // prettier-ignore
    ways: {
      ask: { do: '“What was it like?”', tell: 'Let them go on a little.', heard: () => '“I did ask what it had been like,” they say. “It was a good deal better than it was.”', says: w => [`“One does not think at all,” says ${w.other}. “One just does it. Afterwards one’s hands shake.” They show you how their hands shook.`, 'It was not quite like that. It ought to have been.'] }, // prettier-ignore
      name: { do: '“That was me.”', tell: 'Say who it was.', says: w => [`${w.other} looks at you for a long time, from the boots up.`, `“I had thought of somebody taller,” they say. And then: “I am ${w.other}. Of ${w.home}. I have never done anything.”`] }, // prettier-ignore
      let: { do: '“I have heard of you.”', tell: 'Let them have it. There is enough of it.', says: () => '“One hears that,” they say, and walk on, a good deal more like you than they came.' }, // prettier-ignore
      pass: { do: '“Good day.”', tell: 'Say nothing, and go on.', says: () => '“I do not like to talk about it,” they call after you. They had been going to.' }, // prettier-ignore
    },
    ended: {
      named: () => null,
      'well named': w => `In ${w.to} they say that you brought them bread. You have not been in ${w.to}.`,
      'ill named': w => `In ${w.to} they say that you went off with their bread. You were nowhere near it.`,
      'let be': () => null,
    },
    note: () => 'Somebody is going about with your name.',
  },
  faithful: {
    calls: () =>
      'A dog barks ahead, once, and then not again. Somebody is lying there, and it does not get up either.',
    met: w => [`This is ${w.dead}, who was on the way to ${w.home}. The snow or the sun has been at them for some days, and nothing else has. The ground is trodden all round, in a ring.`, 'The dog looks at you, and at the one who lies there, and at you, as if you might know how it is done.'], // prettier-ignore
    asks: w => [`${w.dead} of ${w.home} is lying out by the road. One cannot get near. There is a dog.`, 'It does not bite. It only stands there. That is worse.'], // prettier-ignore
    ways: {
      feed: { do: 'Put down one of your bread, and wait', tell: 'Put some bread down, and wait for it.', says: w => ['It takes a long time. It eats, and goes back, and lies down with its chin on a boot.', `When you get up, it gets up. It goes back to ${w.dead} once more. Then it comes.`] }, // prettier-ignore
      home: { do: w => `“Come. ${w.home}. Home.”`, tell: 'Take it home to them.', says: w => `It knows one of those words. It goes ahead of you for a few steps, on the road to ${w.home}, and looks round to see what keeps you.` }, // prettier-ignore
      leave: { do: 'Leave them', tell: 'Leave it with its master.', says: () => 'It watches you as far as it can see you, and does not bark.' }, // prettier-ignore
    },
    there: w => [`The dog is at the door before you are. Somebody opens it, and looks over the dog, down the road, to see who is coming behind it.`, `${w.other} looks for quite a long time. Then they kneel down, and put both arms round it, and do not say anything to you at all.`], // prettier-ignore
    ended: {
      follows: () => 'The dog is yours now, or you are the dog’s.',
      brought: w => `In ${w.home} they know now that nobody else is coming.`,
    },
    note: w => `You are taking ${w.dead}’s dog home to ${w.home}.`,
  },
  rope: {
    calls: () => 'There are three ahead, and they are looking up into a tree. Two of them, that is. The third is looking at the rope.', // prettier-ignore
    met: w => w.asked ? [`${w.other} has the rope in both hands, and does not look at ${w.third}.`] : [`“This is nothing for strangers,” says ${w.other}. “${w.third} here has had ${w.n} ${w.many} of ours. Out of ${w.home}. We have children there.”`, `${w.third} is not saying anything any more. ${w.second} is trying to remember how the knot goes.`], // prettier-ignore
    asks: w => [`They have got ${w.third} out there, and a rope. It is about some ${w.many}. ${w.other} says that they know it for certain.`, 'They asked me to hold the end. I said that I had to see to something first. I have been seeing to it for some time.'], // prettier-ignore
    ways: {
      ask: {
        do: w => `Ask ${w.third}`,
        tell: w => `Nobody has asked ${w.third}. Ask.`,
        heard: w =>
          w.true
            ? `They go, and are back sooner than one would think. “${w.third} says that it was so,” they say. “To me. As if there were something that I could do with that.”`
            : `“${w.third} says that it was ${w.name2},” they say, when they are back. “And there was no mud on those boots. I looked.”`,
        says: w => w.true ? [`“It was ${w.n},” says ${w.third}. “Yes. I had counted how many they had, and I thought they would not.” After a while: “I still have some of them. They are not even good.”`] : [`“They have come to the right house,” says ${w.third}, “and asked for the wrong one. It is ${w.name2} who goes out at night. I have said so four times.”`, `And it is so that there is mud on ${w.second}’s boots from the yard, and on ${w.other}’s, and none at all on ${w.third}’s.`], // prettier-ignore
      },
      speak: { do: w => `“It was not ${w.third}.”`, tell: 'Say that it was somebody else.', says: w => w.how === 'hanged' ? [`“It was,” says ${w.other}. “You know it was. You have just gone red.”`, `They are not quick about it, for they have never done it before. ${w.third} kicks off a shoe. Nobody picks it up. ${w.second} is sick behind the tree.`] : w.true ? [`It is not true, and everybody here knows that it is not. ${w.other} looks at you, and then at the rope.`, `“Then it was not ${w.third},” says ${w.other}, quite slowly. “Good.” ${w.second} sits down on the ground.`] : [`You show them the boots. ${w.second} looks at them for a long time, and then at the knot, which had just come right.`, `“We had the tree already,” says ${w.other}. Nobody knows what to do with the rope. In the end ${w.third} rolls it up for them, because somebody has to.`] }, // prettier-ignore
      pay: { do: w => `“${w.sum} in coin for the ${w.many}.”`, tell: 'Pay for it. It is only food.', says: w => `${w.other} takes it, and is ashamed, and counts it. “That is more than they were,” says ${w.second}. ${w.third} is already halfway across the field, and has not said thank you, and is right.` }, // prettier-ignore
      pass: { do: 'Go on', tell: 'Leave it alone. It is their rope.', says: w => [`You have gone some way when it goes quiet behind you, and then there is the sound of somebody who cannot reach the ground.`, `It takes as long as it takes you to get to the bend. When you look back, they have let ${w.third} down again, and are going home across the field, some way apart.`] }, // prettier-ignore
    },
    ended: {
      shown: w => `${w.third} will remember who it was that looked at the boots.`,
      'begged off': w => `${w.third} owes you a neck.`,
      'bought free': w => `${w.third} owes you a neck.`,
      hanged: w => w.name2 && `It was not ${w.third}. That will come out some day, or it will not.`,
    },
  },
});

export const asked = (q, w) => ({
  ask: ASKS[q.k](q.at, w),
  l: q.l.map(a => (q.k === 'near' || q.k === 'most' ? w.place(a) : a)),
});
