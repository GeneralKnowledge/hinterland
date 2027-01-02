// What one can have a child of the street do for coin, and what it says when it comes back: pages of the same leaf as waifs.js, for whoever plays. What there is to be found, what it costs
// and what goes wrong is smallears.js. What one has been told about who took something is kept in st.book.waifs.knows: [{ city, c: the case, who, of, lost, what, n }], so that one can use it later.
import { POSTS } from 'base/court.js';
import { DOES, WAGE } from './smallears.js';
import { spoken } from './letters.js';

const { floor, hypot, max } = Math,
  cap = s => s[0].toUpperCase() + s.slice(1),
  many = (n, one, more = `${one}s`) =>
    n === 1
      ? `a${/^[aeiou]/.test(one) ? 'n' : ''} ${one}`.replace('a more day', 'one more day')
      : `${n} ${more}`,
  coins = n => (n === 1 ? 'a coin' : `${n} coins`),
  SEES = 16, // metres: whom one can point at
  JOIN = 12,
  WEEK = 8,
  // why not
  WONT = {
    small: '“I am only allowed as far as the corner.”',
    stranger: '“I do not know you. People who want something begin by being nice.”',
    busy: '“I am on my way somewhere for you already.”',
    other: '“I have somebody I listen for.” They look over your shoulder while they say it.',
  },
  END = {
    nothing: 'And nothing was done about it. They sang it again, louder, and then it was supper.',
    warned: 'The judge has said that it must not happen again. Everybody laughed, not with the judge.',
    fined: 'It had to be paid back, in front of people. They counted along.',
    shamed: 'They had to stand in the square for it, and go. There was a verse about that by the evening.',
    banished: 'They are out of the gate. Nobody had even got to the last verse.',
    refused: 'They were told to go, and did not go. Now there is a verse about whoever rules, too.',
  };

