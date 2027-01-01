// What is said when somebody comes up to one on the road (base/encounters.js). As in happenwords.js: `met` is what the traveller hears, `asks` what one of the
// people of the land says who has met them and has not made up their mind, `ways` what one can do, with what comes of it. And: `calls`, what one hears before
// they are there; `ended`, how it turned out for the traveller, by the way it ended; `note`, what stands in the book while it goes on.
// Nothing here knows who it is. w: the meeting with the names of its places and goods, and `way`, which way from here.
const LAID = { cart: 'The cart went over, and it went over that way', ice: 'It was the ice', tree: 'It was a tree, and it was not even a large one', stones: 'It was the stones. They looked as if they would hold' }, // prettier-ignore
  sent = w => (w.side ? w.from : `${w.boss}’s people`);

// What was in the letter, by its number. Everything in it is so: who it is to, and the last that was known at home.
const LETTERS = [
  w => `“I shall be home before this is. I only write because there is a good table here.”`,
  w => `“Tell nobody, but I have put a little by. It is with this. Do not let ${w.home} know that there is such a thing as a little by.”`, // prettier-ignore
  w => `“I have thought about what you said at the gate. You were right. I did not want to walk all the way back to say so.”`, // prettier-ignore
  w => `“The bread here is not as good. I said so, and now I am not asked to supper.”`,
  w => `“You asked if I was afraid on the road. No. There is a bit by the trees where I sing.”`,
  w => `“I have not got what you asked for. I have got something else. You will say that it is not what you asked for.”`, // prettier-ignore
  w =>
    `“If the roof is still dripping, it is the third one from the left. I thought of it at once when I had gone.”`,
  w => `“I do not know what one writes. I am well. There was a dog today who looked like you.”`,
];

