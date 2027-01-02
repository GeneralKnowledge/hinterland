// What is said when something small comes to somebody (base/happens.js). For each kind: `met`, what the traveller sees or is told when it comes to them;
// `asks`, what one of the people says who does not know yet what to do about it; and for each way what stands on the button, what one says to somebody else
// who asks (`tell`), and what comes of it at once. Everything in it is looked up: which animal, whose ring, which good. w: the happening with its words.
export const WORDS = {
  fond: {
    met: w => [`${w.One} is standing behind you. It has been standing behind you for some time.`, w.what === 'wolf' ? 'There is nobody with it. It is all paws, and it has sat down on your foot.' : 'When you take a step, it takes a step.'], // prettier-ignore
    asks: w => [w.what === 'wolf' ? 'I found it by the brook. There was nobody with it. It is a dog, I said at home, and nobody said anything.' : `${w.One} has taken to me. I went to the well, and it went to the well. I went to bed, and I will not say where it is now.`, 'What would you do?'], // prettier-ignore
    ways: {
      keep: {
        do: w => `Let the ${w.name} come along`,
        tell: 'Keep it.',
        says: w => w.what === 'wolf' ? 'It eats what you give it, and then the thing you gave it on. It will want something every day.' : `It looks as if it had never thought of anything else. A ${w.name} eats too, now and then.`, // prettier-ignore
      },
      shoo: { do: w => `Send the ${w.name} away`, tell: 'Send it away.', says: w => `The ${w.name} goes a little way, and looks back, and goes a little further.` }, // prettier-ignore
      eat: { do: w => `Eat the ${w.name}`, tell: 'You could eat it.', says: 'It takes most of an evening. It was a trusting animal.' }, // prettier-ignore
      sell: { do: w => `Sell the ${w.name}`, tell: 'Somebody would pay for it.', says: w => `There is a farmer who looks at its feet and nods. ${w.coin} in coin.` }, // prettier-ignore
    },
  },
  found: {
    met: w => [`${w.One}, in the grass. It has been there for some time.`, w.of ? `Somebody has lost it who will not have wanted to. They say it is about here that ${w.of} was last seen.` : 'Somebody will be looking for it.'], // prettier-ignore
    asks: w => [`Look at this. ${w.One}. It was ${w.where}.`, 'I have put it on the table, and now nobody at home will eat at the table.'], // prettier-ignore
    ways: {
      keep: { do: 'Keep it', tell: 'It is yours now.', says: 'It fits, more or less.' },
      sell: { do: 'Sell it to somebody', tell: 'Sell it.', says: w => `Somebody gives you ${w.coin} in coin for it and does not ask, and you do not say.` }, // prettier-ignore
      ask: { do: 'Ask round whose it is', tell: 'Ask whose it was.', says: 'You ask the first one you meet, and they will ask the next. It may take some days.' }, // prettier-ignore
    },
  },
  // somebody knows, or thinks, that it was not the one they all say it was (base/evidence.js)
  wrong: {
    met: w => [
      `“They will have told you about ${w.of},” says ${w.other}. “${w.there} is very sure of it.”`,
      w.thinks
        ? `“It was ${w.thinks}. ${w.how === 'saw' ? 'I was standing there. I had a bucket.' : 'I have not seen it. But I can count.'}”`
        : '“It was not. I do not know who it was. I only know that much, and it does not let me sleep.”',
    ],
    asks: w => [
      `They all say that it was ${w.of}. ${{ claw: 'The one that came at night.', rope: 'And now there is nobody left to ask.' }[w.about] ?? 'It has been decided.'}`,
      w.thinks
        ? `It was ${w.thinks}. ${w.how === 'saw' ? 'I saw it. Nobody has asked me whether I saw anything.' : 'I think that it was. I have thought so for some days now.'}`
        : `It was not ${w.of}. More I do not know.`,
    ],
    ways: {
      say: {
        do: w => `Say so in ${w.there}`,
        tell: 'Say it, in front of everybody.',
        says: w => `You say it where there are most of them. It becomes quiet. Somebody asks who you are.`,
      },
      face: {
        do: w => `Go to ${w.thinks}`,
        tell: w => `Say it to ${w.thinks}.`,
        says: w => `${w.thinks} is at home. You say it at the door, and you are not asked in.`,
      },
      leave: {
        do: 'Leave it as it is',
        tell: 'Leave it as it is.',
        says: w =>
          `${w.other ?? 'They'} ${w.other ? 'nods' : 'nod'}. It is easier. They were easier before, too.`,
      },
    },
  },
  cousin: {
    met: w => [`${w.lost}! Do not say anything. It is the ears. ${w.lost}, after all this time, and you walk past as if I were a gate.`, `It is ${w.other}. From ${w.home}. We had the same grandmother.`], // prettier-ignore
    asks: w => [`Somebody from ${w.home} says that I am ${w.lost}. ${w.other}. They cried. I have never been to ${w.home}.`, 'They want to give me supper. I have not said anything yet.'], // prettier-ignore
    ways: {
      correct: { do: '“I am somebody else.”', tell: 'Tell them the truth.', says: w => `“No,” says ${w.other}, and looks for a while longer. “No. ${w.lost} was taller. I thought you had sat down.”` }, // prettier-ignore
      play: { do: '“Is it really you?”', tell: 'Say that you are.', says: w => `“You remember!” says ${w.other}, who has soup, and a bed that nobody has touched since. “You must come whenever you like. You must tell us everything.”` }, // prettier-ignore
    },
  },
  copied: {
    met: w => [`${w.Other} has been walking behind you since the last house, with a stick where you have your axe.`, 'When you stop, there is a very serious face, and it is yours.'], // prettier-ignore
    asks: w => [`${w.Other} does everything that I do. I scratched my ear this morning, and there it was, over there, somebody scratching an ear.`, 'It makes one think about what one does all day.'], // prettier-ignore
    ways: {
      teach: { do: 'Show them how it is done', tell: 'Then show them how it is done.', says: w => `${w.Other} nods at every word, two at the ones that are not important.` }, // prettier-ignore
      ignore: { do: 'Say nothing', tell: 'It will pass.', says: w => `You say nothing. ${w.Other} says nothing too, in exactly the same way.` }, // prettier-ignore
      send: {
        do: 'Send them home',
        tell: 'Send them home.',
        says: w => `${w.Other} goes home, walking as you walk.`,
      },
    },
  },
  saying: {
    met: w => ['Are you the one who said it?', `“${w.say}” They say it here now. I said it to my mother, and she wrote it on the door.`], // prettier-ignore
    asks: w => [`I said something at supper. “${w.say}” I did not mean anything by it. Now they say it at the well.`, 'Somebody asked me what comes after it.'], // prettier-ignore
    ways: {
      claim: { do: '“That was me.”', tell: 'Say that it is yours.', says: 'It is a good feeling, until you think of how far it can walk without you.' }, // prettier-ignore
      deny: { do: '“I never said that.”', tell: 'Say that it was somebody else.', says: '“That is what somebody would say who said it.” They go off, saying it.' }, // prettier-ignore
    },
  },
  craving: {
    asks: w => [`${w.Many}. I cannot think about anything else. I looked at the moon last night and it was ${w.single}.`, 'There are none here. That is the whole trouble. If there were some, I would not even like them.'], // prettier-ignore
    ways: {
      ask: { tell: 'Ask somebody to bring you one.', says: 'One. Yes. I shall ask for one, and then see.' },
      steal: { tell: 'They have some in the next place. Nobody counts them.', says: 'Nobody does count them, do they. I have always said that nobody counts them.' }, // prettier-ignore
      plant: { do: w => `Plant some ${w.many} here`, tell: 'Plant some.', says: w => `And then there would be ${w.many} here. For always. I had not thought further than supper.` }, // prettier-ignore
      forget: { tell: 'Think about something else.', says: w => `I will. I will think about ${w.many}. No.` },
    },
  },
  dream: {
    asks: w => [`I have dreamt of ${w.to} every night this week. I have never been there. I know where the well is.`, 'Somebody opens a door, and I wake up. One would like to know whose door it is.'], // prettier-ignore
    ways: {
      go: {
        tell: 'Go and look.',
        says: 'Just go? People do that? I shall have to see about the pot on the fire.',
      },
      tell: { do: w => `“I keep dreaming of ${w.to}.”`, tell: 'Tell the others.', says: 'I told one of them already. They had it too, last night, from the telling.' }, // prettier-ignore
      forget: { tell: 'It is only a dream.', says: 'That is what the one with the door said.' },
    },
  },
  charm: {
    met: w => [`This one is lucky. I know, because I have had it for eleven years and look at me: I am still here, and so is it.`, `${w.other} holds out a stone. It is warm, but so is ${w.other}’s pocket. It costs nothing. That is how lucky it is.`], // prettier-ignore
    asks: w => [`I had this from ${w.other}, who sells things. It is a lucky stone. It has not done anything yet.`, 'Or it has, and this is it.'], // prettier-ignore
    ways: {
      carry: { do: 'Put the stone in your pocket', tell: 'Carry it. One never knows.', says: 'It is only a stone. All the same you know, from now on, which pocket it is in.' }, // prettier-ignore
      throw: {
        do: 'Throw it over your shoulder',
        tell: 'It is a stone.',
        says: 'It makes the sound that a stone makes.',
      },
    },
  },
  fine: {
    asks: w => [`Try this. No, try it. I have made ${w.many} for thirty years, and they were ${w.many}. And now this. I do not know what I did.`, 'I have shut the door. I have only told you.'], // prettier-ignore
    ways: {
      share: { tell: 'Give everybody some.', says: 'Everybody. Yes. Then it will be gone, and they will all have had it, and I need not think about it at night.' }, // prettier-ignore
      sell: {
        tell: 'Ask three times as much.',
        says: 'Three times! I shall ask four times, and let them talk me down.',
      },
      secret: { tell: 'Say nothing, and remember what you did.', says: 'I shall write it down. And then I shall burn it. And then I shall have to remember it.' }, // prettier-ignore
    },
  },
  judge: {
    met: w => [`You! You are nobody’s cousin. ${w.one} here has ${w.single}, and I have ${w.single}, and it has to be said which is bigger.`, `They are the same size. Both of them are looking at you, ${w.one} and ${w.other}, and at least one of them has not slept.`], // prettier-ignore
    asks: w => [`${w.one} and ${w.other} each have ${w.single}, and I am to say whose is bigger. I. I only came for salt.`, 'They are the same size. I measured them in the night. So had somebody else, there were footprints.'], // prettier-ignore
    ways: {
      first: { do: w => `“${w.one}’s is bigger.”`, tell: w => `${w.one}’s.`, says: w => `${w.one} does not say anything, but stands on something. ${w.other} says that it was a friendly question, and goes home by the longer way.` }, // prettier-ignore
      second: { do: w => `“${w.other}’s is bigger.”`, tell: w => `${w.other}’s.`, says: w => `“I knew it,” says ${w.other}, who had not. ${w.one} looks at you for as long as it takes to learn a face.` }, // prettier-ignore
      paid: { do: w => `Take ${w.one}’s three coins first`, tell: 'Find out who pays.', says: w => `Three coins, still warm. It is remarkable how much bigger ${w.one}’s is, when one looks again.` }, // prettier-ignore
      refuse: { do: '“They are the same.”', tell: 'Say nothing. Go home.', says: 'It is the truth, and they are both very disappointed in you.' }, // prettier-ignore
    },
  },
  gift: {
    met: () => ['There is a small wooden animal where you sleep. It was not there last night.', 'Somebody has taken a good deal of trouble with the feet, and then run out of time. There is nobody about.'], // prettier-ignore
    asks: w => [`Every now and then there is something on my step. A carved goose, or a pig. I think it is from ${w.other}, out at ${w.home}, who does not talk.`, 'I looked through the curtain. I was seen looking through the curtain.'], // prettier-ignore
    ways: {
      answer: { do: 'Leave something in its place', tell: 'Leave something out in its place.', says: 'You leave a piece of bread and a thing you found. It looks wrong, and you turn it round. There.' }, // prettier-ignore
      return: { do: 'Put it out on the road', tell: 'Take it back.', says: 'You set it down by the road, facing away from you. That is better. It is not much better.' }, // prettier-ignore
      leave: {
        do: 'Leave it where it is',
        tell: 'Let it lie.',
        says: 'It stands there, and looks at the place where you were.',
      },
    },
  },
  smell: {
    met: w => [`It has gone quiet. There is a smell. ${w.other} is looking at you. Everybody is looking at you.`, 'It was not you. But you see quite well who it was, and they see that you see it.'], // prettier-ignore
    asks: w => ['We were all at the long table, and there was a smell, and they looked at me.', `It was ${w.other}. I know, because I sat beside it. They want to hear something from me by tonight.`], // prettier-ignore
    ways: {
      own: { do: '“Yes. That was me.”', tell: 'Say that it was you, and laugh.', says: 'For a moment nobody breathes, for more than one reason. Then somebody begins to laugh, and it goes round the whole company. They will not forget it.' }, // prettier-ignore
      dog: { do: 'Look at the dog', tell: 'There is always a dog.', says: 'Everybody looks at the dog. The dog looks at the door.' }, // prettier-ignore
      other: { do: w => `“It was ${w.other}.”`, tell: w => `Say that it was ${w.other}.`, says: w => `${w.other} turns a colour that settles the matter, and will think of you often.` }, // prettier-ignore
      take: { do: w => `Take it on yourself, for ${w.other}`, tell: w => `Take it on yourself. ${w.other} will know.`, says: w => `“I had onions,” you say. ${w.other} says nothing at all, and later there is a very large piece of cake in front of you.` }, // prettier-ignore
    },
  },
  mice: {
    asks: w => [`We have ${w.what}. I heard them in the wall, and then I heard them in the bread.`, 'They leave the crust. Somebody has brought them up well.'], // prettier-ignore
    ways: {
      cat: { tell: 'Get a cat.', says: 'A cat. Yes. One lets in something that sleeps all day, so that something else does not eat all night.' }, // prettier-ignore
      traps: { tell: 'Set traps.', says: w => `I will set traps. I have set them before. The ${w.what} know where they are, and I do not.` }, // prettier-ignore
      leave: { tell: 'Leave them. They eat very little.', says: 'Each of them, yes.' },
    },
  },
  begs: {
    asks: w => [`${w.Other} wants ${w.pet}. It was the first thing that was said this morning, and it was the last thing last night.`, w.mice ? `And we have ${w.mice}, so I have run out of reasons. I had three.` : w.child ? 'I said that we would see. That was a mistake. Now we are seeing every day.' : 'I married somebody who did not like animals. I do not know where that one has gone.'], // prettier-ignore
    ways: {
      yes: { tell: w => `Let ${w.other} have it.`, says: w => `And who will feed it? ${w.Other} will feed it. Yes. For four days ${w.other} will feed it.` }, // prettier-ignore
      later: { tell: 'Say that you will see in a while.', says: 'In a while. That is good. Nobody can say when that is.' }, // prettier-ignore
      no: { tell: 'Say no.', says: w => `No. I shall say it as you said it. You have not seen how ${w.other} can look at one.` }, // prettier-ignore
    },
  },
};
// How it is with one that has been decided, as the one it came to would say it to anybody who stops.
export const GOES = {
  'fond keep': w => w.what === 'wolf' ? 'It is a dog. It is a large dog. It is from a family of large dogs.' : `That is my ${w.name}. I say mine. It would say it the other way round.`, // prettier-ignore
  'found keep': w => `This? I have always had this. ${w.One}. Everybody has one.`,
  'found ask': w => `You have not lost ${w.thing}, have you? No. Nobody has. It is on the table still.`,
  'cousin play': w => `In ${w.home} I am ${w.lost}. Do not say anything. The soup is very good.`,
  'copied teach': w => `${w.Other} can nearly do it alone now. Not better. I did not say better.`,
  'copied ignore': w => `Do not turn round. Is ${w.other} standing like this? I thought so.`,
  'craving ask': w => `If you should come by ${w.single}. Only one.`,
  'craving plant': w => `They are coming up. ${w.Many}. I go out at night and stand beside them.`,
  'mice cat': w => `It sat down before the wall, and has not moved since yesterday. In the wall it is quiet.`,
  'mice traps': w => `I have caught two ${w.what} and one thumb.`,
  'mice leave': w => `The ${w.what} are well, thank you.`,
  'begs later': w => `Do not say “${w.name}” when you see ${w.other}. Say nothing that has four legs.`,
  'begs no': w => `I have said no to ${w.other} ${w.n === 1 ? 'once' : `${w.n} times`} now. It was the same question every time.`, // prettier-ignore
  'charm carry': () => 'I had a good day. I have a stone. I am only saying that there is a stone, and that there was a day.', // prettier-ignore
  'gift answer': w => `There was something on the step again. ${w.n} times now. We have never spoken. I should not know what to say to somebody like that.`, // prettier-ignore
  'judge first': w => `${w.other} still does not greet me. I said that it was bigger. It was a vegetable.`,
  'judge second': w => `${w.one} still does not greet me. I said that it was bigger. It was a vegetable.`,
};
