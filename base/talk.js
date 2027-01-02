// What someone says to a stranger who stops beside them: only what they could know, the way their side tells it.
import { hash } from './random.js';
import { YEAR, SEASONS } from './world.js';
// A setting may add its own: folks[id].first (how they greet one), words: { roads, ruins, stones }.
let w0 = null;
const place = id => w0.set.places[id]?.name ?? 'somewhere',
  folk = f => w0.def(f)?.name ?? 'nobody',
  cap = s => s[0].toUpperCase() + s.slice(1),
  road = id => w0.set.words?.roads?.[id] ?? 'the crossing',
  ruin = id => w0.set.words?.ruins?.[id] ?? 'the old stones';
export function ago(d, day) {
  const n = day - d,
    y = Math.round(n / YEAR);
  return n < 2
    ? 'yesterday'
    : n < 8
      ? 'a few days back'
      : n < 20
        ? 'a week or two back'
        : n < YEAR * 0.3
          ? 'not long ago'
          : n < YEAR * 0.8
            ? `last ${SEASONS[Math.floor((d % YEAR) / (YEAR / 4))]}`
            : y <= 1
              ? 'a year ago'
              : y < 9
                ? `${['', '', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'][y]} years ago`
                : 'long ago';
}
// One event as this person would put it. Null if they would not bring it up.
function tell(w, p, e) {
  const n = i => w.who(i)?.name ?? 'someone',
    us = p.folk,
    W = w.def(us)?.wants ?? {},
    t = ago(e.day, w.day),
    here = e.place === p.home,
    at = here ? 'here' : `at ${place(e.place)}`,
    why = e.why.map(i => w.event(i)).find(Boolean);
  switch (e.kind) {
    case 'bridge fell':
      return `The bridge went ${t}, when the river was up. ${W.free > 0.5 ? 'Half of what we sold went over it.' : 'You can still get across at the ford, when the water is low.'}`;
    case 'bridge mended':
      return `${us === e.folk ? 'We' : cap(folk(e.folk))} put new timber on the bridge ${t}. ${us === e.folk ? 'Four of us, and nobody else lifted a hand.' : 'I will give them that.'}`;
    case 'crossing taken':
      return us === e.folk
        ? `We keep ${road(e.road)} now. Somebody has to, or nobody would.`
        : `${cap(folk(e.folk))} sat down at ${road(e.road)} ${t} and called it theirs.`;
    case 'crossing left':
      return `There is nobody at ${road(e.road)} any more. ${us === e.folk ? 'We could not spare the people.' : 'They just stopped coming.'}`;
    case 'hunger':
      return here
        ? `There was nothing in the store ${t}. We boiled things I will not tell you about.`
        : `They went hungry ${at} ${t}, I heard.`;
    case 'drought':
      return w.set.words?.dry
        ? `The wells went low ${t}. We drew mud, and let it stand, and drank the top.`
        : `No rain to speak of ${t}. The barley stood as high as my hand and stopped.`;
    case 'hard winter':
      return w.set.words?.dry
        ? `It was so cold ${t} that the water skins split. You do not expect it here. That is how it gets you.`
        : `That was a hard winter, ${t}. The river froze at the edges.`;
    case 'blight':
      return here ? `The crop went black ${t}. The whole field, in a week.` : `Their crop failed ${at} ${t}.`;
    case 'flood':
      return !w.set.words?.dry && e.day > w.day - 20 ? 'The river is high. Keep off the ford.' : null;
    case 'sickness':
      return here
        ? `There was a fever here ${t}. ${e.brought ? 'It came in with the cart.' : 'It took who it liked.'}`
        : `I would stay away from ${place(e.place)}. There was fever.`;
    case 'died':
      if (e.by === 'you')
        return e.who.includes(p.partner) || p.parents.includes(e.who[0])
          ? `You killed ${n(e.who[0])}. I know your face.`
          : e.led
            ? e.led === us
              ? `Somebody walked in off the road and killed ${n(e.who[0])}. They looked like you.`
              : `${n(e.who[0])} is dead. A stranger did it, on foot. ${cap(folk(e.led))} have not been the same.`
            : here
              ? `A stranger killed ${n(e.who[0])} ${t}.`
              : null;
      return e.who.includes(p.partner) || e.who.some(i => p.parents.includes(i))
        ? `${n(e.who[0])} is over there, with the others. ${e.of === 'violence' ? 'I know who did it.' : cap(t) + '.'}`
        : e.led
          ? `${n(e.who[0])} is dead. ${cap(t)}.${e.led === us ? ' It has not been the same.' : ''}`
          : e.of === 'violence' && here
            ? `They killed ${n(e.who[0])} ${t}.`
            : null;
    case 'leads':
      return e.folk === us
        ? `${n(e.who[0])} speaks for us now. ${{ esteem: 'People asked, so.', strength: 'Nobody cared to argue.', age: 'The oldest does. It is simplest.' }[w.def(us).chooses]}`
        : `${n(e.who[0])} speaks for ${folk(e.folk)} these days.`;
    case 'fell apart':
      return e.folk === us
        ? `There is no ${folk(us).replace('the ', '')} any more. There is just whoever is left.`
        : `${cap(folk(e.folk))} came to nothing ${t}. ${why?.by === 'you' ? 'One after another they were killed, and then nobody would step up.' : 'Nobody was left to speak for them.'}`;
    case 'broke away':
      return e.folk === us
        ? `We answer to ${n(e.who[0])} now. We were ${folk(e.against)}, until ${t}.`
        : e.against === us
          ? `${n(e.who[0])} took ${place(e.place)} and half of us with it. ${cap(t)}.`
          : `${n(e.who[0])} has set up at ${place(e.place)}, against ${folk(e.against)}.`;
    case 'took over':
      return e.folk === us
        ? `${n(e.who[0])} runs this place. There was nobody else, and ${n(e.who[0])} had a sword.`
        : `Somebody called ${n(e.who[0])} runs ${place(e.place)} now. I had never heard of them either.`;
    case 'feud':
      return e.folk === us
        ? `${n(e.who[0])} and ${n(e.who[1])} both wanted it. It was settled outside, ${t}, with everyone watching.`
        : `They are at each other's throats ${at}.`;
    case 'took the creed':
      return e.who.includes(p.id)
        ? 'I was asleep my whole life. You are asleep now. You can hear it, if you stop.'
        : here
          ? `${n(e.who[0])} prays with ${folk(e.folk)} now. Gave away a good knife.`
          : null;
    case 'made':
      return e.who.includes(p.id) ? 'I WAS PUT TOGETHER HERE. SOME OF ME IS OLDER.' : null;
    case 'founded':
      return here
        ? `There was nothing here when we came. ${cap(t)}, that was.`
        : `There are people living at ${place(e.place)} now. From ${place(e.from)}, mostly.`;
    case 'settled again':
      return here
        ? 'There were houses standing here when we came. We do not talk about whose.'
        : `Someone has moved into ${place(e.place)} again.`;
    case 'abandoned':
      return `Nobody lives at ${place(e.place)} now. ${why?.kind === 'hunger' ? 'They had nothing left to eat.' : why?.kind === 'sickness' ? 'It was the fever.' : why?.kind === 'left' ? 'First one family went, and then the rest.' : 'The carts stopped coming, and then they stopped staying.'}`;
    case 'taken':
      return e.against === us
        ? here
          ? `This was ours. Look at what hangs on the pole.`
          : `${place(e.place)} was ours until ${t}.`
        : e.folk === us
          ? `We hold ${place(e.place)} now. It was coming to them.`
          : `${cap(folk(e.folk))} took ${place(e.place)} ${t}. Walked in with spears.`;
    case 'rising':
      return e.folk === us
        ? `They thought they could sit in our houses. We put them out ${t}.`
        : `They turned on us ${at} ${t}. We had fed them.`;
    case 'raid':
      return e.against === us
        ? `They came for the grain ${t}. ${cap(folk(e.folk))}. ${e.won === e.folk ? 'They got it.' : 'We sent them home with nothing.'}`
        : e.folk === us
          ? `We took back some of what we were owed ${t}.`
          : `${cap(folk(e.folk))} robbed ${place(e.place)} ${t}.`;
    case 'assault':
      return e.against === us ? `They came to take the place ${t}, and could not.` : null;
    case 'burnt':
      return here
        ? 'You can see where the houses were. We have not had the heart to clear it.'
        : `They burnt houses ${at} ${t}.`;
    case 'robbed':
      return e.against === us
        ? `Our cart was robbed on the road ${t}. I would not walk it alone.`
        : e.folk === us
          ? null
          : `A cart was robbed on the road ${t}.`;
    case 'skirmish':
    case 'fight at the crossing':
      return `There was a fight ${w.set.words?.roads?.[e.road] ? 'at ' + road(e.road) : e.road ? 'on the road' : 'out in the open'} ${t}. ${e.road || e.w > 1 ? 'Someone has piled stones where it was.' : e.folk === us || e.against === us ? (e.won === us ? 'They ran.' : 'We did not win it.') : 'We heard it from here.'}`;
    // a road that has killed somebody, and what was tried (perils.js)
    case 'warned':
      if (e.who?.[0] === p.id) return `I tell whoever comes through what happened ${t}. What they do with it is their affair.`;
      if (e.who?.[1] === p.id) return `${n(e.who[0])} at ${place(e.from)} took me by the sleeve and told me what is out there. I had not asked.`;
      return here ? `They told us at ${place(e.from)} what happened to ${e.n > 1 ? 'their people' : 'one of theirs'} out there. We tell our carts.` : e.from === p.home ? `We told them at ${place(e.place)}. You would want to be told.` : null; // prettier-ignore
    case 'cart waits':
      return e.who[0] === p.id
        ? `I am not taking that cart out by myself.${e.held ? ` ${n(e.who[1])} will not hear of it either.` : ''}`
        : e.who[1] === p.id
          ? `I told ${n(e.who[0])}: with somebody, or not at all.`
          : here
            ? `The cart for ${place(e.to)} stood here for days. Nobody would take it alone.`
            : null;
    case 'will not take that road':
      return e.who[0] === p.id
        ? e.lost
          ? `I do not go that way any more. ${e.who[1] ? `${n(e.who[1])} can take the cart.` : 'The cart can stand there until it rots.'}`
          : `Not that road. I said so to everybody, and I will say it to you.${e.who[1] ? ` ${n(e.who[1])} thinks it is nothing.` : ''}`
        : here
          ? `${n(e.who[0])} will not go to ${place(e.to)} now.${e.lost ? ' Nobody asks why. We know why.' : ` Afraid of the road${e.who[1] === p.id ? ', so I go' : ''}.`}`
          : null;
    case 'swears it is safe':
      return e.who[0] === p.id
        ? `${n(e.who[1])} says I will be killed on that road. I have gone up and down it for years, and what has it ever done to me?`
        : e.who[1] === p.id
          ? `${n(e.who[0])} says the road is as safe as a bed. People die in bed, I said.`
          : here
            ? `Ask ${n(e.who[0])} about the road and you will hear that there is nothing wrong with it. Ask anybody else.`
            : null;
    case 'asked to go along':
      return e.who[0] === p.id
        ? `${e.child ? `${n(e.who[2])} is young to be out there alone` : `I do not want ${n(e.who[2])} out there alone`}. I asked ${n(e.who[1])} to go along. ${e.yes ? 'There was no need to ask twice.' : 'It was not a good day to ask, it seems.'}`
        : e.who[1] === p.id
          ? e.yes
            ? `${n(e.who[0])} asked me to walk beside ${n(e.who[2])}. So I walked.`
            : `${n(e.who[0])} wanted me to go along with ${n(e.who[2])}. On that road. I had things to do.`
          : e.who[2] === p.id && e.yes
            ? `${n(e.who[0])} sent ${n(e.who[1])} along with me. I do not need a nurse. It was good to have one.`
            : null;
    case 'paid to go along':
      return e.who[0] === p.id
        ? `I gave ${n(e.who[1])}${e.went > 1 ? ' and the others' : ''} ${e.n} coin to walk behind the cart. Dear, for a walk.`
        : e.who[1] === p.id
          ? `They paid ${e.went > 1 ? 'us' : 'me'} ${e.n} coin to go along to ${place(e.to)}. I hope it is easily earned.`
          : null;
    case 'road feared':
      if (e.who?.[0] === p.id) return 'I have told them until they were sick of me: go round. Now most of them do.';
      return here ? 'Our people go round that stretch now, if they go at all. You know the one. Or you will.' : `At ${place(e.place)} they are afraid of their own road.`; // prettier-ignore
    case 'nobody would go':
      return here ? `Somebody should go out there and put an end to it. We all said so ${t}. Then everybody looked at the floor.` : null;
    case 'guards refused':
      return here ? `We asked ${place(e.to)} for a few spears ${t}. They were sorry to hear of our trouble.` : e.to === p.home ? `${place(e.place)} wanted guards from us. We have our own roads to look after.` : null; // prettier-ignore
    case 'guards lent':
      return here ? `${place(e.to)} sent people to look after the road.${e.n ? ` It cost us ${e.n} coin.` : ' They asked nothing for it.'}` : e.to === p.home ? `Some of ours went out for ${place(e.place)} ${t}. It is our road too.` : null; // prettier-ignore
    case 'watch set out':
      return e.who.includes(p.id) ? 'We went out there together, to see who it was.' : null;
    case 'watch came home':
      return !here && e.from !== p.home
        ? null
        : e.n > e.lost
          ? `They found them, out there. ${e.dead ? 'Not all of ours came back, but the others ran.' : 'They ran like hares.'} It may be quiet for a while.`
          : e.n
            ? 'They fought out there more than once. Some of it went well. I would not call it finished.'
            : e.lost
            ? e.dead
              ? 'They went out to clear the road, and came home fewer.'
              : 'They went out to clear the road, and were chased home. They do not like to be asked about it.'
            : 'They lay out there two nights and saw nobody. So it is safe, or they were seen first.';
    case 'watch never came home':
      return here ? `They went out to clear the road ${t}. None of them has come back.` : null;
    case 'gates shut':
      return e.folk === us
        ? `We do not sell to ${folk(e.against)}. Not since ${t}. ${why ? 'They know why.' : ''}`
        : e.against === us
          ? `${cap(folk(e.folk))} will not trade with us. Our cart came home as full as it went.`
          : null;
    case 'gates opened':
      return e.folk === us || e.against === us
        ? `We are trading with ${folk(e.folk === us ? e.against : e.folk)} again. For now.`
        : null;
    case 'peace':
      return e.folk === us || e.with === us
        ? `We have stopped fighting ${folk(e.folk === us ? e.with : e.folk)}. ${n(e.who[0])} and ${n(e.who[1])} shook hands on it. We will see.`
        : null;
    case 'help came':
      return here
        ? `${place(e.from)} sent us grain when we had none. I have not forgotten it.`
        : us === e.folk
          ? `We sent grain to ${place(e.place)} ${t}. You would do the same.`
          : null;
    case 'ruin opened':
      return W.wood > 0.5 && e.folk !== us
        ? `They are breaking up the old stones at ${ruin(e.ruin)}. Nobody made them stop, so they do not stop.`
        : e.folk === us
          ? `The iron comes from ${ruin(e.ruin)}. No, I do not know what it was for.`
          : null;
    case 'ruin empty':
      return e.folk === us ? `There is no more iron in ${ruin(e.ruin)}. We will have to open another.` : null;
    case 'woods felled':
      return W.wood > 0.5
        ? `Have you seen the hillside at ${place(e.place)}? It takes sixty years to grow that.`
        : null;
    case 'turned back':
      return here ? 'They turned our cart round at the crossing. Just turned it round.' : null;
    case 'refused':
      return here ? `Our cart got to ${place(e.to)} and they would not open.` : null;
    case 'left':
      return e.place === p.home
        ? `${n(e.who[0])}'s family has gone. ${e.to === w.set.mouth ? 'A long way. They will not be back.' : `To ${place(e.to)}, I think.`}`
        : e.to === p.home
          ? `${n(e.who[0])} came to us from ${place(e.place)}. Did not bring much.`
          : null;
    case 'came home':
      return e.who.includes(p.id) ? 'I was away for a long time. The houses are where they were, at least.' : here ? `${n(e.who[0])} is back. Nobody had thought it.` : null; // prettier-ignore
    case 'newcomers':
      return e.who.includes(p.id) ? `We came from ${place(w.set.mouth)}. It is worse there.` : null;
    case 'wall raised':
      return here ? 'We did not use to need a fence.' : null;
    case 'married':
      return e.who.includes(p.id)
        ? `${n(e.who.find(i => i !== p.id))} and I have a roof of our own now.`
        : null;
    case 'born':
      return e.who.slice(1).includes(p.id) ? `We have a new one. ${n(e.who[0])}.` : null;
  }
  return null;
}
const FIRST = [
    'You are not from here.',
    'If you are selling, see whoever is by the store.',
    'Walk where you like. Touch nothing.',
  ],
  STONES = [
    'The old stones? They were here before anyone. Nobody asks.',
    'Somebody built all that, and then there was nobody. That is all anyone can tell you.',
    'Half this town is made of it. It was only standing there.',
  ];