export const ROADS = {
  plea: {
    calls: () => '“You! You there! Wait!” Somebody is running towards you.',
    met: w => [`“Please. It is ${w.kin}. ${w.Kin} is lying over there, to the ${w.way}, and cannot get up, and I cannot carry anybody.”`, `${w.other} has been running, or has been standing behind something and breathing quickly.`], // prettier-ignore
    asks: w => [`Somebody called ${w.other} stopped me on the road and begged me to come. ${w.kin} was lying hurt behind the hill, they said.`, 'I said that I had to put the pot on first. Now they are waiting. One hears such things.'], // prettier-ignore
    ways: {
      ask: {
        do: '“Who is it, again?”',
        tell: 'Ask once more who it is that is hurt.',
        says: w => w.lies ? `“${w.slip},” says ${w.other}. Then: “${w.kin}. I said ${w.kin}. From ${w.home}.” Both of you listen to how that sounded.` : `“${w.kin}. Of ${w.home}. ${LAID[w.cause]}.” It comes all at once, and without looking up for it.`, // prettier-ignore
      },
      go: { do: '“Show me.”', tell: 'Go with them.', says: w => `“This way,” says ${w.other}, and is already going.` }, // prettier-ignore
      know: { do: '“How many of you are there behind the hill?”', tell: 'Nobody is hurt. Say that you know it.', says: w => `${w.other} looks at you, and then quickly at the hill, which was the wrong thing to do. “Three,” says ${w.other}. “It is not a bad hill.” And goes.` }, // prettier-ignore
      pass: { do: '“I cannot help you.”', tell: 'Leave it alone.', says: w => w.asked && w.lies ? `“No,” says ${w.other}. “I would not either.”` : `${w.other} does not say anything to that. There would be something to say, but it takes breath.` }, // prettier-ignore
    },
    there: w => [`${w.kin} is lying just as it was said. ${LAID[w.cause]}.`, `The two of you take an arm each. ${w.kin} weighs more than one would think, and apologises for it all the way to the road.`], // prettier-ignore
    trap: () => 'There is nobody lying here. There is a basket, put where one sees it. Behind you, somebody steps on a branch, and does not mind that you hear it.', // prettier-ignore
    ended: {
      robbed: w => `They took what you had, and ${w.other} said sorry, which nobody had asked for.`,
      won: () => 'They had thought of everything but this.',
      away: w =>
        `You have got away from them. Somebody back there is telling ${w.other} that it was a bad hill.`,
      'brought home': w => `In ${w.home} they will know your face now.`,
    },
    note: w => `${w.other} has begged you to come along. Somebody lies hurt to the ${w.way}, they say.`,
  },
  warned: {
    calls: () => 'Somebody is coming towards you who is not in a hurry, and is not alone.',
    met: w => w.side ? [`“There you are,” says ${w.other}. “${w.from} has a long list, and you are on it. We are not here to hit anybody. That is the others.”`, `“${w.sum} in coin, and it is forgotten. ${w.Days}. Then the others come.”`] : [`“You walk about here a good deal,” says ${w.other}. “${w.boss} has noticed. ${w.boss} says: that must be worth something, to walk about like that.”`, `“${w.sum} in coin. ${w.Days}. We could have said two.”`], // prettier-ignore
    asks: w => [`Three people stood in the road, quite politely. ${w.sum} in coin for ${w.boss}, they said, and I have three days.`, 'They asked after the children by name. That was what I did not like.'], // prettier-ignore
    ways: {
      pay: { do: w => `Give them the ${w.sum}`, tell: 'Pay it, and sleep.', says: w => `${w.other} counts it twice, and gives you one back. “You counted wrong,” says ${w.other}. “We are not thieves.” Somebody coughs.` }, // prettier-ignore
      promise: { do: '“You shall have it.”', tell: 'Say that they will get it, and see.', says: w => `“Good,” says ${w.other}. “We will not have to look for you. We never have to look for anybody.”` }, // prettier-ignore
      tell: { do: w => `“I shall tell everybody that ${w.boss} sent you.”`, tell: 'Tell everybody. They cannot take it from all of you.', says: w => `“Everybody knows it,” says ${w.other}. “Nobody says it.” But it has been heard, and nobody is smiling.` }, // prettier-ignore
      refuse: { do: '“No.”', tell: 'Tell them no.', says: w => `“I am to say that you will be sorry,” says ${w.other}. “I do not say it gladly. It is a stupid sentence.”` }, // prettier-ignore
    },
    due: w => [`“That was the ${w.sum} we spoke of,” says ${w.other}. They have brought something to carry it in, and something else.`], // prettier-ignore
    ended: {
      paid: () => null,
      robbed: w => `That was the coin for ${sent(w)}, and a little over.`,
      won: w => `Somebody will have to explain this to ${w.side ? w.from : w.boss}.`,
      'nobody came': w => `The days are over, and nobody has come. There is nobody left whom ${w.boss} could send, they say, and no ${w.boss}.`, // prettier-ignore
      'let be': w => `The days have long been over. Either ${sent(w)} have forgotten, or they have not.`,
    },
    note: w => `You owe ${w.sum} in coin to ${w.side ? w.from : w.boss}, they say. They will come for it.`,
  },
  oldfolk: {
    calls: () => 'Three old people are coming along the road, side by side. Each has a rolling pin.',
    met: w => [`“Stand where you are,” says ${w.other}. “Is this right, ${w.second}?” “It is right,” says ${w.second}. “Now the coin.” “Now the coin,” says ${w.other}. “Three. Please.”`, `There is nothing left in ${w.home}. They have gone out, because the young ones are ashamed to.`], // prettier-ignore
    asks: w => [`Three old people stopped me on the road. From ${w.home}. They had rolling pins. They want three in coin of everybody.`, `I know one of them. ${w.other} taught me how to knead.`], // prettier-ignore
    ways: {
      pay: { do: w => `Give them ${w.sum} in coin`, tell: 'Give it to them.', says: w => `“Thank you,” says ${w.other}. “One does not say thank you,” says ${w.third}. “I shall say what I like,” says ${w.other}.` }, // prettier-ignore
      feed: { do: 'Give them three of your bread', tell: 'Give them something to eat instead.', says: w => `They look at it. Then ${w.second} breaks it, and wraps two halves of every three in a cloth, for ${w.home}. The rolling pins are lying in the grass.` }, // prettier-ignore
      laugh: { do: 'Laugh', tell: 'Three old people with rolling pins? Laugh at them.', says: () => 'It is not a hard blow. It is a very exact one. The second and the third come while you are still thinking about the first.' }, // prettier-ignore
      court: { do: w => `“Has nobody in ${w.seat} been told?”`, tell: 'Somebody ought to be told how it stands there.', says: w => `“One does not like to trouble them,” says ${w.other}. You say that you will trouble them. ${w.second} writes the name of the place down for you, in case.` }, // prettier-ignore
    },
    ended: {},
    note: () => null,
  },
  spill: {
    calls: w =>
      `There is ${w.goods} all over the road ahead, and two people are standing in it and shouting.`,
    met: w => [`“It is mine,” says ${w.other}, of ${w.a}. “I was here first.” “It is mine,” says ${w.second}, of ${w.b}. “I saw it first.”`, `It is ${w.goods} off a cart that was robbed here. Neither of them has let go of the sack.`], // prettier-ignore
    asks: w => [`${w.other} and ${w.second} are out there pulling at the same sack. ${w.Goods}, off a cart that was robbed. Each says it is theirs.`, 'I said that I would ask somebody. I only wanted to get away.'], // prettier-ignore
    ways: {
      ask: { do: 'Look at the sack', tell: 'Look what is sewn on the sack.', says: w => `Somebody has sewn a mark on it, in the corner, as they do in ${w.home}. ${w.right === 'a' ? w.second : w.other} has a thumb over it.` }, // prettier-ignore
      first: { do: w => `“It is ${w.other}’s.”`, tell: w => `Give it to ${w.other}.`, says: w => `${w.second} lets go all at once, so that ${w.other} sits down with it. Nobody laughs. One can see that they will, next year.` }, // prettier-ignore
      second: { do: w => `“It is ${w.second}’s.”`, tell: w => `Give it to ${w.second}.`, says: w => `${w.other} lets go, and says that it was a bad sack anyhow.` }, // prettier-ignore
      halves: { do: '“Half each.”', tell: 'Let them halve it.', says: w => `They halve it. It takes an hour, and at the end there is one left over, and they both look at you.` }, // prettier-ignore
      take: { do: 'Take it yourself', tell: 'Take it, while they shout.', says: w => `They are so surprised that they stop. “You cannot do that,” says ${w.other} to ${w.second}, and for the first time today they agree.` }, // prettier-ignore
    },
    ended: {},
    note: () => null,
  },
  spared: {
    calls: () => 'Somebody is coming along the road with both arms in the air, laughing.',
    met: w => [`“Me!” shouts ${w.other}. “They let me go! They looked along the whole row, and they said: that one! And I was that one!”`, `It takes some time until the other half comes out. There was a row. ${w.dead} was in it.`], // prettier-ignore
    asks: w => [`Somebody came running and hugged me. ${w.other}. They were with ${w.dead}, when ${w.boss}’s people came, and were let go.`, 'They laugh all the time. I do not know what one does with that.'], // prettier-ignore
    ways: {
      ask: { do: '“What is in the bag?”', tell: 'Ask what is in the bag.', says: w => `${w.other} stops laughing, as one puts something down. “It was ${w.dead}’s. They gave it to me. They said: for the fright. ${w.sum} in coin.” And, after a while: “I did not know how to say no.”` }, // prettier-ignore
      tell: { do: '“Where was this? Who knows of it?”', tell: 'It must be told, so that they are found.', says: w => `“To the ${w.lair} of here. I could draw the tree.” You see to it that somebody writes it down. ${w.other} says the name of ${w.boss} quite quietly, and then once more, louder.` }, // prettier-ignore
      feed: { do: '“Sit down. Eat something.”', tell: 'Give them something to eat, and sit with them.', says: w => `${w.other} eats, and then it is as if somebody had cut a string. You stay until it is over. “I do not even like the road,” says ${w.other}.` }, // prettier-ignore
      home: { do: w => `“It belongs in ${w.home}.”`, tell: 'What was in the bag belongs to the family.', says: w => `“Yes,” says ${w.other}. “Yes. Then I have something to do.” And goes, and does not laugh any more, and looks better.` }, // prettier-ignore
      share: { do: '“Half of it, and I have seen no bag.”', tell: 'Half of it is yours, if you say nothing.', says: w => `${w.other} counts out your half without a word. It is the first thing today that has surprised neither of you.` }, // prettier-ignore
    },
    ended: {},
    note: () => null,
  },
  plan: {
    calls: () =>
      'Two people are standing by the road with a rope. When they see you, they stand in front of the rope.',
    met: w => [`“We are going to take the ${w.many} in ${w.to},” says ${w.other}. “You should not have said that yet,” says ${w.second}. “How can one ask somebody to hold the rope and not say what for?”`, 'They have never done such a thing. They have put their hoods on inside out, so that nobody will know them.'], // prettier-ignore
    asks: w => [`${w.other} and ${w.second} want to take the ${w.many} in ${w.to}, tonight. I am to hold the rope.`, 'They are not bad people. They are hungry people who have a rope.'], // prettier-ignore
    ways: {
      through: { do: '“Tell me exactly how it goes.”', tell: 'Let them tell you how it goes, from the beginning.', says: w => [`“I go in at the window,” says ${w.other}. “What does the dog do?” “What dog?” “And when you have it all in your arms, who opens the door?” “${w.second}.” “I am outside,” says ${w.second}.`, 'There is a long silence. “What is the rope for?” you say. Nobody knows. They turn their hoods the right way round again.'] }, // prettier-ignore
      join: { do: '“Give me the rope.”', tell: 'Hold it, and see what you get.', says: w => `“When it is dark,” says ${w.other}. “We will bring you your part.” They are so relieved that you wonder whom they asked before you.` }, // prettier-ignore
      warn: { do: w => `“I shall have to tell them in ${w.to}.”`, tell: w => `Tell them in ${w.to}.`, says: w => `“That is not very nice,” says ${w.second}. “No,” says ${w.other}, “but it was not very clever of us either.” In ${w.to} they give you something for it.` }, // prettier-ignore
      pass: { do: '“I have not seen you.”', tell: 'You have seen nothing.', says: w => `“Good,” says ${w.other}. “It works,” says ${w.second}, and pulls at the hood.` }, // prettier-ignore
    },
    ended: {
      done: w => (w.did === 'join' ? `There is something under your bag this morning that you did not put there: your part of the ${w.many}, in coin.` : `They have ${w.many} missing in ${w.to}. You have not seen anybody, and neither has anybody.`), // prettier-ignore
      woken: w => `It went wrong in ${w.to}, in the night. Something woke, and then everybody.`,
      'came to nothing': w => `${w.other} and ${w.second} did not go in the end, you hear. They had the rope, and then it rained.`, // prettier-ignore
    },
    note: w =>
      w.did === 'join' ? `Tonight somebody takes the ${w.many} in ${w.to}, and you hold the rope.` : null,
  },
  letter: {
    calls: () => 'Somebody is lying beside the road ahead, and does not move.',
    met: w => [`It is ${w.dead}, and it has been some days. Nobody has come.`, `There is a letter inside the coat. On the outside it says: ${w.other}, in ${w.home}.`], // prettier-ignore
    asks: w => [`I have found ${w.dead}, by the road. Dead. There was a letter, and it is for ${w.other}, in ${w.home}.`, 'It is on the shelf. I go past it with my eyes shut.'], // prettier-ignore
    ways: {
      read: { do: 'Read it', tell: 'Read what is in it.', says: w => [LETTERS[w.says](w), `That is nearly all. There are ${w.sum} in coin folded into it.${w.boss ? ` And on the back, in another hand and quite crooked: “it was ${w.boss}”.` : ''}`] }, // prettier-ignore
      carry: { do: w => `Take it to ${w.home}`, tell: w => `Take it to ${w.other}.`, says: w => `You put it where it will not get wet. You lay some branches over ${w.dead}. It is not much, but it is more than there was.` }, // prettier-ignore
      coin: { do: 'Keep the coin', tell: 'The coin is no use to the dead.', says: w => `${w.sum} in coin. The letter you put back. It looks as if it had always been so thin.` }, // prettier-ignore
      leave: { do: 'Leave it where it is', tell: 'Put it back.', says: w => `You go on. For some time you look at the trees on the other side.` }, // prettier-ignore
    },
    there: w => [`${w.other} takes it, and looks at the writing, and knows before it is open.`, 'You are asked to sit down. Nobody says much. When you go, somebody has filled your water skin.'], // prettier-ignore
    ended: {},
    note: w => `You have a letter for ${w.other}, in ${w.home}. ${w.dead} can no longer bring it.`,
  },
  seeker: {
    calls: () =>
      'Somebody is waiting for you to come nearer. They have asked everybody today; one can see it.',
    met: w => w.why === 'missing' ? [`“You get about,” says ${w.other}, of ${w.home}. “I am looking for ${w.name2}. About so tall. Sings a little. Should have been home some days ago.”`, `You have heard what happened to ${w.name2}. One hears such things on the road before they hear them at home.`] : [`“Do you know a ${w.name2}?” says ${w.other}, of ${w.home}. “I have something for ${w.name2}.” Nobody who has something for somebody holds a stick like that.`, `There are ${w.goods} missing in ${w.home}. And it is quite true, you know where ${w.name2} lives. In ${w.to}.`], // prettier-ignore
    asks: w => w.why === 'missing' ? [`${w.other} came by, from ${w.home}, and asked after ${w.name2}. I know what happened. Everybody here knows.`, 'I said that I would ask round. I went indoors and stood behind the door.'] : [`${w.other} of ${w.home} wants to know where ${w.name2} lives. With a stick. It is about some ${w.many}.`, 'I said that I would have to think. I am still thinking, and the stick is still there.'], // prettier-ignore
    ways: {
      tell: { do: w => (w.why === 'missing' ? 'Say what happened' : `“In ${w.to}. The second door.”`), tell: w => (w.why === 'missing' ? 'Say how it was.' : 'Say where it is.'), says: w => w.why === 'missing' ? [`You say it. ${w.other} nods, several times, as if it were about a price.`, '“Then I can stop laying the table,” they say. And then: “Thank you. The others all said that they would ask round.”'] : `“Second door,” says ${w.other}, and is already walking. You could still call something after them. It would have to be very good.` }, // prettier-ignore
      lie: { do: w => (w.why === 'missing' ? `“I saw ${w.name2}. On a ship. Very well.”` : '“They have moved. Far away. Over there.”'), tell: w => (w.why === 'missing' ? 'Say that somebody has seen them, and that they were well.' : 'Send them somewhere else.'), says: w => w.why === 'missing' ? `“On a ship,” says ${w.other}. “That would be just like ${w.name2}.” It is a good face that they make. You will see it again at night.` : `${w.other} looks the way you point for a long time. “That far,” they say. “For ${w.many}.” And goes.` }, // prettier-ignore
      pay: { do: w => `“What is it worth?” Give ${w.sum} in coin`, tell: 'Pay it, and there is peace.', says: w => `${w.other} looks at the coin, and then at the stick, and does not know where to put it. “I had got myself so ready,” they say.` }, // prettier-ignore
      warn: { do: w => `Say nothing, and get to ${w.to} first`, tell: w => `Say nothing to them, and go and warn ${w.name2}.`, says: w => `You say that the name means nothing to you. ${w.other} goes on asking, slowly, one door after another. You have some time. Not much.` }, // prettier-ignore
      pass: { do: '“I know nobody.”', tell: 'You know nothing.', says: w => `“Nobody knows anybody,” says ${w.other}. “It is a wonder that there are villages.”` }, // prettier-ignore
    },
    there: w => [`${w.name2} goes quite white, and then goes and fetches it. It has not even been touched. “I only wanted to have some,” says ${w.name2}.`, `In the morning it stands before a door in ${w.home}, and nobody was ever there.`], // prettier-ignore
    ended: {
      late: w => `${w.other} has been to ${w.to}, and has found the door. You had meant to be there first.`,
    },
    note: w => `${w.other} is looking for ${w.name2}, with a stick. You wanted to be in ${w.to} first.`,
  },
  after: {
    calls: () => 'Somebody is running after you, and has been for some time.',
    met: w => [`“You have ${w.thing},” says ${w.other}, out of breath. “I saw it in the last village. No, do not show it! You show it to everybody!”`, `“I would give you ${w.sum} in coin for it. And I would not walk about with it, if I were you.”`], // prettier-ignore
    asks: w => [`${w.other} came running after me all the way from ${w.home}, and wants ${w.thing} that I have. ${w.sum} in coin.`, 'Nobody has ever run after anything of mine.'], // prettier-ignore
    ways: {
      ask: { do: '“What is it to you?”', tell: 'Ask why they want it so much.', says: w => `“It was ${w.dead}’s. We were to have been married,” says ${w.other}, “or we were not, depending on which of us you ask. You ask me.”` }, // prettier-ignore
      sell: { do: w => `Sell it for ${w.sum}`, tell: 'Sell it.', says: w => `${w.other} takes it in both hands, and is gone before you have counted.` }, // prettier-ignore
      give: { do: 'Give it to them', tell: 'Give it to them. It is not yours.', says: w => `“For nothing?” says ${w.other}. “One does not give ${w.thing} away for nothing.” And then says nothing for a while, and holds it.` }, // prettier-ignore
      refuse: {
        do: '“It is mine.”',
        tell: 'Keep it.',
        says: w => `“Yes,” says ${w.other}. “That is what ${w.dead} said.” They do not go far.`,
      },
    },
    ended: {
      stolen: w => `You look for ${w.thing} this morning, and it is not there. There are a few coins less in the world of ${w.other}’s worries.`, // prettier-ignore
      'let be': () => null,
    },
    note: w =>
      w.did === 'refuse' ? `${w.other} wants ${w.thing} that you have, and has not gone far.` : null,
  },
};
// What one of them says to whoever has told them what they would do. They have not done it yet.
export const HEARD = [
  '“I had thought of that,” they say, “and then I had thought of something else. But I had thought of it first.”',
  '“So,” they say. “Well. Then I shall do that. If it goes wrong, I shall say that it was you.”',
  '“You say that as if it were easy,” they say, and go to do it, before it is not.',
  '“Would you really?” they say. They look at you for some time, to see if you would.',
  '“Good,” they say. “I only wanted somebody to say it who does not live here.”',
];