export class SmallPay {
  constructor(waifs) {
    this.waifs = waifs;
    this.view = null;
  }
  get g() {
    return this.waifs.g;
  }
  get knows() {
    return (this.waifs.kept.knows ??= []);
  }
  // Another page, or the first one again (null).
  goes(view) {
    return () => {
      this.view = view;
      this.said = null;
    };
  }
  // Put before everything else one can do with that child: what it has to say, and the way in to the rest.
  first({ c, who }, act) {
    const E = c.thousand.ears,
      n = E.waiting;
    if (E.s.note) act('There is something in their other hand, and it is for you', this.goes('note'));
    if (n && E.s.pay[who]?.for !== 'boss') act(n === 1 ? 'Hear what has been found out' : `Hear what they have found out, ${n} things`, () => this.#hears(c)); // prettier-ignore
    act(
      E.mine().includes(who) ? 'There is something to be done' : 'Ask what they could do for you',
      this.goes('work'),
    );
  }
  lines(at, act, l) {
    const { c, who, m } = at,
      E = c.thousand.ears,
      { bag } = this.g.st,
      { name } = m.p,
      back = () => act('Something else', this.goes(this.view === 'work' || this.view === 'heard' ? null : 'work'), true); // prettier-ignore
    if (this.said) {
      for (const t of this.said) l.push(t);
      act('Well', this.goes(null), true);
      return l;
    }
    if (this.view === 'note') return this.#note(E, bag, act, l);
    const why = E.wont(who);
    if (why) {
      l.push({ text: WONT[why] });
      if (why === 'stranger') l.push({ text: '', small: 'A coin now and then might change that.' });
      if (why === 'other') this.#other(c, who, name, act, l);
      back();
      return l;
    }
    const sends = (kind, of, more) => () => {
      const j = E.sends(who, kind, of, bag, more);
      this.said = [{ text: j ? `${cap(SENT[kind](name))}` : 'Nothing comes of it today.', small: j ? `They will be back ${DOES[kind].days === 1 ? 'tomorrow' : `in ${many(DOES[kind].days, 'day')}`}. Any of them can tell you, if there are more.` : undefined }]; // prettier-ignore
    };
    if (this.view === 'work') this.#work(c, who, name, E, act, l, sends);
    else if (this.view === 'pay') this.#pay(c, who, name, E, act, l);
    else if (['door', 'house', 'empty', 'sing'].includes(this.view)) {
      const kind = this.view,
        { knows } = E.court.yours;
      l.push({ text: { door: 'Behind whose door?', house: 'Whose house?', empty: 'Whose house?', sing: 'About whom?' }[kind] }); // prettier-ignore
      for (const k of E.posts) {
        const q = E.court.holder(k);
        if (kind === 'sing' && !knows.includes(q.id)) continue;
        act(`${q.name}, ${POSTS[k].title}`, sends(kind, k));
      }
    } else if (this.view === 'follow' || this.view === 'pick') {
      const near = this.#near(c, this.view === 'pick');
      l.push({ text: near.length ? 'You look, and do not point.' : 'There is nobody near enough to be looked at.' }); // prettier-ignore
      for (const o of near) act(o.name, sends(this.view, o.id));
    }
    back();
    return l;
  }
  // Those who stand about and are somebody: [{ id, name }].
  #near(c, purse) {
    const { st } = this.g,
      seen = new Set();
    return (c.people?.list ?? [])
      .filter(o => !o.dead && o.world === c.world && o.p.name && o.p !== this.waifs.at.m.p)
      .map(o => ({ d: hypot(o.x - st.x, o.z - st.z), name: o.p.name, id: c.mind(o.p) }))
      .filter(
        o =>
          o.d < SEES &&
          (purse
            ? c.thousand.ref(o.id) && !c.thousand.astray.is(c.thousand.ref(o.id))
            : c.trade.residents.person(o.id)) &&
          !seen.has(o.id) &&
          seen.add(o.id),
      ) // prettier-ignore
      .sort((a, b) => a.d - b.d)
      .slice(0, 6);
  }
  #work(c, who, name, E, act, l, sends) {
    const { bag } = this.g.st,
      { free } = E,
      say = (kind, words, f) => {
        const { coin, many: n } = E.asks(kind);
        if (n > 1 && free + !E.mine().includes(who) < n) return;
        if (bag.coin >= coin) act(`${words}, ${coins(coin)}`, f);
      },
      mine = E.mine().length,
      { lost } = this.waifs.kept;
    l.push({
      text: mine > 1 ? `“There are ${mine} of us who listen for you. ${free === mine ? 'Everybody is here' : `${free} are here, the others are out`}.”` : '“I can be anywhere. Nobody looks down.”', // prettier-ignore
    });
    if (lost && lost.city === c.name && !lost.said && !E.s.jobs.some(j => j.do === 'purse'))
      say('purse', 'Find out who has had a hand in my purse', sends('purse', lost.who));
    say('thefts', 'Hear who has taken what from whom', sends('thefts'));
    say('follow', 'Go after somebody and see how they live', this.goes('follow'));
    if (E.posts.length) say('door', 'Listen behind a door at court', this.goes('door'));
    if (E.post) say('loft', 'Go up the ladder to the pigeons and read what is waiting', sends('loft'));
    say('pick', 'Have a purse out of a pocket', this.goes('pick'));
    if (E.posts.length)
      say('house', 'Get in by a small window and out again with something', this.goes('house'));
    for (const k of this.knows.filter(k => k.city === c.name)) {
      const o = c.trade.cases[c.name].find(k.c);
      if (!o || o.brought !== undefined) {
        this.waifs.kept.knows = this.knows.filter(q => q !== k);
        continue;
      }
      say('squeeze', `Let ${k.who} know that you know about ${k.what === 'coin' ? `${k.lost}’s coin` : `${k.what} of ${k.lost}’s`}`, sends('squeeze', k.of, { n: k.n })); // prettier-ignore
      act(`Have ${k.lost} told that it was ${k.who}`, () => {
        E.word(k.c, k.of);
        this.waifs.kept.knows = this.knows.filter(q => q !== k);
        this.said = [{ text: `${name} runs up to a door, says one sentence to it, and is back before it has opened.`, small: 'What is done with it is not your business any more.' }]; // prettier-ignore
      });
    }
    // what one of them cannot do
    if (E.posts.length) {
      say('empty', 'All of you: empty a house in one night', this.goes('empty'));
      if (E.court.yours.knows.some(id => E.posts.some(k => E.court.holder(k).id === id && E.court.holder(k).took >= 1))) say('sing', 'All of you: sing in every street what somebody at court has taken', this.goes('sing')); // prettier-ignore
    }
    if ((c.trade.s.wanted[c.side]?.you?.heat ?? 0) > 0.3) say('chaff', 'All of you: have seen me, each of you somewhere else, if a guard asks', sends('chaff')); // prettier-ignore
    act(E.mine().includes(who) ? 'About what they are paid' : 'Ask them to listen for you from now on', this.goes('pay')); // prettier-ignore
    const b = E.s.boss;
    if (b?.seen) {
      if (!b.with && bag.coin >= JOIN) act(`Send ${b.name} ${JOIN} coin, and say that you would rather be on the same side`, () => { // prettier-ignore
        this.said = [E.joins(bag, JOIN) ? { text: `${name} comes back with an empty hand and a message. “${b.name} says: two can hear more than one. And that you are to leave ${b.name}’s children where they are.”` } : { text: `The coin comes back, every piece of it. “${b.name} says no. ${b.name} was polite about it. I would be careful.”` }]; // prettier-ignore
      }); // prettier-ignore
      if (b.bled) act(`Go to the judge about ${b.name}, and say who has had to pay`, () => {
        const end = E.shows();
        this.said = [{ judge: { text: `The judge writes down the name. “And how do you come to know it?” It is a good question. ${b.name} will be asked others.` }, 'sent away': { text: `By evening somebody else stands at the ruler’s door. ${b.name} has gone home, and there are a good many children with nothing to do.` }, stays: { text: `They hear you out. Then they look at ${b.name}, who is standing at the door, as always, and who goes on standing there. But nobody pays the children any more.` } }[end] ?? { text: 'Nobody will say it aloud.' }]; // prettier-ignore
      }); // prettier-ignore
    }
  }
  #pay(c, who, name, E, act, l) {
    const { bag } = this.g.st,
      mine = E.mine(),
      e = E.s.pay[who],
      others = E.others(who),
      now = () => mine.includes(who),
      done = n => (this.said = [{ text: n ? (n === 1 ? `${name} bites on the coin. “What do you want to know?” Nothing yet. They are to keep their ears open. “They do not shut,” says ${name}.` : `There are ${n} of them round you, and then there are none. It was very quiet. That is what you are paying for.`) : 'They look at your hand, and then at you.', small: n ? 'They go on while you are away. If nobody pays them they go to somebody who does.' : undefined }]); // prettier-ignore
    l.push({ text: `“${cap(coins(WAGE))} for a week, each. Then you hear what I hear.”`, small: now() ? `${name} is paid for ${many(max(0, e.until - E.day), 'more day', 'more days')}.` : undefined }); // prettier-ignore
    for (const w of [1, 4]) if (bag.coin >= WAGE * w) act(`${cap(name)} alone, ${w === 1 ? 'a week' : 'four weeks'}, ${coins(WAGE * w)}`, () => done(E.hires(who, bag, { weeks: w }))); // prettier-ignore
    if (others.length && bag.coin >= WAGE * (others.length + 1)) act(`${cap(name)} and those who sleep where ${name} sleeps, ${others.length + 1} of them, a week, ${coins(WAGE * (others.length + 1))}`, () => done(E.hires(who, bag, { all: true }))); // prettier-ignore
    if (mine.length > 1) {
      for (const w of [1, 4]) {
        const n = WAGE * w * mine.length;
        if (bag.coin >= n) act(`All ${mine.length} who listen for you, ${w === 1 ? 'another week' : 'four weeks'}, ${coins(n)}`, () => { // prettier-ignore
          for (const p of mine) E.hires(p, bag, { weeks: w });
          this.said = [{ text: `You count it into ${name}’s hat. ${name} counts it again, aloud, so that the others hear it.` }]; // prettier-ignore
        }); // prettier-ignore
      }
    }
    const k = E.orphans.length;
    if (now() && k && bag.coin >= WAGE) act(`Ask ${name} to fetch some of those from the house with the beds to the window`, () => { // prettier-ignore
      const n = E.fetches(bag);
      this.said = [{ text: n ? `It is a small window, and ${n === 1 ? 'one of them comes' : `${n} of them come`} out of it like peas. They have to be back before they are counted. ${cap(coins(WAGE * n))}.` : 'Nobody comes. They are being counted.' }]; // prettier-ignore
    }); // prettier-ignore
    if (now()) act('Say that it is enough, and that they need not listen any more', () => {
      E.letsGo(who);
      this.said = [{ text: '“Well,” they say. “I shall hear it all the same. I just shall not tell you.”' }];
    }); // prettier-ignore
  }
  #other(c, who, name, act, l) {
    const E = c.thousand.ears,
      b = E.s.boss,
      { bag } = this.g.st;
    if (!b) return;
    if (E.likes(who) > 0.1 && !b.seen)
      act('Ask who that is', () => {
        b.seen = 1;
        this.said = [{ text: `${name} says it to the wall, very quietly. “${b.name}.” ${b.k === 'grown' ? 'It is somebody who slept behind the same ovens, once.' : 'It is somebody who stands at the ruler’s door all day, and hears only half of it there.'}` }]; // prettier-ignore
      });
    else if (b.seen) l.push({ text: '', small: `It is ${b.name}.` });
    if (!b.with && bag.coin >= 2 * WAGE && E.likes(who) > 0)
      act(`Pay twice as much, ${coins(2 * WAGE)}`, () => {
        this.said = [{ text: E.turns(who, bag) ? `${name} thinks about it for as long as it takes to put the coin away. “I can listen for you just as well. It is the same ears.”` : 'They shake their head.' }]; // prettier-ignore
      });
  }
  // What somebody knows about whoever plays, and what it costs that nobody else does.
  #note(E, bag, act, l) {
    const { note, boss } = E.s;
    if (!note) return (this.goes(null)(), l);
    l.push({ text: `It is a bit of paper, folded until it would not fold any more. “It was you who had ${note.what === 'coin' ? 'that coin' : note.what}. Nobody has asked me. ${cap(coins(note.n))}, and nobody will have to.”`, small: boss.seen ? `There is no name on it. It is ${boss.name}’s paper.` : 'There is no name on it.' }); // prettier-ignore
    if (bag.coin >= note.n)
      act(`Put ${coins(note.n)} into the hand`, () => {
        E.answers(true, bag);
        this.said = [{ text: 'The hand shuts, and goes away with everything that belongs to it. Nothing more is heard of that.' }]; // prettier-ignore
      });
    act('Give the paper back', () => {
      E.answers(false, bag);
      this.said = [{ text: '“Are you sure? I only carry it.” They wait a little. Then they go, and not slowly.', small: 'Whoever wrote it will go to the judge.' }]; // prettier-ignore
    });
    return l;
  }

  // ---------------------------------------------------------------- what they have found out
  #hears(c) {
    const { g } = this,
      { day } = c.thousand.ears,
      l = c.thousand.ears.tells(g.st.bag);
    this.view = 'heard';
    this.said = l.map(o => {
      const ago = day - o.day,
        [text, small] = this.words(c, o);
      if (o.k === 'hand' && this.waifs.kept.lost) this.waifs.kept.lost.knows = 1;
      if (o.k === 'thief') this.waifs.kept.knows = [...this.knows.filter(k => k.c !== o.c), { city: c.name, c: o.c, who: o.who, of: o.of, lost: o.lost, what: o.what, n: o.worth }].slice(-5); // prettier-ignore
      return { text, small: [`${o.from ? `From ${o.from}, by ` : ''}${o.name}${ago > 1 ? `, ${many(ago, 'day')} ago` : ''}.`, small].filter(Boolean).join(' ') }; // prettier-ignore
    });
  }
  // One thing, as a child says it: [what, what there is to add].
  words(c, o) {
    const post = o.post && POSTS[o.post].title,
      place = id => c.trade.node[id]?.name ?? 'somewhere';
    switch (o.k) {
      case 'none':
        return [{ door: '“They talked about the weather. For two days.”', thefts: '“Nobody has taken anything. Or nobody says so, which is the same from where I sit.”', loft: '“There was no letter. There was a pigeon, and it looked at me.”', follow: '“They were gone. I looked behind everything.”', pick: '“There was a hole in that pocket, and nothing round it.”', house: '“There was nothing that I could carry.”' }[o.do] ?? '“There was nothing in it.”']; // prettier-ignore
      case 'hand':
        return [
          `“It was ${o.who}. I did not say so. ${o.who} is quicker than I am, so I did not say so at all.”`,
        ];
      case 'thief':
        return [`“It was ${o.who} who had ${o.what === 'coin' ? `${coins(max(1, floor(o.worth)))} of ${o.lost}’s` : `${o.what} of ${o.lost}’s`}. ${o.lost} does not know it. ${o.lost} looks at everybody.”`, 'One could let either of them know.']; // prettier-ignore
      case 'takes':
        return [`“I was behind the curtain. ${o.who}, the ${post}, has two books. In the one that nobody is shown it is ${o.n} more.”`, 'The judge would like to hear it, or whoever rules. So would they.']; // prettier-ignore
      case 'clean':
        return [`“${o.who} sits there and does the work. I have never been so bored. There was a mouse.”`];
      case 'plots':
        return [`“They sent everybody out, and did not send me, because they did not see me. ${o.who} asked the others what they would do if there were no ${o.on ?? 'ruler'} any more. Nobody said anything for a long time. Then somebody said: when?”`]; // prettier-ignore
      case 'letter': {
        const name = id => place(id);
        return [`“There was one for ${name(o.l.to)}. I cannot read, but I can remember what it looks like.” They draw it on the ground for you with a finger, and it is nearly all there. ${spoken(o.l, name, c.trade) ?? ''}`, o.says ? `But that is not what the bird was given. What it carries says: ${spoken({ ...o.l, says: o.says }, name, c.trade)}` : o.held ? 'It was lying under the corn, and no bird has had it.' : o.sold ? 'Somebody had opened the wax before, and warmed it shut again.' : undefined]; // prettier-ignore
      }
      case 'life':
        return [
          `“${o.who}. ${o.l
            .map(f => LIFE[f.f](f))
            .filter(Boolean)
            .join(' ')}”`,
        ];
      case 'coin':
        return [
          `${o.got ? `They put ${coins(o.got)} into your hand, and do not say how much there was.` : 'The hand they hold out is empty. There were some who had not eaten.'} “That was ${o.who}’s.”`, // prettier-ignore
          o.all ? 'It was everything that fitted through the window.' : undefined,
        ];
      case 'paid':
        return [`“I said it to ${o.who}, just as you said it. ${o.who} sat down. Then ${o.who} got up and fetched it.” ${o.got ? `There ${o.got === 1 ? 'is a coin' : `are ${o.got} coins`} for you.` : 'There is nothing left of it.'}`]; // prettier-ignore
      case 'poor':
        return [`“${o.who} turned the purse over for me. There was a button in it. I said that you would understand.”`]; // prettier-ignore
      case 'went':
        return [`“${o.who} listened to all of it, and put on a hat, and went straight to the judge.”`, 'About you.']; // prettier-ignore
      case 'sung':
        return [`“Everybody can sing it now. ${o.who} shut the window, and then we stood under the other one.”`, END[o.end]]; // prettier-ignore
      case 'chaff':
        return ['“You are at the tannery, and on a cart, and you have drowned. They are looking for you in all three.”', 'The guards are not so sure any more whom they want.']; // prettier-ignore
      case 'caught':
        return [`“They have got ${o.who}${o.of ? `, at ${o.of}’s` : ''}.${o.judge ? ` ${o.who} has to go before the judge.` : ` They boxed ${o.who}’s ears and put ${o.who} out.`}”`, o.says ? `${o.who} has told them who it was for.` : `${o.who} has not said who it was for.`]; // prettier-ignore
      case 'left':
        return ['“Some of us do not listen for you any more. Nobody came with the coin, and one has to eat on all the days.”']; // prettier-ignore
      case 'boss':
        return [`“You are not the only one, did you know that? There is somebody else who pays. ${o.who}. They ask about you as well.”`]; // prettier-ignore
      case 'turned':
        return [`“I do not like to say it. ${o.who} has coin from two people, and you are only one of them.”`, `What ${o.who} brings you is what somebody else wants you to hear.`]; // prettier-ignore
    }
    return [o.k];
  }
  // For the page of what one has.
  holds() {
    return this.g.cities
      .filter(c => c.thousand?.s.ears)
      .flatMap(c => {
        const E = c.thousand.ears,
          l = E.mine();
        if (!l.length) return [];
        const days = Math.min(...l.map(p => E.s.pay[p].until)) - E.day;
        return [{ text: `${cap(many(l.length, 'child', 'children'))} in ${c.title} ${l.length === 1 ? 'listens' : 'listen'} for you.`, small: `${days > 0 ? `They are paid for ${many(days, 'more day', 'more days')}` : 'They are waiting to be paid'}${E.waiting ? ', and there is something to tell' : ''}. A week is ${WEEK} days.` }]; // prettier-ignore
      });
  }
}
const SENT = {
    purse: n => `${n} does not ask what it looked like. “I know all the purses.”`,
    thefts: n => `${n} sits down again exactly where they sat before. It seems that this is how it is done.`,
    follow: n => `${n} does not look that way at all, and is gone that way.`,
    door: n => `“Which curtain?” says ${n}. Any curtain. “They are all dusty. If I sneeze it costs more.”`,
    loft: n => `${n} looks up at the loft, and counts the rungs.`,
    pick: n => `${n} wipes both hands on their shirt. “Do not stand there when it happens. You have a face.”`,
    house: n => `${n} breathes out, all of it, to see how narrow they are.`,
    squeeze: n => `${n} says it after you, twice, until it is right.`,
    sing: () => 'Four of them put their heads together. There is some quarrelling about what rhymes with it.',
    empty: () => 'The smallest is to go in first. The smallest has always gone in first, and says so.',
    chaff: () => 'They share out the city between them. Somebody wants to be the one who has seen you dead.',
  },
  LIFE = {
    home: o => (o.n === null ? '' : o.n ? `There are ${o.n + 1} of them in there, and one pot.` : 'Lives alone, and talks.'), // prettier-ignore
    coin: o => (o.n < 1 ? 'Has nothing. I nearly gave them something.' : o.n < 6 ? 'Counts it in the evening, and it does not take long.' : `Has ${o.n} in coin, near enough, and looks at the place where it is whenever somebody knocks.`), // prettier-ignore
    took: o =>
      `And it is ${o.who}’s, some of it: ${o.what === 'coin' ? 'there was a purse' : o.what}. Nobody knows that.`,
    not: o => `Goes round by the other street so as not to meet ${o.who}.`,
    likes: o => `Is quite different when ${o.who} is there.`,
    you: () => 'Said something about you, and then spat.',
  };