// Those who are not quite people, or no longer quite like them, do not talk like the rest.
const MACHINE = [
  'YOU ARE SOFT. YOU ARE PERMITTED.',
  'WE KEEP THE HOURS. NOBODY ASKED US TO STOP.',
  'STATE A NUMBER. ANY NUMBER. THANK YOU.',
  'THERE WERE NINE HUNDRED OF US. THERE ARE FEWER.',
  'THIS HAND IS FROM ANOTHER. IT REMEMBERS SEWING.',
  'IRON IS BROUGHT. IRON IS WORN. IRON IS BROUGHT.',
  'WE DO NOT KNOW WHO WE ARE WAITING FOR.',
];
const ANCIENT = [
  'You are early. Or it is very late. Sit down or go away.',
  'I remember this as a sea. You will say that is not possible.',
  'I knew who built it. I have been careful to forget.',
  'Every few hundred years someone walks in with that look.',
  'Do not touch the lamp.',
  'They used to send us children to teach. Then they sent soldiers. Then nobody. It has been restful.',
];
const BELIEVER = [
  'Have you been still today?',
  'The machines have no one inside. Put your ear to one. Nothing. That is what we are afraid of.',
  'It is under the sand. It is very large, and it is not angry.',
  'Give away one thing before dark. It does not matter what.',
  'You have walked a long way to not hear it.',
];
const AFRAID = ['Please. I have not done anything.', 'Take it. Take whatever it is.', 'Stay away from me.'],
  HATES = [
    'You have some nerve, coming here.',
    'I know what you did. Everyone here knows.',
    'Walk out while you can still walk.',
  ];
