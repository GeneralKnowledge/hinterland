// The letters of the cities as one meets them: what is in them, word for word, whoever keeps the birds and can be asked, paid or found out, and the work itself, for
// whoever is playing: letters lie there shut, and what is done with them is one's own business until somebody compares what they were told. Which letters
// there are and what follows from them is base/letters.js. Nothing is written for the player: whoever they work for writes what they would have written anyway.
import { hash } from 'base/random.js';

const { hypot, floor, min } = Math,
  PRICE = 6, // coin, for a look at what lies there
  WAGE = 1.5, // a day
  many = (n, what) => (n === 1 ? `one ${what}` : `${n} ${what}s`),
  cap = s => s[0].toUpperCase() + s.slice(1);

// What a letter says, or what it said before: says: l.wrote. name(id): what a place is called.
export function spoken(l, name, trade, says = l.says) {
  const side = id => trade.set.sides[id]?.name ?? 'somebody',
    tone = says.tone ?? 0;
  switch (l.kind) {
    case 'ask':
      return says.n > 20
        ? `“We have had no bread for days, any of us. The old ones have stopped getting up. Send whatever you have. ${name(l.from)}.”`
        : says.n < 10
          ? `“We are a little short of bread. It can wait. ${name(l.from)}.”`
          : `“There is no bread here. We have asked everybody else first. ${name(l.from)}.”`;
    case 'count':
      return '“Go into the barn, count what is there, and write to me. What is there, not what there ought to be.”';
    case 'counted':
      return says.n < 5
        ? `“You asked what is in the barn. ${says.n ? `${cap(many(says.n, 'sack'))}, and the mice have been told to go.` : 'The floor. We have swept it, and counted that too.'} ${name(l.from)}.”`
        : `“There are ${says.n} sacks in the barn. ${says.n > 20 ? 'We are not hungry, thank you.' : 'It will do, if nobody comes to stay.'} ${name(l.from)}.”`;
    case 'own':
      return {
        love: `“${says.to}. I have learned to write so that I could write this, and now I have used all the paper on saying so. Come before the winter. ${says.by}.”`,
        over: `“${says.to}. Do not wait for me at the fair. I should have said it when I was there. You can keep the jug. ${says.by}.”`,
        owes: `“${says.to}. I know what I owe you, and to the day. I have not got it. I walk round by the back so that I need not think of you. ${says.by}.”`,
        sorry: `“${says.to}. It was I who said it, and not my cousin. I have been sorry about it since the spring. ${says.by}.”`,
        well: `“${says.to}. We are well. The roof is not. The dog had six and we have kept the ugly one. Write how you are. ${says.by}.”`,
      }[says.what];
    case 'answer':
      return says.n > 0 ? '“A cart is coming to you with bread. Tell them to hold on.”' : '“There is nothing here that we can send. I am sorry to write it.”'; // prettier-ignore
    case 'watch':
      return `“Soldiers are on the road to you, from ${side(says.by)}. Shut the gate, and put everybody behind it who can stand.”`;
    case 'thieves':
      return says.safe
        ? '“The road is quiet again. Send your cart.”'
        : `“Guards are out after ${trade.gang(says.by)?.boss ?? 'some thieves'}, near you. Keep your cart at home until it is over.”`;
    case 'greeting':
      return tone > 0.3
        ? '“I hope that the harvest was good, and that you sleep. If you are short of anything, write to me first.”'
        : tone < -0.3
          ? '“Your carts are on my road and your men count my towers. Stop it, or I will send you somebody who can count.”'
          : '“We are well here. I suppose that you are too. There is nothing else to report.”';
    case 'answered':
      return tone > 0.3
        ? '“Your letter came, and I read it twice. It should always have been like this between us.”'
        : tone < -0.3
          ? '“I have your letter. I have shown it to my commander, who laughed. I did not.”'
          : '“Your letter has come. We thank you for it.”';
    default:
      return '“Enough of them are dead now, yours and mine. Let us stop. Nobody needs to have won.”';
  }
}
// How it could be made to say something else: [[what one would write, the new words]].
const OTHER = {
  counted: [['That there is nothing left', { n: 0 }], ['That the barn is full', { n: 44 }]], // prettier-ignore
  own: [['That they are loved', { what: 'love' }], ['That it is over', { what: 'over' }], ['That everybody is well', { what: 'well' }]], // prettier-ignore
  ask: [['That they are starving', { n: 28 }], ['That it can wait', { n: 6 }]], // prettier-ignore
  answer: [['That a cart is coming', { n: 14 }], ['That nothing is coming', { n: 0 }]], // prettier-ignore
  greeting: [['Something friendly', { tone: 0.9 }], ['Something they will not forgive', { tone: -1 }]], // prettier-ignore
  answered: [['Something friendly', { tone: 0.9 }], ['Something they will not forgive', { tone: -1 }]], // prettier-ignore
  thieves: [['That the road is quiet', { safe: true }]],
};
const ABOUT = { count: 'a barn', counted: 'a barn', own: 'nothing that is your business', ask: 'a town', answer: 'bread', watch: 'soldiers', thieves: 'thieves', greeting: 'the other seat', answered: 'the other seat', peace: 'the war' }; // prettier-ignore

