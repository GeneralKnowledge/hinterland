// What those one meets on the road (base/encounters.js, wayside.js, specials.js) say by themselves: `hail` while they come up or stand there, `bye` when they go.
// One line for each of them, in the order in which they stand: the one who speaks first, the second, the third. Nobody else in the land says any of these.
// `hail` gives nothing away of what `met` is going to tell, and `bye` has to be right whatever was answered, and also where nobody was spoken to.
// And: `leads`, while they go ahead of one; `lies`, whoever has to be helped up; `due`, when the days are over and they have come back.
// w: the meeting with the names of everything in it (called, in encounters.js). Who is dead says nothing.
export const CRIES = {
  plea: {
    hail: ['Not that way! Here! Please!'],
    leads: 'This way. Mind the roots.',
    lies: 'I would get up. It is the leg that will not.',
    bye: ['I have to go back there.'],
  },
  warned: {
    hail: [
      'No need to run. We have walked all this way slowly.',
      'I am only here so that it is three.',
      'They do the talking.',
    ],
    due: 'We said that we would count the days. We have counted them.',
    bye: ['You know where the road is. So do we.', 'That went quite well, I thought.', 'Can we eat now?'],
  },
  oldfolk: {
    hail: [
      'Slowly, slowly. They can see us.',
      'Hold it lower. Lower. That is a rolling pin.',
      'Is it this one?',
    ],
    bye: ['We ought to have begun when we were younger.', 'My knees are not made for this.', 'I said that we should practise it first.'], // prettier-ignore
  },
  spill: {
    hail: ['You there! You have eyes! Come and use them!', 'Yes, come here! Then we shall see!'],
    bye: ['I am going home, and I am shutting the door.', 'I shall tell this differently at home.'],
  },
  spared: {
    hail: ['Good morning! Is it morning? Good morning!'],
    bye: ['I am going to look at everything twice today.'],
  },
  plan: {
    hail: ['Nobody is standing here.', 'Ssh. Yes. Hello.'],
    bye: ['We were never in this bush.', 'Which way did we come?'],
  },
  letter: { hail: [], bye: [] },
  seeker: {
    hail: ['You there. I ask everybody, so I am asking you.'],
    bye: ['There is always another door.'],
  },
  after: {
    hail: ['Stop! You walk as if you were being paid for it!'],
    bye: ['I ran the whole way. I shall not run back.'],
  },

  quack: {
    hail: ['Keep walking! No, stand still! Is there anybody behind me?'],
    bye: ['If you have a cough tomorrow, it was not me.'],
  },
  deserters: {
    hail: ['Good day! We are on our way to some cows!', 'Good day! What they said!'],
    bye: ['Left. I mean: after you.', 'You were in step again.'],
  },
  gravedigger: {
    hail: ['Seven. Eight. Do not make me lose count.'],
    bye: ['The beans will have gone over by now.'],
  },
  wedding: {
    hail: ['Is that them? No. That is somebody else.', 'We have a cake! Nobody may touch the cake!', 'I am not crying. It is the wreath.'], // prettier-ignore
    bye: ['Nobody tells them about the ditch.', 'Once more from the verse!', 'Who has the cake?'],
  },
  runaway: {
    hail: ['You have to let me past. I am on my way.'],
    bye: ['I am not tired. I only walk like this.'],
  },
  collectors: {
    hail: ['We were here first. Write that down.', 'We were here before they were first.'],
    bye: ['I shall put you down as “others”.', 'I have run out of page.'],
  },
  bounty: {
    hail: ['Stay like that. Do not smile. They do not smile on the paper.', 'It is the ears. I told you to look at the ears.'], // prettier-ignore
    bye: ['We ought to have had a better pencil.', 'The next one will be it.'],
  },
  yields: {
    hail: ['I am not doing anything! Look! Both of them!'],
    bye: ['My arms will be like this for a week.'],
  },
  sickline: {
    hail: ['Not any nearer! You can hear me quite well from there!'],
    bye: ['Stay well. That is how one says it now.'],
  },
  door: {
    hail: ['Come round to the front, would you?', 'We are in. In a manner of speaking.'],
    bye: ['Did you shut it?', 'I shut it. One always thinks that one has not.'],
  },
  bearer: {
    hail: ['Could you come over for a moment? Could you bring your arms?', 'We are only resting.', 'It is not far. We have been saying that.'], // prettier-ignore
    bye: ['On three.', 'We have always gone on three. Why does nobody go on three?', 'I shall take the feet this time.'], // prettier-ignore
  },
  avenger: {
    hail: ['Do not mind me. It is from above, is it not? Or from below?'],
    bye: ['I have left the bread out. It will be quite dry.'],
  },
  weather: {
    hail: ['Ha. You do not feel it, do you? You will.'],
    bye: ['It is pulling again. Look up now and then.'],
  },
  heralds: {
    hail: ['Stand still and be a crowd!', 'Shall I do the drum now, or when they have stopped?'],
    bye: ['How many was that? Write: a great many.', 'The drum is heavier when nobody is glad.'],
  },
  debts: {
    hail: ['Have you two in coin on you? I only ask.', 'They ought to begin.', 'I shall not be the first to move.'], // prettier-ignore
    bye: ['And who has the hen?', 'I thought that you had the hen.', 'Next time it will be in writing.'],
  },
  foragers: {
    hail: ['You! Which way up is this land?', 'Do not look at the cheese.', 'They ought not to have put the hen on top.'], // prettier-ignore
    bye: ['We have been past that tree. I know that tree.', 'I am not carrying the peas again.', 'It laid one. Does that go on the paper?'], // prettier-ignore
  },
  scarecrow: {
    hail: ['Caw.'],
    bye: ['There is straw in places where I never put any.'],
  },
  singers: {
    hail: ['You are about the right size.', 'Hm. Hm. Lower. Hm.', 'I still come in too early.'],
    bye: ['That was better than the last time.', 'The high part was too high.', 'Was I too early?'],
  },
  socks: {
    hail: ['Forty-one, forty-two. Good day. Forty-one.'],
    bye: ['It gets cold earlier than one thinks. Keep your feet dry.'],
  },
  duel: {
    hail: ['We need somebody who has nothing against either of us!', 'And who can count!'],
    bye: ['My mother must not hear of this.', 'How does one carry such a thing when one is not using it?'],
  },
  diggers: {
    hail: ['Who is up there? There is nothing down here!'],
    bye: ['I can hear it better from below. I mean: nothing. I can hear nothing.'],
  },
  veteran: {
    hail: ['You may look at it. Looking costs nothing.'],
    bye: ['It is going to rain in the arm that is not there.'],
  },
  players: {
    hail: ['Aaah! I am slain! Good day! Aaah!', 'I am nine people. Do not get in between us.'],
    bye: ['Next time I shall fall to the left.', 'I had more to say, when I was the army.'],
  },
  bitten: {
    hail: ['Come into the light a moment. No, not so close.'],
    bye: ['If you hear something tonight, it is probably a dog.'],
  },
  late: {
    hail: ['Out of the way! No, wait! Which way is it?'],
    bye: ['I ought to have taken the lighter bag.'],
  },
  bearhead: {
    hail: ['Grr. No. Rah.'],
    bye: ['It is very hot in here, if anybody wants to know.'],
  },

  rags: {
    hail: ['You may come nearer. Not all at once.'],
    bye: ['We are finished here. I am finished here.'],
  },
  sentry: {
    hail: ['Halt! Who goes there? You have to stop first, and then I ask it again.'],
    bye: ['I keep thinking that I have left something standing.'],
  },
  riddler: {
    hail: ['That is a rope. I say it because people ask.'],
    bye: ['I shall have to think of some new ones.'],
  },
  double: {
    hail: ['Yes, it is me. One gets used to it.'],
    bye: ['There is always somebody who wants to hear it again.'],
  },
  faithful: { hail: [], bye: [] },
  rope: {
    hail: ['Go on. There is nothing to see in this tree.', 'Do you know how one ties it, so that it holds?', 'You have a good face. Say something.'], // prettier-ignore
    bye: ['We do not talk about this at home.', 'It was our good rope, too.', 'I am going to walk until I do not know anybody.'], // prettier-ignore
  },
};

// What the one at place i says now. when: 'hail', 'bye', 'leads', 'due'.
export const cry = (kind, when, i = 0) => {
  const l = [].concat(CRIES[kind]?.[when] ?? []);
  return l[Math.min(i, l.length - 1)] ?? null;
};