// In a place that was given up and is lived in again (again.js): where they are from, who the others are, and what stands empty.
function parted(w, p, h) {
  const A = w.books?.[p.home]?.().again,
    W = A?.wards.find(o => o.id === p.ward),
    l = [];
  if (!W) return l;
  const called = o => w.tells?.called?.(o.from) ?? null,
    from = called(W),
    others = A.wards.filter(o => o !== W),
    one = a => a[Math.floor(h(11, 1) * a.length)],
    empty = A.fell.length,
    few = w.at(p.home).length;
  if (A.last === null) {
    if (empty) l.push([1.4, one(['There were more of us once. One house after the other.', 'Nobody lives in that one any more. We still say whose it is.'])]); // prettier-ignore
  } else if (W.back) l.push([2.4, one(['My people were from here. They told us which house it was.', 'Everybody left. We came back. I could not say which was harder.'])]); // prettier-ignore
  else if (W.why === 'wild') l.push([2.4, one(['We lived out there for years. It is odd to have a wall behind you.', 'I still sleep by the door. Out in the wood one does.'])]); // prettier-ignore
  else if (!from) l.push([2.4, one(['You would not know the place. Nobody here does. It was a long way.', 'At home the houses are not like this. So we made this one a little more like that.'])]); // prettier-ignore
  else if (p.came) l.push([2.4, one([`We are from ${from}. There was nobody here when we came, only nettles and a good wall.`, `That is how they mend a house in ${from}. I know no other way.`, `I still say “at home” when I mean ${from}.`])]); // prettier-ignore
  else l.push([1.8, one([`My people are from ${from}. I have never seen it. I know what the roofs look like.`, `They say we talk like people from ${from}. I was born behind that door.`])]); // prettier-ignore
  if (A.last !== null && others.length) {
    const o = others[Math.floor(h(12, 1) * others.length)],
      of = called(o);
    if (o.why !== 'wild' && of && !o.back) l.push([1.5, one([`Those over there are from ${of}. They keep to themselves. So do we, I suppose.`, `${o.head} speaks for the ones from ${of}. They were here ${o.since < W.since ? 'first, and say so' : 'after us'}.`, `At the well it is all one. After that the ones from ${of} go that way, and we go this way.`])]); // prettier-ignore
  }
  if (A.last !== null && empty) l.push([1.3, one(['Nobody has taken that one yet. There is a tree in the kitchen.', `${empty === 1 ? 'One house is' : 'Some houses are'} still empty. The stones are good. You could ask.`])]); // prettier-ignore
  if (A.since !== null && few < 12)
    l.push([1.8, `There are ${few} of us, in a place for ${A.old * 5}. At night one hears how big it is.`]);
  return l;
}
// What somebody carries about with them about a road (perils.js): they were there, or lost somebody, or were told, or never saw a thing.
function dreads(w, p) {
  const l = Object.entries(p.fears ?? {}).filter(([e]) => w.s.fell?.[e]),
    [e, [how, much]] = l.sort((a, b) => a[1][0] - b[1][0] || b[0] - a[0])[0] ?? [null, []];
  if (e) {
    const f = w.s.fell[e],
      t = ago(f.day, w.day);
    return how === 1
      ? [[3, `We lost one of ours out there ${t}. I know what the place looks like, and I have never been.`]]
      : how === 0
        ? [[2, f.n ? `I was there ${t}. Some came home. You keep counting, afterwards, and it is never enough.` : `They robbed us out there ${t}. I hear them in every bush now.`]]
        : [[1, !f.n ? `Somebody was robbed on the road ${t}. Or so I was told.` : much > 1.1 ? `You have not heard what they did on that road ${t}? Dozens of them, I was told. Dozens.` : much < 0.5 ? `Something happened on the road ${t}. Not as bad as they make it.` : `They say people were killed on the road ${t}. I was not there. I do not want to be.`]]; // prettier-ignore
  }
  const n = Math.max(0, ...Object.values(p.walked ?? {}));
  return n > 7 ? [[1, `That road? I have been up and down it ${n} times and met nobody worse than you.`]] : [];
}
export function talk(w, o, n) {
  w0 = w;
  const p = o.p,
    q = w.s.places[p.home],
    use = [],
    h = (i, k) => hash(p.id + i * 131, n + k * 17, 901),
    add = (v, t) => t && use.push([v, t]);
  if (w.age(p) < 14)
    return [
      'Are you a giant?',
      'I can run faster than you.',
      `I am ${Math.max(2, Math.floor(w.age(p)))}.`,
      'Have you been past the bridge? I am not allowed.',
      q?.hunger > 0.3 ? 'Have you got anything to eat?' : 'I found a green stone. You cannot have it.',
    ][Math.floor(h(1, 1) * 5)];
  const d = w.def(p.folk),
    kin = w.kin(p),
    you = w.you(p.folk),
    any = l => l[Math.floor(h(7, 3) * l.length)];
  if (you < -0.4)
    return any(kin === 'machine' ? ['YOU ARE NO LONGER PERMITTED.'] : p.bold > 0.5 ? HATES : AFRAID);
  if (kin === 'machine')
    return h(8, 1) < 0.25 && q?.stock.tools < 12
      ? 'WE ARE SHORT OF IRON. TWO OF US ARE BEING USED TO MEND THE OTHERS.'
      : any(MACHINE);
  if (kin === 'old') return any(ANCIENT);
  if (d.wants.creed && h(8, 2) < 0.6) return any(BELIEVER);
  if (you > 0.3 && h(8, 3) < 0.3) return 'It was you, was it not? We do not say so out loud. But thank you.';
  if (n === 0 && !o.party && h(0, 1) < 0.65) return any(d.first ?? w.def(d.from)?.first ?? FIRST);
  if (o.party) {
    const c = o.party,
      to = place(c.homeward ? c.from : c.to);
    add(
      3,
      {
        trade: c.homeward
          ? `Home to ${to}, with a lighter purse or a heavier one. Ask me there.`
          : `Taking this to ${to}. If they are buying.`,
        aid: `Grain for ${place(c.homeward ? c.from : c.to)}. They would starve else.`,
        leaving:
          c.to === w.set.mouth
            ? 'We are leaving. Do not go back there expecting supper.'
            : `We are going to ${to}. We could not stay.`,
        founding: `There is ground at ${to} that nobody is using. We mean to use it.`,
        mend: 'Timber for the bridge. Somebody has to.',
        claim: 'That crossing wants keeping. We are going to keep it.',
        patrol: 'Walking the road. That is all. Walking it.',
        band: c.homeward
          ? `Back to ${place(c.from)}. We have been out long enough.`
          : [
              'Looking for anything worth carrying.',
              'We go where there is something to find. Today it is that way.',
              'If you see anyone out here who is not us, tell us.',
              'Keep your hands where they are and we will get along.',
            ][c.id % 4],
        raid: c.homeward ? 'You did not see us.' : 'Get off the road.',
        war: c.homeward ? 'It is done.' : 'Go home, stranger. Today is not a day for walking.',
      }[c.kind],
    );
  }
  if (o.doing === 'post') {
    const r = w.s.roads[o.road];
    add(3, r.toll ? 'Carts pay. People on foot can go by.' : 'Nobody pays here. That is why we are here.');
  }
  if (q && !o.party) {
    if (q.hunger > 0.3)
      add(
        4,
        [
          'There is nothing to spare. I am sorry.',
          'We eat once a day now.',
          'The little ones have stopped asking.',
        ][Math.floor(h(2, 1) * 3)],
      );
    else if (w.days(p.home) < 12) add(3, 'What is in the store has to last, and it will not.');
    else if (w.days(p.home) > 70) add(1, 'It was a good year. The store is full to the door.');
    if (q.sick) add(4, 'Do not come close. Half of them are in bed.');
    for (const [v, t] of parted(w, p, h)) add(v, t);
    for (const [v, t] of dreads(w, p)) add(v, t);
    if (p.folk !== q.folk && w.age(p) > 14)
      add(
        3,
        q.unrest > 0.4
          ? 'They count us at night. Let them count.'
          : 'I was born here. It was another flag then.',
      );
    const l = w.leader(p.folk);
    if (l && l !== p) {
      add(
        1,
        l.kind > 0.65
          ? `${l.name} is fair. You could do worse.`
          : l.bold > 0.7
            ? `${l.name} will get us all killed, or make us rich.`
            : l.greed > 0.7
              ? `Nothing gets past ${l.name}. Nothing with a price on it, anyway.`
              : null,
      );
      if (l.home !== p.home)
        add(0.5, `${l.name} is at ${place(l.home)}. We hear from them when they want something.`);
    } else if (l === p) add(3, 'They look at me when something goes wrong. I look at the sky.');
    for (const f in p.grudge) add(3, `I had kin who met ${folk(f)} on a bad day. I do not forget it.`);
    if (p.job === 'digger')
      add(
        1,
        'It comes out of the stone in rods, clean as bone. Whoever put it there knew what they were doing.',
      );
    if (p.job === 'farmer')
      add(
        0.8,
        [
          `${cap(SEASONS[w.season])} work is never done.`,
          w.season === 2
            ? 'If it stays dry until we have it in, we will be all right.'
            : 'Come back at harvest. It is worth seeing.',
        ][n % 2],
      );
    if (p.job === 'guard')
      add(
        1,
        w.s.folks[p.folk].weary > 0.3 ? 'I have had enough of this. We all have.' : 'Quiet. I like quiet.',
      );
    add(0.7, any(w.set.words?.stones ?? STONES));
  }
  if (o.world && w.set.near && h(9, 4) < 0.5) add(1.2, w.set.near(w, p, h));
  const heard = q
      ? Object.keys(q.heard)
          .map(i => w.event(+i))
          .filter(Boolean)
      : [],
    own = w.s.log.filter(e => e.who?.includes(p.id));
  for (const e of new Set([...heard, ...own])) {
    const age = (w.day - e.day) / YEAR;
    add(
      ((e.w === 3 ? 2.2 : e.w === 2 ? 1.5 : 0.8) *
        (e.place === p.home || e.who?.includes(p.id) ? 1.4 : 0.8)) /
        (1 + age * (e.w === 3 ? 0.25 : 0.9)),
      tell(w, p, e),
    );
  }
  if (!use.length) return 'Fair walking to you.';
  const seen = (w.told ??= new Map()).get(p.id) ?? [];
  w.told.set(p.id, seen);
  const fresh = use.filter(([, t]) => !seen.includes(t)),
    l = fresh.length
      ? fresh
      : [
          [1, 'That is all I know.'],
          [1, 'You walk a lot, for someone with nowhere to be.'],
        ];
  let k = h(5, 5) * l.reduce((a, b) => a + b[0], 0);
  const pick = l.find(([v]) => (k -= v) <= 0) ?? l[0];
  if (fresh.length) seen.push(pick[1]);
  return pick[1];
}