export class Letters {
  constructor(g) {
    Object.assign(this, { g, wait: 0, on: null });
  }
  get trade() {
    return this.g.roads?.trade;
  }
  name = id => this.trade.node[id]?.name ?? 'somewhere';
  post(city) {
    return this.trade?.lofts?.[city.side]?.post ?? null;
  }
  // The city whose birds one keeps, if any.
  get own() {
    return this.g.cities.find(c => this.post(c)?.yours) ?? null;
  }
  // Those who want something from a loft, as one would speak of them.
  #them(o) {
    return { gang: `one of ${o.name}'s people`, rival: `somebody from ${this.trade.set.sides[o.id]?.name ?? 'over there'}`, guard: `somebody ${o.name} sent`, grain: `somebody from the granary` }[o.kind]; // prettier-ignore
  }
  hands(st) {
    for (const c of this.g.cities) {
      const at = c.built && c.pigeons.hands,
        P = at && this.post(c);
      if (!P || hypot(at.x - st.x, at.z - st.z) > 4.5) continue;
      if (P.yours) return [{ d: 0.4, label: P.s.desk.length ? `The letters (${P.s.desk.length})` : 'The birds', act: () => ((this.on = null), this.g.errands.talk(() => this.#work(c, P))) }]; // prettier-ignore
      const o = c.people?.list.find(o => o.p === c.folk[c.pigeons.body]?.p && !o.dead);
      if (o && hypot(o.x - st.x, o.z - st.z) < 3.4) return [{ d: 0.5, label: `Talk to ${o.p.name}`, stay: true, act: () => this.g.errands.talk(() => this.#ask(c, P)) }]; // prettier-ignore
    }
    return [];
  }

  // ---------------------------------------------------------------- somebody else keeps them
  #ask(c, P) {
    const { g, trade } = this,
      { bag } = g.st,
      p = P.who,
      m = c.folk[c.pigeons.body],
      name = p?.name ?? m.p.name,
      day = floor(g.date()),
      { s } = P,
      rich = s.hold?.how === 'paid' && s.hold.coin > 4,
      text = [0, 1, 2].map(n => c.pigeons.says(m, n)).filter(Boolean);
    if (rich)
      text.push(
        'There is a new pair of boots under the ladder, better than anybody gets for looking after pigeons.',
      );
    else if (s.hold)
      text.push(
        'Something moves behind the boards, and then it is somebody going away quickly. “Nobody,” you are told, before you have asked.',
      );
    if (s.desk.some(l => l.did !== 'held'))
      text.push(
        'A letter lies on the sill under a stone, folded small and shut with wax. The bird for it is already in its cage by the door.',
      );
    const replies = [];
    if (p && bag.coin >= PRICE && this.asked !== day)
      replies.push([
        `Put ${PRICE} coin down, and ask what they have been writing`,
        () => {
          this.asked = day;
          const k = P.weak(p) + (s.hold ? 0.3 : 0);
          if (hash(day, p.name.length, 2412) > 0.15 + 1.6 * k) {
            if (p.care > 0.7) {
              trade.want(P.side, 'you', 0.3, g.st.x, g.st.z);
              return '“Take that off my sill.” It is said quite loudly, and somebody in the street has turned round. By evening they will know of it upstairs.';
            }
            return `“They are shut,” says ${name}. “They come shut and they go shut. That is all there is to the work, that and the corn.”`;
          }
          bag.coin -= PRICE;
          p.coin += PRICE;
          s.secret ??= { what: 'sold', day };
          return [
            `The coin is gone before you have seen a hand move. “I have not told you anything.”`,
            ...this.#recent(P),
          ];
        },
      ]);
    if (p && s.hold)
      replies.push([
        rich ? 'Ask what boots like those cost' : 'Say that you know who that was',
        () => {
          s.mute = day + 40; // nothing about you
          return [
            `${name} looks at you, and then at the birds, for quite a long time. “${s.hold.how === 'squeezed' ? 'They know something. I never wanted any of it' : 'It was only the once. And then it was not'}. What do you want?”`,
            'You say that if a letter comes with something about you in it, it might get wet. That can happen, says ' +
              name +
              '. It has been a wet year.',
            ...this.#recent(P),
          ];
        },
      ]);
    if (p && s.hold)
      replies.push([
        'Go up to the seat with it',
        () => {
          P.told();
          trade.onGood?.(P.side, 0.12);
          return 'They listen to you upstairs without saying anything, and one of them writes it down. Tomorrow somebody will come and count the letters.';
        },
      ]);
    if (!this.own && !g.st.life && (p?.care ?? 0) < 2)
      replies.push([
        'Ask whether they need somebody here',
        () => {
          P.takesOver(day);
          s.paid = day;
          return `${name} thinks about it. “I have not had a day to myself since the spring before last. The corn is in the box. The letters go out shut. You get what I get, which is not much.” Then ${name} hands you a pigeon, and there is nothing to be done but hold it.`;
        },
      ]);
    return { name, text, replies };
  }
  #recent(P) {
    const l = [...P.s.desk, ...[...P.s.log].reverse()].slice(0, 3);
    return l.length ? l.map(l => `${l.in ? `From ${this.name(l.from)}` : `To ${this.name(l.to)}`}: ${spoken(l, this.name, this.trade)}`) : ['“There has been nothing since the moon changed. People have stopped writing. I think they talk.”']; // prettier-ignore
  }

  // ---------------------------------------------------------------- one keeps them oneself
  #work(c, P) {
    const { s } = P;
    if (this.on && !s.desk.includes(this.on)) this.on = null;
    if (this.on) return this.#letter(P, this.on);
    const { g } = this,
      L = P.loft,
      { offer: o, took } = s,
      day = floor(g.date()),
      text = [],
      replies = [],
      home = L.s.birds.filter(b => b.eats),
      out = L.s.air.filter(e => e.letter !== undefined).map(e => e.bird.name);
    if (o) {
      text.push(
        `There is ${this.#them(o)} by the ladder, who has been there for a while, and says it is a fine lot of birds.`,
        o.how === 'squeezed'
          ? '“I hear that things have gone missing here before. I would hate it if somebody upstairs were to hear that too.”'
          : `“And poorly paid. ${o.coin} coin would not be much, for somebody who could read.”`,
        { sells: 'All they want is to see the letters before they go.', holds: 'All they want is that nobody upstairs is troubled with towns that have no bread.', sours: 'All they want is that nobody writes too kindly to the other seat.' }[o.want], // prettier-ignore
      );
      const answer = (label, how, said) => replies.push([label, () => ((g.st.bag.coin += P.answers(how)), said)]); // prettier-ignore
      answer(o.how === 'squeezed' ? 'Do as they say' : `Take the ${o.coin} coin`, 'yes', 'You are not told a name, and you are not asked for yours. They will be back for what you have.'); // prettier-ignore
      answer('Say no', 'no', o.how === 'squeezed' ? '“That is a pity,” they say, and look up at the birds, as if it were a pity for them.' : '“Of course,” they say. “I only asked.” They do not look like somebody who only asks.'); // prettier-ignore
      answer('Say no, and go up and tell the seat', 'tells', 'They write it down upstairs. Nobody thanks you, but somebody asks what the birds are called.'); // prettier-ignore
    } else if (took) text.push(`${cap(this.#them(took))} is waiting to hear from you.`);
    if (!s.desk.length)
      text.push(
        home.length ? `No letter today. ${home.map(b => `${b.name} knows the way to ${this.name(b.eats)}`).join(', ')}.` : 'No letter today, and no bird at home that knows a way.', // prettier-ignore
      );
    if (out.length)
      text.push(
        `${out.join(' and ')} ${out.length > 1 ? 'are' : 'is'} still out. You catch yourself looking at the sky.`,
      );
    const sealed = s.desk.filter(l => l.sealed);
    if (sealed.length)
      text.push(`${sealed.length > 1 ? 'Shut and ready, until their birds are back' : 'Shut and ready, until its bird is back'}: ${sealed.map(l => `for ${this.name(l.to)}`).join(', ')}.`); // prettier-ignore
    for (const l of s.desk.filter(l => !l.sealed))
      replies.push([
        `${l.in ? 'Come in' : 'To go out'}: ${l.in ? `from ${this.name(l.from)}` : `to ${this.name(l.to)}`}${l.read ? `, about ${ABOUT[l.kind]}` : ''}`,
        () => ((this.on = l), this.#letter(P, l).text),
      ]);
    replies.push([
      'Give the work back',
      () => {
        P.leaves();
        return `${this.#name(c)} takes the corn box out of your hands and looks into it, and then at you. “They are fatter,” you are told. It is not clear whether that is praise.`;
      },
    ]);
    if ((s.paid ?? day) < day) {
      const n = floor((day - s.paid) * WAGE);
      if (n) {
        const got = floor(this.trade.purses.take(L.node, min(n, 12)));
        s.paid = day;
        g.st.bag.coin += got;
        if (got) text.unshift(`Somebody has left your pay on the sill: ${got} coin.`);
      }
    }
    return { name: 'The loft', text, replies };
  }
  #name(c) {
    return c.folk[c.pigeons.body]?.p.name ?? 'Somebody';
  }
  #letter(P, l) {
    const { s } = P,
      place = l.in ? this.name(l.from) : this.name(l.to),
      text = [
        l.in ? `It came in from ${place}, on a leg no thicker than a straw. It is for the seat.` : `${l.kind === 'own' ? `Somebody has put it on the sill, with a coin on top. It is for somebody in ${place}.` : `It is for ${place}, and has come down from the seat, shut.`}`, // prettier-ignore
      ],
      replies = [],
      back = said => ((this.on = null), said);
    if (l.read) {
      text.push(spoken(l, this.name, this.trade));
      if (l.did === 'changed') text.push('It is your writing. One would have to know that, to see it.');
    } else text.push('The wax is whole.');
    replies.push([
      l.in ? 'Take it up to the seat' : `Tie it on, and let the bird go`,
      () => {
        const said = l.in ? 'You take it up. It is read by the window, and nobody tells you what is in it.' : 'It is light, and warm, and in a hurry. You open your hands, and it is already over the roofs.'; // prettier-ignore
        P.hand(l, 'sends');
        if (s.desk.includes(l)) return back('Its bird is still out. You put the letter by the empty cage. It goes when the bird has been back and has eaten.'); // prettier-ignore
        return back(!l.in && l.lost ? said + ' It turns the wrong way at the tower. They do that, sometimes, before they find it.' : said); // prettier-ignore
      },
    ]);
    if (!l.read)
      replies.push([
        'Warm a knife, lift the wax, and read it',
        () => {
          P.hand(l, 'reads');
          return [
            spoken(l, this.name, this.trade),
            'You press the wax down again with your thumb. It is almost as it was.',
          ];
        },
      ]);
    else
      for (const [label, says] of OTHER[l.kind] ?? [])
        if (JSON.stringify(says) !== JSON.stringify(l.says))
          replies.push([
            `Write it again: ${label.toLowerCase()}`,
            () => {
              P.hand(l, 'changes', { ...l.wrote, ...says });
              return [
                spoken(l, this.name, this.trade),
                'It takes you three tries to get the hand right. The first two you eat.',
              ];
            },
          ]);
    if (s.took && !l.sold)
      replies.push([
        `Let ${this.#them(s.took)} read it first`,
        () => {
          P.hand(l, 'copies');
          return 'They read it standing up, twice, with their lips moving, and give it back. Nothing about it looks different.';
        },
      ]);
    replies.push(['Keep it back', () => (P.hand(l, 'holds'), back('You put it into the corn box, under the corn. There is room for more in there.'))]); // prettier-ignore
    replies.push(['Look at the others', () => back('You put the stone back on it.')]);
    return { name: l.in ? `From ${place}` : `To ${place}`, text, replies };
  }

  // ---------------------------------------------------------------- what one hears of it
  #tell(line, s = 7) {
    this.g.hint(line, s);
  }
  update(dt) {
    if ((this.wait -= dt) > 0) return;
    this.wait = 1;
    const T = this.trade;
    if (!T || T.onLettersRead) return;
    T.onLetter = (side, l) => this.#tell(l.in ? `A bird has come in from ${this.name(l.from)}, with something on its leg.` : `Somebody has brought a letter down to the loft. It is for ${this.name(l.to)}.`); // prettier-ignore
    T.onOffer = () =>
      this.#tell(
        'Somebody is standing by the ladder of the loft, looking at the birds as if they were buying one.',
      );
    T.onLettersRead = (side, found) => {
      const P = T.lofts[side].post;
      P.leaves();
      if (found.end !== 'forgiven')
        T.want(side, 'you', { hanged: 5, banished: 3 }[found.end] ?? 1.2, this.g.st.x, this.g.st.z);
      this.#tell(
        found.end === 'forgiven'
          ? 'They have compared what they were told with what was written. “I would have done the same,” it is said upstairs. “Do not do it again.” You do not keep the birds any more.'
          : 'They have compared what they were told with what was written. Somebody has already taken your place at the loft, and somebody else is looking for you.', // prettier-ignore
        12,
      );
      this.found = found;
    };
  }
}
