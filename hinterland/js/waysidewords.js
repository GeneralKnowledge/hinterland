// What is said in the meetings of base/wayside.js. In the same form as roadwords.js, and put with the others: calls, met, asks, ways { do, tell, says, heard },
// there, ended, note. heard: what somebody of a village says who has been told to go and ask.
import { ROADS } from './roadwords.js';

const way = (do_, tell, says, heard) => ({ do: do_, tell, says, ...(heard && { heard }) }),
  none = () => null;

Object.assign(ROADS, {
  quack: {
    calls: () => 'Somebody is running towards you, clinking.',
    met: w => w.asked ? [`${w.other} looks past your elbow, down the road, and clinks.`] : ['“You have not seen me,” says whoever it is, from behind you, with both hands on your coat. There is a tray of little bottles between you.', `“I am a doctor. I was a doctor. In ${w.home} they are quite healthy, they have been running for a mile.”`], // prettier-ignore
    asks: w => [`${w.other} is sitting behind our wood with a tray of bottles, and ${w.second} from ${w.home} is at the door with a stick.`, 'They both say that it is about my health.'], // prettier-ignore
    ways: {
      ask: way('“What is in the bottles?”', 'Ask what is in the bottles.', w => [`“Water,” says ${w.other}. “And honey. And it says on it what it is for. Most of them are cured by the writing.”`, '“One of them died,” they say after a while. “But not of that.”'], w => `“I asked. It is water and honey,” they say. “${w.other} says that most people are cured by the writing.”`), // prettier-ignore
      hide: way('Point the wrong way', 'Say that they went the other way.', w => [`${w.second} comes round the bend with a stick, and you point at the hill. ${w.second} thanks you, and runs up it.`, '“That was very well done,” says your coat. “You should sell something.”']), // prettier-ignore
      point: way('Step aside', 'Open the door a little further.', w => [`${w.second} comes round the bend with a stick, and you are standing a step further to the left than you were.`, `${w.other} looks at you as if you had been a cure. Then there is a good deal of glass.`]), // prettier-ignore
      drink: way('Take a bottle, and drink it', 'Drink one. Then you will know.', w => [`It says on it: FOR THE LEGS. It is the river, with honey in it. “And?” asks ${w.other}. You say that you have had nothing wrong with your legs.`, '“There you are,” they say.']), // prettier-ignore
      pass: way('“This has nothing to do with me.”', 'Keep out of it.', () => '“Nobody ever has,” they say, and run on, in front of somebody else’s dog.'), // prettier-ignore
    },
    ended: {
      hide: w => `In ${w.home} they know now that you cannot tell left from right.`,
      point: none,
      drink: none,
    },
  },

  deserters: {
    calls: () =>
      'Two people are coming along the road in step. One of them notices it, and they stop doing it.',
    met: w => w.asked ? [`${w.second} is standing on one foot, so that at least one of the boots cannot be seen.`] : ['“We are farmers,” says the first one, before you have said anything. “We farm,” says the other.', 'Their shirts are far too small. Their boots are very good, and all four of them are the same.'], // prettier-ignore
    asks: w => [`There are two in our barn. ${w.other} and ${w.second}. They say that they are farmers, and they have folded the straw.`, `I think that they were with ${w.home}. I think that they have stopped.`], // prettier-ignore
    ways: {
      ask: way('“What do you farm?”', 'Ask them what they farm.', w => [`They look at each other. “Cows,” says ${w.other}. “In rows,” says ${w.second}.`, `And then ${w.other} says: “There was a field. We were to walk across it. We had done it twice already, and there were fewer of us each time, and it was always the same field.”`], w => `“Cows, they say,” they tell you. “In rows. And then ${w.second} had to go out for a moment. It was about some field.”`), // prettier-ignore
      feed: way('Give them two of your bread', 'Give them something, and do not ask.', () => ['They divide it so exactly that it takes longer than the eating.', '“If anybody asks,” says one of them. “Farmers,” you say.']), // prettier-ignore
      stay: way('“There is a village here that needs hands.”', 'You have a field. They have hands.', w => [`“Would they ask about the boots?” says ${w.second}. You say that they would ask where to get some.`, 'They go off, and you can hear them trying not to do it in step.']), // prettier-ignore
      report: way(w => `“They will want to know that in ${w.home}.”`, w => `Tell them in ${w.home}.`, w => [`“Yes,” says ${w.other}. “They will.” They do not run. It is odd to see: they stand up straight, and wait, as they have been taught.`, w.n ? `It is worth ${w.n} in coin in ${w.home}. Somebody counts it out who does not look up.` : `In ${w.home} they write it down, and have nothing to pay it with.`]), // prettier-ignore
      pass: way('“Good harvest.”', 'You have not seen them.', () => '“And to you,” says one of them. “Cows,” says the other.'), // prettier-ignore
    },
    ended: {
      feed: none,
      stay: () => 'There are two more at work in the fields than there were, in very straight lines.',
      report: none,
    },
  },

  gravedigger: {
    calls: () => 'Somebody is digging beside the road ahead. Every few strokes they stop, and count.',
    met: w => w.asked ? [`${w.other} has gone back to digging. It is not deep yet.`] : [`“Do not step there,” says whoever is digging. “That one is ${w.dead}, I think. It was in the cap.”`, 'There is one spade, and a good deal to do. Some of them had one colour on, and some the other. They have been laid down as they came.'], // prettier-ignore
    asks: w => [`${w.other} is burying the ones from the fight, out by the road, both sorts. I have said that I have a bad back.`, 'I have not got a bad back.'], // prettier-ignore
    ways: {
      ask: way('“Did you know them?”', 'Ask whose they are.', w => [`“No,” says ${w.other}. “I came by with a spade. I was going to do my beans.”`, `“That one is from ${w.to}. Somebody ought to say so there. I have nobody I could send, they are all lying down.”`], w => `“One of them is from ${w.to},” they say. “${w.dead}. It was in the cap. They do not know it there yet.”`), // prettier-ignore
      dig: way('Take the spade for a while', 'Take the spade. They need a rest.', w => [`You dig, and ${w.other} sits on the edge with their feet in it. It is warm work. Nobody says anything that matters.`, 'When it is done there is no telling which of them had which colour on.']), // prettier-ignore
      name: way(w => `“I shall see that they know it in ${w.to}.”`, w => `Send word to ${w.to}.`, w => `“${w.dead},” says ${w.other}, and spells it, and then wipes the cap with a sleeve and gives it to you. “So that they see that it is true.”`), // prettier-ignore
      boots: way('“They will not need the boots.”', 'There are boots there that nobody is using.', w => [`“No,” says ${w.other}, and goes on digging, and does not look while you do it. They come off harder than one would think.`, w.n ? `There are ${w.n} in coin in them, in ${w.home}.` : `In ${w.home} nobody has any coin for them, and you leave them on a wall.`]), // prettier-ignore
      pass: way('Go on', 'You have a bad back.', () => 'You can hear the spade for a long time, and then you cannot tell whether you still hear it.'), // prettier-ignore
    },
    ended: { dig: none, name: w => `In ${w.to} they have hung up the cap.`, boots: none },
  },

  wedding: {
    calls: () => 'Singing is coming along the road. It is the same verse each time.',
    met: w => w.asked ? [`${w.second} is asleep on their feet, with a wreath on. ${w.other} holds them by it.`] : [`“Have you seen ${w.kin}?” says ${w.other}. There are flowers on all three of them, in places where nobody puts flowers. “It is ${w.kin}’s wedding. We have everything. We have the cake.”`, '“We had the cake,” says somebody behind.'], // prettier-ignore
    asks: w => [`${w.other} and the others were here with the whole wedding, and wanted to know whether ${w.kin} was here. It is ${w.kin}’s wedding.`, 'They have looked in the oven.'], // prettier-ignore
    ways: {
      ask: way('“When did you last have them?”', 'Ask where they had them last.', w => [`They think about it, one after the other. “At the bridge we were all there,” says ${w.other}. “Then there was the ditch.”`, w.good === 'cold' ? '“There was some talk at the ditch,” says somebody, “about whether one has to.”' : '“It was a very good ditch,” says somebody.'], () => '“There was a ditch,” they say. “They all remember the ditch.”'), // prettier-ignore
      found: way('“Has anybody looked in the ditch?”', 'It will be the ditch.', w => [`Nobody has looked in the ditch. You go back with them as far as it, and there is ${w.kin}, on their back, with both shoes on their chest.`, w.good === 'cold' ? `“I was only thinking,” says ${w.kin}. “I have finished.”` : `“There you all are,” says ${w.kin}. “I have been married for hours.”`]), // prettier-ignore
      bread: way('Give them one of your bread', 'They need something in their stomachs.', () => 'They sing for it. It is the verse. You learn that there is a second one, and that nobody knows it.'), // prettier-ignore
      stand: way('“I could stand in.”', 'Go along, and stand there instead.', w => [`They look at you, from several sides. “From behind,” says ${w.other}, “one would not know.”`, `So you stand in ${w.to} beside somebody you have never seen, and say yes where one says yes. They are very nice about it. They say that you may go now.`]), // prettier-ignore
      pass: way('“Congratulations.”', 'Wish them luck.', () => '“Thank you,” they say, all three, and turn round, and go back the way they came, and then turn round again.'), // prettier-ignore
    },
    ended: {
      found: none,
      bread: none,
      stand: w => `There are people in ${w.to} who will always greet you now, and one who does not know how.`,
    },
  },

  runaway: {
    calls: () => 'Somebody quite small is coming along the road, in the middle of it, with a spoon.',
    met: w => w.asked ? [`${w.other} looks at the hill, and at the sun, which is lower than it was.`] : ['“I am going to the robbers,” says whoever it is. They may be eight. “You cannot stop me. I have got a spoon.”', `“There are people up there who do what they like all day. ${w.kin} says that I cannot even hold a goose.”`], // prettier-ignore
    asks: w => [`There is a child from ${w.home} on our step, ${w.other}, who wants to know where one signs up with the robbers.`, 'I have given them some soup. They had their own spoon.'], // prettier-ignore
    ways: {
      ask: way('“What happened with the goose?”', 'Ask about the goose.', w => [`“It went under the bed,” says ${w.other}. “And then it came out.” They show you where it came out. It is a good bruise.`, '“I can hold a goose,” they say. “Nobody can hold that goose.”'], () => '“It was about a goose,” they say. “I know that goose.”'), // prettier-ignore
      home: way('“I am going that way too.”', 'Take them home. Do not say that it is home.', w => [`“This is not the way to the robbers,” says ${w.other} after a while. You say that it is the long way.`, 'They take hold of your bag, so that you do not get lost.']), // prettier-ignore
      feed: way('Give them one of your bread', 'Give them something to eat, and wait.', w => [`${w.other} sits down to eat it. One can see it getting less urgent.`, '“Do the robbers have supper?” they ask. You say that you do not think so, not as a rule. “I might go tomorrow,” they say.']), // prettier-ignore
      robber: way(w => `“I know them. ${w.boss} sends everybody to bed at six.”`, 'Tell them that the robbers have to wash.', w => [`“At six?” says ${w.other}. And they wash, you say. Behind the ears. ${w.boss} looks.`, `${w.other} thinks about it for as long as one can on one leg. Then they go home, quite quickly, and hold the spoon as if they had only come to fetch it.`]), // prettier-ignore
      pass: way('“Good luck.”', 'It will soon be dark. They will see.', () => 'You look round once. They are sitting on a stone, and looking to see whether you look round. By dark they are at home.'), // prettier-ignore
    },
    there: w => [`“There you are,” says ${w.kin}, to ${w.other}, and not to you. And then, to you, without a word, half a cheese, which you have to give back because it is all there is.`, '“I know the way now,” says somebody from under an arm.'], // prettier-ignore
    ended: { home: none, feed: none, robber: none },
    note: w => `${w.other} is going to the robbers with you. It is the way to ${w.home}.`,
  },

  collectors: {
    calls: () => 'Two people are standing by the road with two books, back to back.',
    met: w => w.asked ? ['They have both turned to a clean page.'] : [`“You will know,” says ${w.other}. “Whose is ${w.home}? I have it in the book. It is ours.” “I have it in the book as well,” says ${w.second}. “It is ours.”`, 'They have both come for the same coin. There has been a good deal of war about it, and nobody has told the books.'], // prettier-ignore
    asks: w => [`There are two here with a book each, and they both want what we owe. ${w.other} says that we belong to one, and ${w.second} says to the other.`, 'I said that I would ask. I said it very slowly.'], // prettier-ignore
    ways: {
      ask: way('“What does it say on the sign?”', 'Ask to see the books.', w => [`“It says ${w.home},” they both say.`, `You may look into the books. In the one it has belonged to ${w.to} since the spring. In the other it has belonged to ${w.at2} for ever, with a stain on it.`], w => `“In one book it is ${w.to}’s,” they say, “and in the other ${w.at2}’s. They both use the same ink.”`), // prettier-ignore
      true: way(w => `“${w.to}’s.”`, w => `It belongs to ${w.to}. Say so.`, w => [`${w.other} makes a tick. ${w.second} makes a cross, and looks along the road, which is long, and uphill.`, w.n ? `${w.n} in coin goes into the bag for ${w.to}. Nobody in ${w.home} looks as if they thought that there was a right answer.` : `It turns out that there is nothing in ${w.home} to collect.`]), // prettier-ignore
      false: way(w => `“${w.at2}’s.”`, w => `Say ${w.at2}. They are further off.`, w => [`“Ha,” says ${w.second}. ${w.other} turns the book upside down, in case it says something else that way.`, w.n ? `${w.n} in coin goes to ${w.at2}, which will be surprised.` : `It turns out that there is nothing in ${w.home} to collect.`]), // prettier-ignore
      none: way('“Nobody’s. It has been given back.”', 'Say that it has been given back.', w => [`“To whom?” says ${w.other}. “To itself,” you say. They look for it in both books.`, '“There is no column for that,” says one of them. They go off together to ask, in the same direction, arguing about which of them is allowed to.']), // prettier-ignore
      pass: way('“I am not from here.”', 'You do not know. Nobody knows.', () => '“That is what they said in there,” says one of them. “All of them.”'), // prettier-ignore
    },
    ended: { true: none, false: none, none: w => `Nobody has collected anything in ${w.home} this time.` },
  },

  bounty: {
    calls: () =>
      'Two people with swords are coming towards you. One of them is holding up a piece of paper, and looking past it at you.',
    met: w => w.asked ? [`${w.other} holds the drawing at arm’s length, and then the other way up.`] : [`“Turn your head,” says ${w.other}. “To the side. No. The other side has more nose.”`, 'It is a drawing of somebody. It might be anybody. It might be a turnip that somebody was fond of.'], // prettier-ignore
    asks: w => [`Two were here with swords and a drawing, and asked whether it was me. It was not me. I had never thought so much about my nose.`, `It is ${w.boss} they want. There are ${w.sum} in coin for it.`], // prettier-ignore
    ways: {
      ask: way('“Who is it?”', 'Ask who it is meant to be.', w => [`“${w.boss},” says ${w.other}. “There are ${w.sum} in coin on that head in ${w.home}. We have brought in four already.”`, `“None of them was ${w.boss},” says ${w.second}. “One of them was very offended.”`], w => `“It is ${w.boss},” they say. “They have brought in four, and none of them was it.”`), // prettier-ignore
      where: way('Show them the right hill', 'Tell them which hill.', w => [`You show them the hill. “There is smoke there,” says ${w.other}. Yes, you say. That is how one knows.`, `“There are a good many of them,” says ${w.second}, after a while. They go and fetch some more people, first.`]), // prettier-ignore
      wrong: way('Show them another hill', 'Show them some other hill.', () => 'You show them a hill. It is a good hill, and there is nobody on it. They thank you, and go up it with their swords out.'), // prettier-ignore
      nose: way(w => `“It looks like ${w.second}.”`, 'Tell them whom it looks like.', w => [`${w.other} looks at the drawing, and then at ${w.second}. “Turn your head,” says ${w.other}.`, '“We have known each other for nine years,” says the other. “Turn it,” they say. They go on, one behind the other, and the one in front keeps looking round.']), // prettier-ignore
      pass: way('“I am in a hurry.”', 'It is not you. That is enough.', () => '“That is what somebody would say,” says one of them, and they look after you for a long time, past the paper.'), // prettier-ignore
    },
    ended: { where: none, wrong: none, nose: none },
  },

  yields: {
    calls: () => 'Somebody is walking towards you with both hands in the air. They look as if they had been walking like that for some time.', // prettier-ignore
    met: w => w.asked ? [`${w.other}’s arms are coming down by themselves, a little at a time.`] : ['“I give up,” says whoever it is. “I have given up three times today. One of them ran, and two gave up as well, and then we stood there.”', 'There is a knife in their belt. They ask you to take it, because their hands are up.'], // prettier-ignore
    asks: w => [`${w.other} is standing in front of our house with their hands up. They were with ${w.band}. There is nobody else left of it.`, 'I have gone in and shut the door. When I looked again, they had sat down, with their hands up.'], // prettier-ignore
    ways: {
      ask: way('“Whom were you with?”', 'Ask whom they were with.', w => [`“${w.band},” they say. “There were a good many of us. It was quite nice, in the evenings.” They look at the road behind them. “They went into the one wood, and I had gone back for the pan.”`, 'The pan is on their back. It has a dent in it that somebody made from the outside.'], w => `“${w.band},” they say. “They had gone back for the pan, and when they came there was nobody left to cook for.”`), // prettier-ignore
      take: way('“All right. Put your hands down.”', 'Somebody has to take it. Let them in.', w => [`${w.other} puts them down, and looks at them. “What does one do now?” they say. You say that one goes to the village there, and asks whether anybody needs a pan.`, 'They look round twice, to see whether you meant it.']), // prettier-ignore
      seat: way(w => `“Come along to ${w.to}.”`, w => `Take them to ${w.to}. There is coin for that.`, w => [`They walk in front of you the whole way, with their hands up, though you have said that it is not necessary.`, w.n ? `There are ${w.n} in coin for it. “Is that all?” says ${w.other}, rather hurt.` : 'There is nothing in the chest to pay for it. They put their name into a book, and spell it wrong.']), // prettier-ignore
      feed: way('Give them one of your bread', 'Give them something to eat.', () => 'They look at the bread, and at their hands, and at the bread. In the end you have to put it in their mouth.'), // prettier-ignore
      pass: way('“Not today.”', 'You have no use for it.', () => '“No,” they say. “Nobody has.” You hear them behind you, later on, giving up to a cow.'), // prettier-ignore
    },
    ended: {
      take: w => `Somebody has hung up a pan with a dent in it, in ${w.home}.`,
      seat: none,
      feed: none,
    },
  },

  sickline: {
    calls: () => 'There is a row of stones across the road ahead, and somebody stands behind it and waves. It does not mean: come.', // prettier-ignore
    met: w => w.asked ? [`${w.other} has sat down on their side. There is a good deal of room on their side.`] : ['“That is far enough,” says whoever stands there, quite kindly. “We have it. We stay on this side of the stones, and you stay on that.”', `“I am ${w.other}. From ${w.home}. Say something. It does not matter what. I have heard everything that they know in there.”`], // prettier-ignore
    asks: w => [`They have it in ${w.home}, and have laid stones across the road, and ${w.other} stands behind them all day.`, `I know ${w.other}. I said good day. They said it back four times.`], // prettier-ignore
    ways: {
      ask: way('“How many?”', 'Ask how it is in there.', w => [`“We stopped counting when it got to people one counts with,” says ${w.other}.`, `“Is ${w.kin} well, over there in ${w.to}? I should like them to know that I am standing. Only that. That I am standing up.”`], w => `“${w.other} would like ${w.kin} to know that they are standing,” they say. “Up. That was all.”`), // prettier-ignore
      throw: way('Throw two of your bread over', 'Throw them some bread.', w => `You throw. ${w.other} catches one of them, and the other goes into the nettles, and they go in after it with both arms. “Two!” they call, over their shoulder, to somebody you cannot see.`), // prettier-ignore
      word: way(w => `“I shall tell ${w.kin}.”`, w => `Somebody ought to tell ${w.kin}.`, w => `“That I am standing up,” says ${w.other}. “And that I have found the key. They will know.”`), // prettier-ignore
      over: way('Step over the stones', 'Go over and sit with them.', w => [`“You must not do that,” says ${w.other}, and does not step back. You sit down beside them on the wall. It is an ordinary wall.`, 'They talk until it is nearly evening. You hold their hand for some of it. Afterwards you wash in the brook, for a long time, and do not know whether that helps.']), // prettier-ignore
      pass: way(
        '“I wish you well.”',
        'Wish them well, from here.',
        () => '“Yes,” they say. “One can do that from there.”',
      ),
    },
    there: w => [`You tell ${w.kin} that ${w.other} is standing up, and that the key has been found.`, '“The key,” says whoever it is, and laughs, and has to sit down. They do not tell you what it is the key to.'], // prettier-ignore
    ended: { throw: none, word: none, over: none },
    note: w => `${w.kin} in ${w.to} is to know that ${w.other} is standing up, and has found the key.`,
  },

  door: {
    calls: () => 'There is a door ahead. It is standing by the road, and there is no house.',
    met: w => w.asked ? [`${w.second} has opened the door a little, and shut it again. It still squeaks.`] : [`“Mind the step,” says ${w.other}, from habit. There is no step. There is a door in its frame, with two people beside it who have been carrying it.`, '“It was the only thing that did not burn,” says the other. “It was open.”'], // prettier-ignore
    asks: w => [`${w.other} and ${w.second} have come by with a door. It is from their house. The rest was burnt.`, 'They set it down in front of ours, and knocked.'], // prettier-ignore
    ways: {
      ask: way('“Where are you going with it?”', 'Ask where it is going.', w => [`“To ${w.to},” says ${w.other}. “There is room there, they say. For a door there is always room, one only has to have something behind it.”`, `${w.second} shows you the marks on the frame, and how tall everybody was. They go up quite high.`], w => `“To ${w.to},” they say. “They have got all their children on the frame. How tall they were.”`), // prettier-ignore
      carry: way('Take one end', 'Take one end of it, as far as it goes.', w => `It is heavier than one would think that a door is. “Left,” says ${w.other}, in front, whenever there is something on the right. It goes better when one thinks that one is going in.`), // prettier-ignore
      coin: way(w => `Give them ${w.sum} in coin`, 'Give them something towards the walls.', w => `${w.second} opens the door, puts the coin down behind it, and shuts it again. “So that it has something,” they say.`), // prettier-ignore
      knock: way('Knock', 'Go and knock on it.', w => [`They look at each other. “Who is it?” says ${w.other}. You say who it is.`, `“Come in,” they both say, and ${w.second} opens the door, and you go in, and stand with them in the grass. They ask whether you have eaten. They show you where the table was.`]), // prettier-ignore
      pass: way('Walk round it', 'Leave them their door.', () => 'You walk round it. It seems rude, somehow, and you go back and walk round it the other way.'), // prettier-ignore
    },
    there: w => [`In ${w.to} they have cleared a place, without having been asked. The door is put down on it, and for a while everybody stands in front.`, `Then ${w.other} goes in. “It will do,” they say, from the other side.`], // prettier-ignore
    ended: {
      carry: w => `In ${w.to} there is a door, and by and by there will be a house round it.`,
      coin: none,
      knock: none,
    },
    note: w => `You have one end of a door that has to go to ${w.to}.`,
  },

  bearer: {
    calls: () => 'There are three ahead, standing round something long in the grass. One of them waves, and then thinks that one ought not to wave.', // prettier-ignore
    met: w => w.asked ? [`${w.third} has put a coat over the face. It keeps slipping.`] : [`“Are you strong?” says ${w.other}. They are bringing ${w.dead} home to ${w.to}. “It takes four. We had thought that one could do it with three, and change.”`, 'They have been changing since the bridge, and it was always somebody else’s turn. Nobody is looking at anybody.'], // prettier-ignore
    asks: w => [`${w.other}, ${w.second} and ${w.third} are bringing ${w.dead} home, and it takes four, and they have asked me.`, `I did not like ${w.dead}. I do not know whether one may say that, if one carries.`], // prettier-ignore
    ways: {
      ask: way(w => `“What was ${w.dead} like?”`, 'Ask them what it was like, living with them.', w => [`“Heavy,” says ${w.second}, and there is a silence, and then ${w.third} makes a noise that is not crying.`, `“They owed me a ladder,” says ${w.other}. “They always said: when I come back.”`], w => `“They told me about a ladder,” they say. “I think that I shall go.”`), // prettier-ignore
      carry: way('Take the fourth corner', 'Take a corner. One may say it afterwards.', w => `It goes at once, with four. Nobody has to count. “Left a little,” says ${w.other}, and ${w.dead} goes left a little.`), // prettier-ignore
      coin: way(w => `Give them ${w.sum} in coin for the digging`, 'Pay somebody to do it.', w => `“For the digging,” says ${w.other}, and looks at it. “That is the first thing today that anybody has thought of.”`), // prettier-ignore
      talk: way('“Say something about them. Each of you.”', 'Let each of them say something, before they go on.', w => [`It takes a while. ${w.second} begins with the ladder, and ${w.third} with a dog, and ${w.other} with something that was not for strangers, and says it anyway.`, 'Then they pick it up, all at once, without having talked about it, and it seems to be light enough.']), // prettier-ignore
      pass: way(
        '“I am going the other way.”',
        'You do not have to.',
        w => `“So was ${w.dead},” says one of them.`,
      ),
    },
    there: w => [`You put ${w.dead} down where they tell you to, in ${w.to}. Your shoulder feels as if something were still on it.`, 'Somebody brings you water, and holds the cup while you drink, as if you had come a very long way.'], // prettier-ignore
    ended: { carry: none, coin: none, talk: none },
    note: w => `You have the fourth corner of ${w.dead}, as far as ${w.to}.`,
  },

  avenger: {
    calls: () => 'Somebody is coming along the road and practising something with one arm. They stop when they see you, and then do it once more.', // prettier-ignore
    met: w => w.asked ? [`${w.other} puts the knife away, and has to take it out again, because that was the wrong side.`] : [`“I am going to kill ${w.boss},” says whoever it is. They say it as one says what one has to get in the market. “For ${w.dead}.”`, 'It is a bread knife. There are still crumbs on it.'], // prettier-ignore
    asks: w => [`${w.other} from ${w.home} was here, and wanted to know which hill ${w.boss} is on. They had a bread knife.`, `${w.dead} was theirs. I said that I should have to think which hill.`], // prettier-ignore
    ways: {
      ask: way('“Have you done it before?”', 'Ask whether they have ever done it.', w => [`“I have done hens,” says ${w.other}. “One holds them under the arm.”`, `They look at the hill. “${w.dead} used to do the hens,” they say. “I only held them.”`], () => '“Only hens,” they say. “And they only ever held them.”'), // prettier-ignore
      out: way(w => `“Tell me about ${w.dead}.”`, w => `Get them to talk about ${w.dead}.`, w => [`${w.other} tells you about ${w.dead}. It begins with the hens, and it goes back a long way from there, and when they get to the end of it the sun is behind the hill.`, '“It is too late now,” they say. “For today.” They use the knife to cut you some bread.']), // prettier-ignore
      court: way('“Let it be written down.”', 'Have it written down. That is what they are for.', w => `“Will that do anything?” says ${w.other}. You say that it is how the others begin, the ones who have swords. They spell out ${w.boss} for you. They have thought about how it is spelt.`), // prettier-ignore
      show: way('Show them which hill', 'Show them the hill.', w => w.how === 'dead' ? [`“Thank you,” says ${w.other}, and gives you their hand, and goes up.`, 'It is still light when the birds fly up, all at once. You wait until it is dark. Nobody comes down who is from there.'] : [`“Thank you,” says ${w.other}, and gives you their hand, and goes up.`, `In the morning they are sitting by the road. “There was a tree,” they say. “I stood behind it. ${w.boss} was singing. I had not thought that they would be singing.”`]), // prettier-ignore
      pass: way('“That is between you and them.”', 'It is not your dead.', () => '“Yes,” they say. “That is how I see it too.” At the next bend they stop, and do it once more with the arm.'), // prettier-ignore
    },
    ended: {
      out: none,
      court: none,
      show: none,
      dead: w => `In ${w.home} they ask who it was that showed ${w.other} the way.`,
    },
  },

  weather: {
    calls: () => 'Somebody is coming along the road with their face turned up, and walks into nothing, which is remarkable.', // prettier-ignore
    met: w => w.asked ? [`${w.other} has wetted a finger, and holds it up, and nods at it.`] : [`“${w.rain ? 'Rain' : 'Dry'},” says whoever it is. “By the day after tomorrow. I have it in the knee.”`, `“You do not believe it. Nobody believes the knee. I shall put ${w.sum} in coin on the knee.”`], // prettier-ignore
    asks: w => [`${w.other} from ${w.home} says that it will ${w.rain ? 'rain' : 'stay dry'}, by the day after tomorrow, and wants to put ${w.sum} in coin on it.`, 'They have it in the knee. I have a knee as well, and it says nothing.'], // prettier-ignore
    ways: {
      ask: way('“Which knee?”', 'Ask which knee it is.', () => ['“The left one is rain,” they say. “The right one is death, but it is not always right.”', 'They stand on one and then on the other, to let you hear. You hear something.'], () => '“The left one,” they say. “I listened to it. It does make a noise.”'), // prettier-ignore
      against: way(w => `“${w.sum} in coin that it ${w.rain ? 'stays dry' : 'rains'}.”`, 'Put your coin against it.', w => `You shake hands on it. “You will see,” says ${w.other}, and looks up, and so do you. From now on it is your sky too.`), // prettier-ignore
      with: way('“Then I shall believe the knee.”', 'Believe the knee. It costs nothing.', w => `${w.other} is so surprised that they look down. “Nobody has ever,” they say. And then, rather worried: “It is only a knee.”`), // prettier-ignore
      pass: way(
        '“We shall see.”',
        'You will see when you get wet.',
        () => '“That is not what one says to a knee,” they say.',
      ),
    },
    ended: {
      lost: w => `It ${w.rain ? 'rained' : 'stayed dry'}. ${w.sum} in coin for the knee.`,
      won: w => `It ${w.rain ? 'stayed dry' : 'rained'}. The knee was wrong. Somebody from ${w.home} brings you what it owes.`, // prettier-ignore
      with: none,
    },
    note: w => w.left === 'bet' && `By the day after tomorrow it will ${w.rain ? 'rain' : 'stay dry'}, says a knee from ${w.home}, and you have said that it will not.`, // prettier-ignore
  },

  heralds: {
    calls: () => 'Two people are coming along the road with a drum. They stop in front of every tree, in case there is somebody behind it.', // prettier-ignore
    met: w => w.asked ? [`${w.second} holds the sticks over the drum, and waits for you to be glad.`] : [`“Hear!” says ${w.other}. There is a roll on the drum. “${w.name2} rules in ${w.to}! All who hear it are glad!”`, 'They look at you. You are all who hear it.'], // prettier-ignore
    asks: w => [`They were here with the drum. ${w.name2} rules in ${w.to}, and we are glad. They wrote down how glad.`, 'They are coming back, for those who were in the fields.'], // prettier-ignore
    ways: {
      ask: way('“What happened to the last one?”', 'Ask what became of the one before.', w => [`They look at the paper, both sides of it. “It does not say,” says ${w.other}.`, `“There was another paper,” says ${w.second}. “We were on the road with it for a week. We had just learnt it.”`], () => '“They have a whole bag of papers,” they say. “They have only crossed out the name.”'), // prettier-ignore
      cheer: way(w => `“Long live ${w.name2}!”`, 'Be glad. It is soon over.', w => `“Glad,” says ${w.second}, and writes it down. “A little louder would have been very glad,” says ${w.other}, “but that is good as well.”`), // prettier-ignore
      boo: way('Say what you think of it', 'Say what you think.', w => [`You say what you think. It is quiet afterwards. ${w.second} has stopped with the pencil in the air.`, `“How does one spell that?” they say. ${w.other} says it for them, slowly, and seems to enjoy it.`]), // prettier-ignore
      bread: way('“And what will bread cost?”', 'Ask what it will do to the bread.', w => [`There is a roll on the drum, because ${w.second} thought that it was the end. “Bread,” says ${w.other}, and goes through the whole paper with a finger.`, '“There is nothing about bread,” they say. “That is odd, when one thinks about it.” They write that down.']), // prettier-ignore
      pass: way('Walk on', 'You were in the fields.', () => 'Behind you they read it to a tree. The tree is glad.'), // prettier-ignore
    },
    ended: { cheer: none, boo: none, bread: none },
  },

  debts: {
    calls: () => 'Three people are standing ahead in a ring, and each of them has a hand out to the next.',
    met: w => w.asked ? ['None of them has put the hand down.'] : [`“${w.second} owes me two,” says ${w.third}. “I will pay when I have mine from ${w.other},” says ${w.second}. “And I when I have mine from ${w.third},” says ${w.other}.`, 'They have been standing here since the morning. Each of them is quite in the right.'], // prettier-ignore
    asks: w => [`${w.other} owes ${w.second} two in coin, and ${w.second} owes ${w.third}, and ${w.third} owes ${w.other}. They have been at it since the morning.`, 'They wanted me to say who has to begin. I said that I had something on the fire.'], // prettier-ignore
    ways: {
      ask: way('“What was it for?”', 'Ask what it was all for.', w => [`“A hen,” says ${w.other}. “The same hen,” says ${w.second}. “It came back to me,” says ${w.third}, “but it was older.”`, 'The hen is there too, as it turns out. It is the only one who has sat down.'], () => '“It was for a hen,” they say. “They have all had it.”'), // prettier-ignore
      lend: way(w => `Lend ${w.other} two in coin`, 'Lend one of them the two. Watch where it goes.', w => [`${w.other} gives it to ${w.second}, and ${w.second} to ${w.third}, and ${w.third} to ${w.other}, and ${w.other} gives it back to you. It is still warm.`, 'They look at their hands. “And now?” says one of them. Now nobody owes anybody anything. They go home, rather lost.']), // prettier-ignore
      say: way('“Then nobody owes anybody anything.”', 'Explain it to them.', w => [`You explain it. You use three stones. When you have done, ${w.second} says: “But then where are my two?”`, 'You explain it again. In the end they shake your hand, all three, as one does with somebody who means well.']), // prettier-ignore
      keep: way('“Give it to me. I will pass it round.”', 'Offer to hold the coin.', w => [`${w.other} has two in coin after all, in a shoe, for emergencies. They put it into your hand, and you are to pass it on.`, w.n ? `You are quite a long way off before one of them says: “To whom?”` : 'But it was a button.']), // prettier-ignore
      pass: way('Go round them', 'You have something on the fire.', () => 'One would have to break the ring to get through. You go round. They turn with you a little, all three, with their hands out.'), // prettier-ignore
    },
    ended: { lend: none, say: none, keep: none },
  },

  foragers: {
    calls: () => 'Soldiers are standing ahead round a heap of barrels. One of them holds a map, and turns it, and then walks round it.', // prettier-ignore
    met: w => w.asked ? ['There is a hen on the barrels, sitting on the peas as if it had signed for them.'] : [`“${w.to},” says ${w.other}. “Which way? We have been past that barn three times.” They have been carrying it all, since the cart. In the barrels there is food. It is everything that somebody had: there is half a cheese, with a knife still in it.`, `It is out of ${w.home}. ${w.kin} ran beside it for a while, and then did not.`], // prettier-ignore
    asks: w => [`There are soldiers outside with barrels, and it is all out of ${w.home}, and they want to know the way to ${w.to}.`, 'They are quite polite. They wiped their feet.'], // prettier-ignore
    ways: {
      ask: way('“Did they give you that?”', 'Ask them whose it is.', w => [`“It was foraged,” says ${w.other}. That is when one does not ask. “There is a paper for it. They can show the paper, and then they get it back, or something like it.”`, 'Nobody has the paper. Each of them thought that it was with one of the others.'], () => '“There is a paper for it,” they say. “They have left it somewhere.”'), // prettier-ignore
      right: way('Show them the way', 'Show them the way. They have swords.', w => `“Straight on?” says ${w.other}. “We never thought of straight on.” They pick it all up, and go past you. The hen looks at you for as long as it can.`), // prettier-ignore
      round: way('Show them the way round the hill', 'There is a way round the hill.', w => [`There is a way round the hill. It is a good way, with a view. It comes out in ${w.home}, at the back.`, w.n ? 'They come in from the other side, and are tired, and do not know it again, and somebody says to them: “Put it in there,” and they put it in there.' : 'There was nothing left in the barrels by then.']), // prettier-ignore
      receipt: way('“And who signs for it?”', 'Ask who signs for it. They hate that.', w => [`There is a pause. “Signs,” says ${w.other}. You say that in ${w.to} they will weigh it, and ask, and whoever has no paper pays. You have seen it.`, 'They unload the half of it for which they have no paper, by their own reckoning. The hen is among it.']), // prettier-ignore
      pass: way('“I am a stranger here.”', 'You do not know the way either.', () => '“So are we,” says one of them. “They said that we would be welcome.”'), // prettier-ignore
    },
    ended: {
      right: none,
      round: w => `They are eating in ${w.home} tonight, and do not understand it.`,
      receipt: none,
    },
  },

  scarecrow: {
    calls: () => 'There is a scarecrow beside the road. There is no field.',
    met: w => w.asked ? ['The scarecrow is a scarecrow again. One can see it breathe.'] : ['It is a good scarecrow. The boots are good. It has very kind eyes, and they move.', 'It sneezes. “No,” it says, when it sees that you have heard it.'], // prettier-ignore
    asks: w => [`${w.other} is standing out there as a scarecrow. It is because of ${w.home}. I said good day to them yesterday, before I knew that one should not.`, `${w.second} from ${w.home} was here, and asked. I have to say something by tomorrow.`], // prettier-ignore
    ways: {
      ask: way('“From whom?”', 'Ask it whom it is hiding from.', w => [`“${w.second},” says the scarecrow, without moving its mouth. “From ${w.home}. ${{ cards: 'There was a card that I had twice.', cure: 'There was a cure that they had once too often.', theft: 'There was something lying there, and then it was not lying there.' }[w.why]}”`, '“They have been past twice,” it says. “The second time they hung a hat on me.”'], w => `“It is ${w.second}, from ${w.home},” they say. “It told me without moving its mouth.”`), // prettier-ignore
      bread: way('Put one of your bread up its sleeve', 'Put some bread up its sleeve.', () => '“Thank you,” says the sleeve. When you look round from the bend, the scarecrow has turned its back to the road, and its elbows are moving.'), // prettier-ignore
      tell: way(w => `Tell ${w.second}`, w => `Tell ${w.second} that it has boots on.`, w => [`${w.second} comes, and walks round it once. “That is a good hat,” says ${w.second}. “That is mine.”`, w.n ? `There are ${w.n} in coin in it for you. The scarecrow looks at you, and now it does move its mouth.` : 'There is nothing in it for you. The scarecrow looks at you, and now it does move its mouth.']), // prettier-ignore
      crows: way('“Your arms are too low.”', 'Tell it how a scarecrow stands.', () => ['“Like this?” it says. Higher, you say. And the head to one side, as if it had been raining for years.', 'You go off a little, and look, and it is very good. A crow sits down on it, and it bears it.']), // prettier-ignore
      pass: way(
        '“Good day.”',
        'You saw a scarecrow. That is what you saw.',
        () => 'It does not answer. It is a professional.',
      ),
    },
    ended: { bread: none, tell: none, crows: none },
  },

  singers: {
    calls: () => 'Three people are standing by the road ahead, round a place where there is nothing, and they are humming.', // prettier-ignore
    met: w => w.asked ? ['They look at you, and then at the place in the grass, and then at you. It is about your length.'] : [`“Are you doing anything?” says ${w.other}. They are some of ${w.band}. They have a new way of burying, and it has to be practised. “Nobody has died,” says ${w.second}. “Not now, when one could use it.”`, `“One would only have to lie there,” says ${w.third}. “It does not hurt. We think.”`], // prettier-ignore
    asks: w => [`Some of ${w.band} are out there, and want somebody to lie down for them. They want to practise a burial.`, 'They were very friendly. They had a look at how long I am.'], // prettier-ignore
    ways: {
      ask: way('“What did you do until now?”', 'Ask how they did it before.', w => [`“We stood there,” says ${w.other}. “One stands there, and everybody thinks of something, and it is never the one who is dead.”`, `“So now we sing,” says ${w.second}. “It is hard to think of soup while one sings.” “I can,” says ${w.third}.`], () => '“They used to stand there and think of soup,” they say. “Now they sing.”'), // prettier-ignore
      lie: way('Lie down', 'Lie down for them. It is dry.', () => ['You lie down. They sing. You can see the sky, and three chins. They sing that you were somebody, and that the road is shorter by one.', 'You had not expected to mind. When you get up, one of them has to be told twice that it was only for practice.']), // prettier-ignore
      sing: way('Sing along', 'Sing with them.', w => [`You do not know it, and so you sing something else, beside it. ${w.other} lifts a hand, and everybody stops.`, '“Once more,” they say. “The wrong one. That was it.” They go home with it.']), // prettier-ignore
      real: way('“I know of one who has nobody.”', 'There is always one who has nobody. Tell them where.', w => [`You tell them where there is a mound by the road that nobody has sung at. ${w.third} takes off a cap that they have only just put on.`, '“That is not practice, then,” they say, and they are afraid of it, and they go.']), // prettier-ignore
      pass: way('“Not today.”', 'Not today.', () => '“No,” they say. “That is what one hopes.” They go on humming, round the place where there is nothing.'), // prettier-ignore
    },
    ended: { lie: none, sing: none, real: none },
  },

  socks: {
    calls: () => 'Somebody is coming along the road, and knitting, and does not look at either.',
    met: w => w.asked ? [`${w.other} counts the stitches, and gets to a different number.`] : [`“You get about,” says ${w.other}. “You will know my ${w.kin}. They went up into the hills, for the work.”`, '“There will be a good many of them up there, all out in the wet. Somebody has to see to their feet.” It is nearly a sock.'], // prettier-ignore
    asks: w => [`${w.other} from ${w.home} was here, with socks for ${w.kin}. ${w.kin} is with ${w.boss}’s people. Everybody knows that.`, `${w.other} does not know it. I looked at the socks the whole time.`], // prettier-ignore
    ways: {
      ask: way('“What work is it?”', 'Ask what they think that it is.', w => [`“With people,” says ${w.other}. “${w.kin} was always good with people. They come home with other people’s things, and say that they were given them.”`, 'The needles stop. They look at you, for the first time. “They were given them,” they say, “weren’t they.”'], () => '“They asked me whether they had been given them,” they say. “I said: what?”'), // prettier-ignore
      send: way(w => `“That hill. Go up and take them yourself.”`, 'Say which hill it is. Let them go up.', w => w.how === 'well' ? `But ${w.kin} is not up there any more, as it turns out. You say that they were well when you last heard. The sock is finished, and put away.` : [`${w.other} goes up the hill. You hear nothing for a long time, and then you hear a good deal, and it is all one voice.`, `They come down together. ${w.kin} has a sword on, and is carrying the knitting. “And you will apologise,” says ${w.other}, “to every single one of them.”`]), // prettier-ignore
      well: way(w => `“${w.kin} is well, and eats properly.”`, w => `Say that ${w.kin} is well. Say that they eat.`, w => `“I knew it,” says ${w.other}. “It is a dry hill, then.” You say that it is a dry hill. They give you the socks that were too small. They fit.`), // prettier-ignore
      tell: way(w => `Tell them what ${w.kin} does`, 'Tell them. Somebody will.', w => [`You tell them. ${w.other} listens, and finds the end of the wool, and begins to pull.`, 'It goes quite fast. When there is no sock any more, they wind it up into a ball, very tidily, and put it in their pocket. “It is good wool,” they say.']), // prettier-ignore
      pass: way('“I do not know them.”', 'You do not know them. You looked at the socks.', () => '“No,” they say. “They are very quiet.” The needles go on before they do.'), // prettier-ignore
    },
    ended: { send: w => `${w.kin} is at home in ${w.home}, with dry feet.`, well: none, tell: none },
  },

  duel: {
    calls: () => 'Two people with swords are standing ahead, a little too far apart.',
    met: w => w.asked ? [`${w.other} tries how one holds it, when one is holding it. ${w.second} looks how ${w.other} does it.`] : [`“You can count,” says ${w.other}. “To ten. Then it begins.” “I said that it is at ten,” says ${w.second}. “After ten,” says ${w.other}.`, `It is about some ${w.many}. Nobody has ever fought about anything here, and they have borrowed the swords.`], // prettier-ignore
    asks: w => [`${w.other} and ${w.second} are going to fight, with swords, over some ${w.many}. They want me to count.`, 'They asked me because I am known to be able to. It is a thing one is proud of, until then.'], // prettier-ignore
    ways: {
      ask: way('“What was it about?”', 'Ask each of them what it is about.', w => [`“The ${w.many},” says ${w.other}. “What ${w.other} said about my mother,” says ${w.second}.`, `“I said that she would have shared them,” says ${w.other}. It is very quiet. “That is not what I heard,” says ${w.second}.`], w => `“It is about somebody’s mother,” they say. “They had both thought that it was the ${w.many}.”`), // prettier-ignore
      ten: way('Count to ten', 'Count.', w => [`Nine, you say, and ten, and then it begins. It is not as one thinks. They both shut their eyes.`, `It lasts about as long as it takes to fall over a stool. ${w.other} is sitting in the grass, and ${w.second} is sitting in the grass, and one of them is bleeding, and the other is saying sorry, over and over, and looking for something to tie it up with.`]), // prettier-ignore
      slow: way('Count very slowly', 'Count, but do not get to ten.', w => [`“Nine,” you say. They lift the swords. “What comes after nine, in ${w.to}?” you say. “With us it is sometimes different.”`, `They tell you what comes after nine. Then ${w.second} says that it is going to rain. Then ${w.other} says that the swords have to be back by noon.`]), // prettier-ignore
      swords: way('“Give me the swords while you talk.”', 'Hold the swords for them, and let them talk.', w => [`It is surprising how gladly they give them to you. They stand there with nothing in their hands, and do not know where to put them, and so ${w.other} puts one on ${w.second}’s shoulder.`, 'You lean the swords against a tree, and go on. Nobody has noticed.']), // prettier-ignore
      pass: way('“I can only count to six.”', 'Say that you can only count to six.', () => '“Six would do,” you hear behind you. “Six is not ten,” says the other. They will be there for a while.'), // prettier-ignore
    },
    ended: { ten: none, slow: none, swords: none },
  },

  diggers: {
    calls: () => 'There are holes beside the road ahead. There are a great many of them, and earth is coming out of the last one.', // prettier-ignore
    met: w => w.asked ? [`${w.other} has gone down again. Only the hat is there.`] : ['A head comes up. “Nothing here,” it says. “I am only digging.” It looks at the holes. “For worms.”', `“${w.name2} found something,” it says then, because you have not gone away. “In the ground. With a lid. I said to myself: there is a lot of ground.”`], // prettier-ignore
    asks: w => [`${w.other} from ${w.home} is digging up the whole road, because ${w.name2} found something once.`, 'I fell into one. They asked me whether there had been anything in it.'], // prettier-ignore
    ways: {
      ask: way('“Where have you looked?”', 'Ask whether there was anything yet.', w => [`“There,” says ${w.other}, “and there. And there, but that was there already.” There have been a spoon, and a bone, and another hole.`, '“One gets to like it,” they say. “Nobody wants anything from one, down there.”'], () => '“A spoon,” they say. “And a bone. And somebody else’s hole.”'), // prettier-ignore
      empty: way(w => `“${w.name2} has it. So it is not here.”`, 'Tell them that it has been found already.', w => [`${w.other} thinks about that. It goes all the way down and comes up again. “It was found,” they say, “and so it is gone.”`, `“I have dug forty holes,” says ${w.other}. They climb out, and look at them all, and one can see that they are a little proud.`]), // prettier-ignore
      sell: way(w => `Draw them a map, for ${w.sum} in coin`, 'One could sell them a map.', w => w.n ? `You draw a road, and a tree, and a cross. ${w.other} pays you ${w.n} in coin, and holds it up against the land until it fits. “That is a whole day from here,” they say, full of joy.` : `You draw a cross. ${w.other} has nothing to pay for it with, and looks at it until they know it by heart.`), // prettier-ignore
      sow: way('Put one of your bread’s worth of seed into the holes', 'The holes are there now. Put something into them.', w => [`You go from hole to hole with what was in the bottom of your bag. ${w.other} comes after you, and shuts them, one by one, with a foot.`, '“And what do I find there?” they say. In the autumn, you say. “With a lid?” With leaves.']), // prettier-ignore
      pass: way(
        '“Good luck with the worms.”',
        'Walk round the holes.',
        () => '“They are very deep this year,” says the hat.',
      ),
    },
    ended: { empty: none, sell: none, sow: w => `Somebody from ${w.home} goes to look at forty holes every morning now, and does not dig.` }, // prettier-ignore
  },

  veteran: {
    calls: () => 'There is a bench by the road ahead with a cloth on it, and on the cloth there is one thing. Somebody is standing behind it.', // prettier-ignore
    met: w => w.asked ? ['The medal is lying there. They have turned it over, so that one does not see the face.'] : [`“It is silver,” says ${w.other}. “On the outside.” It is a medal. It is for ${w.place2}.`, 'They push it a little nearer to you, with what they have to push with. There is a sleeve that is pinned up.'], // prettier-ignore
    asks: w => [`${w.other} is standing out there, who was at ${w.place2}, and is selling the medal. ${w.sum} in coin.`, 'I went by on the other side. And then I went by again, so that it should not look as if I had.'], // prettier-ignore
    ways: {
      ask: way('“How was it?”', 'Ask how it was there.', w => [`“They say that the sun came out,” says ${w.other}. “When they tell it in ${w.home}. There was no sun.”`, '“If you want to hear it, you have to sit down,” they say. “I cannot tell it upwards.”'], () => '“They said that there had been no sun,” they say. “At home they always tell it with the sun.”'), // prettier-ignore
      listen: way('Sit down', 'Sit down with them, and let them tell it.', w => [`You sit down. It takes until the shadow of the tree has gone across both of you. There was mud, and there was somebody called Wick, who had a cold.`, `“And then they gave me that,” says ${w.other}. “Wick would have laughed.” They do not sell it, that day.`]), // prettier-ignore
      buy: way(w => `Buy it, for ${w.sum} in coin`, 'Buy it. It is silver on the outside.', w => `It is light. “Somebody will ask you what you got it for,” says ${w.other}. “You can say ${w.place2}. Nobody asks any further.” They fold up the cloth, with one hand and their teeth.`), // prettier-ignore
      keep: way(w => `Pay ${w.sum} in coin, and leave it there`, 'Pay, and do not take it.', w => [`You put the coin on the cloth, and the medal back into their hand, and shut the hand.`, `“Then I have to go on standing here,” says ${w.other}. But they fold up the cloth, and go home, and hold it shut the whole way.`]), // prettier-ignore
      pass: way(
        'Go by',
        'Go by on the other side, like everybody.',
        () => '“It is a good road for that,” they say. “It has two sides.”',
      ),
    },
    ended: { listen: none, buy: none, keep: none },
  },

  players: {
    calls: () => 'Somebody is dying ahead, very loudly. Then they get up, and do it again.',
    met: w => w.asked ? [`${w.second} has put a basket on their head, and is an army.`] : [`“You come at the right moment,” says ${w.other}. “We are playing what happened to ${w.name2}. I am ${w.name2}, and ${w.second} is everybody else, and we have nobody for the dead.”`, `“I cannot kill myself from behind,” says ${w.second}.`], // prettier-ignore
    asks: w => [`${w.other} and ${w.second} are going to play what happened to ${w.name2}, and want me for the dead.`, 'It is the biggest part, they say. There are nine of them.'], // prettier-ignore
    ways: {
      ask: way('“Were you there?”', 'Ask whether they were there.', w => [`“My cousin sold somebody a horse who was there,” says ${w.other}.`, `“It is how it ought to have been,” says ${w.second}. “How it was, they know already.”`], () => '“They have it from a cousin,” they say. “Who has it from a horse.”'), // prettier-ignore
      die: way('Be the dead', 'Be the dead. All nine.', w => [`You die on the left, and run round behind the basket, and die on the right. The fifth one you do quite quietly, and ${w.other} forgets what comes next.`, '“That one,” they say afterwards. “Do that one in the village.” You do it in the village, and it is very still there.']), // prettier-ignore
      truth: way('Tell them how long such a thing takes', 'Tell them how it really is.', w => [`You tell them how long it takes, and what one hears, and that nobody says anything at the end that one could remember.`, `${w.second} takes off the basket. “We could leave that out,” says ${w.other}. “No,” says ${w.second}.`]), // prettier-ignore
      pay: way(w => `Give them ${w.sum} in coin`, 'Give them something for it.', w => `For that they play you the end again, and this time ${w.name2} gets up, and everybody dances. “That is the second end,” says ${w.other}. “It costs extra.”`), // prettier-ignore
      pass: way('Clap, and go on', 'Say that you have a cough.', () => 'You clap. It is not finished, they say. You go, and hear it not being finished for quite a while.'), // prettier-ignore
    },
    ended: { die: none, truth: none, pay: none },
  },

  bitten: {
    calls: () => 'Somebody is coming along the road, looking at the back of their own hand.',
    met: w => w.asked ? [`${w.other} has shown you the teeth. They are teeth.`] : ['“Look at this,” says whoever it is, and holds out an arm. “Is that hair? Was that there?” It is an arm. There is hair on it, as there is on arms. There is a scratch.', `“After what came for ${w.name2},” they say. “One does not feel it at the beginning. That is how one knows.”`], // prettier-ignore
    asks: w => [`${w.other} from ${w.home} thinks that they are turning into something. It is because of ${w.name2}. They have a scratch.`, 'They asked me to look at their ears. They are large ears. They were always large.'], // prettier-ignore
    ways: {
      ask: way('“What else do you notice?”', 'Ask what else there is.', w => [`“I ate a whole ham,” says ${w.other}. “And the dog looks at me.” And when the moon is up, they lie awake, and listen to whether they want to howl.`, '“Do you?” “One could,” they say, rather low. “I had never thought about it before. One could.”'], () => '“They have eaten a whole ham,” they say. “And they listen at night to whether they want to howl.”'), // prettier-ignore
      look: way('Look at the scratch', 'Look at it properly.', w => [`You look at it for a long time, because one has to. Then you pull out a thorn, and show it to them.`, `“A bramble,” says ${w.other}. They look at the thorn, and at the arm, and one could almost think that they were a little sorry.`]), // prettier-ignore
      howl: way('Take a step back', 'Take a step back. Say nothing.', w => [`You take a step back. You do not say anything. ${w.other} sees it, and nods, very slowly.`, '“I knew it,” they say. “Run.” They turn up their collar, and go off through the field, and after a while they try it on all fours.']), // prettier-ignore
      tie: way('“I could tie you up until the morning.”', 'Offer to tie them up, for one night.', w => [`They hold out both hands at once. You use their own belt, and a fence, and sit down at the other end of it.`, `Nothing happens. It is cold, and there is an owl. At dawn ${w.other} says: “It may be that it was the ham.”`]), // prettier-ignore
      pass: way('“It is nothing.”', 'Say that it is nothing.', () => `“That is what they said about the other one,” they say, and go on, and hold the arm well away from them.`), // prettier-ignore
    },
    ended: { look: none, howl: w => `Round ${w.home} they hear something at night that stops, and coughs, and begins again.`, tie: none }, // prettier-ignore
  },

  late: {
    calls: () => 'Somebody is running towards you with a bag, and holds their side.',
    met: w => w.asked ? [`${w.other} is still holding the bag in front of them, with both arms.`] : [`“How far is it still to ${w.to}?” They cannot get any more out. There are leaves in the bag, and little knives, and a cloth that has been boiled. “${w.dead}. They sent for me. They said that it was urgent.”`, 'You know something about that. Everybody on this road does, except one.'], // prettier-ignore
    asks: w => [`${w.other} came running through here with the bag, to ${w.dead}, in ${w.to}. I was the last house.`, `I gave them water. I did not say anything. They will be coming back this way.`], // prettier-ignore
    ways: {
      ask: way('“When did they send for you?”', 'Ask when they were sent for.', w => [`“Three days ago,” says ${w.other}. “I was with somebody else. One is always with somebody else.” They look at you, and then they look at you again.`, '“You need not say it,” they say. “Say it anyway.”'], () => '“Three days ago,” they say. “They were with somebody else. I think that they know.”'), // prettier-ignore
      tell: way('“You need not run any more.”', 'Tell them, before they get there.', w => [`${w.other} stands still. It takes their legs a moment to hear of it.`, '“What was it, at the end?” they ask, and you say what you know, and they nod, and look into the bag for what would have helped. It was there.']), // prettier-ignore
      send: way(w => `“In ${w.at2} there is somebody who is still alive.”`, w => `There are others. Send them on to ${w.at2}.`, w => [`They breathe in, and out. “In ${w.at2},” says ${w.other}. “Is it far?” Not if one goes now, you say.`, 'They run again. It is not the same running. The bag does not knock against them so much.']), // prettier-ignore
      run: way('Show them the way', 'Let them run. They will see.', w => `“Down there, and left at the well,” you say. “Thank you,” says ${w.other}, and runs. You stand there for a while, at the place where you did not say it.`), // prettier-ignore
      pass: way(
        '“It is not far.”',
        'You were the last house. Leave it at that.',
        () => 'They thank you. People always thank one.',
      ),
    },
    ended: {
      tell: none,
      send: w => w.ill && `They say in ${w.at2} that somebody came with a bag, and stayed.`,
      run: none,
    },
  },

  bearhead: {
    calls: () =>
      'There is a bear in the bushes ahead. It is holding a branch aside, so that one sees it better.',
    met: w => w.asked ? [`${w.other} has pushed the bear up a little, in order to breathe.`] : ['“Rah,” says the bear. It has boots on.', `It waits. “Rah,” it says again, with less in it. Under the bear there is ${w.other}, of ${w.band}. “You are the fifth one,” they say. “One of them gave me an apple.”`], // prettier-ignore
    asks: w => [`${w.other}, of ${w.band}, jumped out at me with a bear on. I said good day. I had my hands full.`, 'They looked so sad. I think that one is meant to scream.'], // prettier-ignore
    ways: {
      ask: way('“Is it a real one?”', 'Ask whether it is real.', w => [`“Of course it is real,” says ${w.other}. “There were nine of us, and it was asleep. We do not tell the part with the asleep.”`, '“They are afraid of it at home,” they say. “But they know that it is me.”'], () => '“It is real,” they say. “It was asleep.”'), // prettier-ignore
      scream: way('Scream', 'Go back, and scream.', w => [`You scream. It is a good one. Birds go up, a field away, and somebody shuts a door.`, `${w.other} takes off the head, and has tears in their eyes. “Thank you,” they say. “You did not have to do the arms as well.”`]), // prettier-ignore
      bigger: way('“I have seen bigger ones.”', 'Say that you have seen a bigger one.', w => `“Where?” says ${w.other}. Up there, you say. They look up there for a long time. Then they put the head straight, and go, and you think that perhaps you should not have said that.`), // prettier-ignore
      comb: way('Put its ears right', 'Tell them that the ears are crooked.', w => [`One ear was inside out. You put it right, and pick a burr out of the forehead. ${w.other} holds quite still.`, '“Nobody does that at home,” says the bear.']), // prettier-ignore
      pass: way('“Good day.”', 'You had your hands full.', () => '“Good day,” says the bear. A little way on you hear it again, behind you, at somebody else. “Good day,” says somebody else.'), // prettier-ignore
    },
    ended: { scream: none, bigger: none, comb: none },
  },
});
