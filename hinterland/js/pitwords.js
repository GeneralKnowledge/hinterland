// What it is like to have learnt something behind the fighting pit, said in a sentence, and what somebody says who shows it or wants to practise. Rules: base/practice.js.
// Of the seven things a body can know: what one notices when it has come a step further, 1 to 4, and how it is with it the rest of the time.
export const GROWN = {
  reach: ['You have hit something without falling after it.', 'You know now, without looking, how long your arm is.', 'They step back, and it is not far enough. You had known where they would be.', 'You hit, and nobody has seen you come near.'], // prettier-ignore
  hooks: ['It comes out of the hip for once, and not out of the arm.', 'You feel it in your foot when it lands. That is how it ought to be.', 'It goes round the arms by itself now.', 'They have begun to hold their ribs before you have done anything.'], // prettier-ignore
  kicks: ['You have kicked somebody and not sat down.', 'Your foot is back on the ground before they have got hold of it.', 'They look at your hands, and it is the leg. Every time.', 'People on the other side of the yard say “ow”.'], // prettier-ignore
  sets: ['The second one came without your having thought of it.', 'One, and two, and it was you who did that.', 'They go on after you have stopped thinking. You have to tell them to stop.', 'Nobody can say any more which of them it was.'], // prettier-ignore
  feet: ['You have gone backwards and not looked where.', 'You are beside them. You had only wanted to get away.', 'You are where they are not, and it costs nothing.', 'It looks as if you were bored. You are only standing right.'], // prettier-ignore
  breath: ['You have breathed out when you hit. It is as simple as that, apparently.', 'It comes back sooner than it did.', 'You could say a whole sentence now, after that. You do not know which.', 'You hear the other one breathe, and not yourself.'], // prettier-ignore
  tired: ['Your arms were gone, and then there was one more in them.', 'Being tired is a place, and you have begun to know your way about in it.', 'You are as slow as they are, and you mind it less.', 'In the fifth round you begin to like it.'], // prettier-ignore
};
// How somebody would say what they can do, by how well they can: [it is begun, it is there, it is theirs, others talk of it]
export const KNOWN = {
  reach: ['You sometimes know how far off somebody is.', 'You know how long your arm is.', 'You hit from where you are not hit.', 'They say that one of your arms is longer.'], // prettier-ignore
  hooks: ['You have an idea of a hook.', 'Your hooks come from the hip.', 'Your hooks go round whatever is in the way.', 'They talk about your left hand when you are not there.'], // prettier-ignore
  kicks: ['You can kick, and stay on your feet.', 'You kick as if you had meant it.', 'Nobody knows which leg it will be.', 'Somebody has asked whether you were ever a horse.'], // prettier-ignore
  sets: ['After one there is sometimes a second.', 'You hit twice, as others hit once.', 'They come in threes.', 'Nobody has ever counted them to the end.'], // prettier-ignore
  feet: ['Your feet do not get in each other’s way.', 'You are seldom where you were.', 'Nobody gets you into a corner.', 'People come to watch your feet.'], // prettier-ignore
  breath: ['You have begun to breathe while you do it.', 'You have breath for one round more than you had.', 'Your breath comes back while they still look for theirs.', 'They wonder whether you breathe at all.'], // prettier-ignore
  tired: ['You have been tired before.', 'You still hit when you are tired.', 'The longer it goes on, the better for you.', 'They try to finish it early with you.'], // prettier-ignore
};
export const LACKS = { reach: 'You stand too near, all the time.', hooks: 'You only ever hit straight.', kicks: 'You have legs. I have seen them.', sets: 'You hit once, and then you look whether it has hurt.', feet: 'You stand there like a door.', breath: 'You hold your breath. I can hear it.', tired: 'You are somebody else when you are tired.' }; // prettier-ignore
export const SHOWS = { reach: 'how to stay just out of reach', hooks: 'how they do that with the left', kicks: 'what they do with their legs', sets: 'how they get three in', feet: 'how they are never there', tired: 'how they can still hit in the fifth round' }; // prettier-ignore
// What gives, when somebody does not stop.
export const GIVES = { handR: 'Something in your right hand has given. You had been told.', handL: 'The rope has gone through your left hand, or the other way round.', ribL: 'There was a small noise in your side, and now it is there whenever you breathe.', ribR: 'You had nothing left to hold that one with, and it went into your ribs.', legL: 'Your left leg has had enough. It tells you so on every second step.' }; // prettier-ignore
// What is said of whoever plays, and of somebody else there (base/pitname.js, says).
export const NAMED = {
  you: {
    cheat: 'Beside your name somebody has drawn a fist with something in it.',
    sold: 'Beside your name somebody has drawn a coin, lying down.',
    loved: 'Your name has been gone over with the chalk so often that it stands out from the board.',
    heart: 'Somebody has written “stays on their feet” after your name. In here that is a title.',
    soft: 'Somebody has written “goes home early” after your name.',
  },
  them: {
    cheat: 'People look at their hands first, and then at their face.',
    sold: 'They are said to have lain down for coin. Nobody says it to them.',
    loved: 'They shout for this one before the gate is open.',
    heart: 'They are said to get up again. It is the best that is said of anybody in here.',
    soft: 'They are said to have had enough early.',
  },
};
// What one hears, going down through the gate.
export const GREETS = {
  cheat:
    '“SHOW YOUR HANDS!” It comes from three sides, and then from everywhere. You hold them up. It does not help.',
  sold: '“How much is it tonight?” somebody shouts, and there is laughing all the way up to the roof.',
  loved:
    'They have begun before you are through the gate. It is your name, or what they have made of it, and the boards shake.',
  heart: '“That is the one who does not stay down,” says somebody by the gate to somebody smaller.',
  soft: '“Good night!” somebody shouts as you climb in, and somebody yawns for everybody to hear.',
};
// And in the street, from somebody who was there.
export const STREET = {
  cheat: [
    'I know those hands. I had four coin on the other one.',
    'You are the one with the brass. My boy spits when he hears of you. I did not teach him that.',
  ],
  sold: [
    'You fall very well. I have said so to everybody.',
    'What does one get for that, lying down? I ask for myself.',
  ],
  loved: [
    'It is you! Is it? I shouted for you until I had no voice left. I sell fish. I need it.',
    'You had me standing on a bench. I am sixty-one.',
  ],
  heart: [
    'You got up. I saw it. I would have stayed down there.',
    'I lost by you, and I do not mind it. Well. I do.',
  ],
  soft: ['I have seen you box. It did not take long.'],
};
