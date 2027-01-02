// What the people of the street say, and what there is to read about them: only what is so, taken from rules.js. Whoever sits by the wall can say why.
import { says } from 'base/ordinary.js';
import { hash } from 'base/random.js';
import { tells } from 'base/dwelt.js';
import { OVER } from '../wordof.js';
import { RANKS, WEEK, BELL, SHUT, COUNT } from './rules.js';

const FELL = {
    'lost the house': (n, w) => `${{ fire: 'It burned. We got out with what we had on.', money: `${n('to')} wanted a better house where ours stood.`, 'worn out': 'They took the house down over our heads. It leaned too much, they said.' }[w.what] ?? 'The house we lived in is gone.'} There was no other we could pay for.`,
    'put out': (n, w) => `I had a door on this street. ${n('by')} wanted ${Math.round(w.n / 7)} weeks of rent, and I did not have one.`,
    'left here': () => 'Somebody brought me as far as this, and then there was nobody beside me. I do not even know which way we came in.',
    'walked out of there': () => 'I was told there was a bed. There was a bed. I said no, and nobody held me, and here I am. I know who had the coin for it.',
    'sold their door': (n, w) => `I sold my own door to ${n('to')}. Then I paid rent for it.`,
  },
  SELLS = {
    greens: 'Greens! They came through the gate this morning on somebody’s back, and that is why they cost what they cost.',
    cheese: 'Cheese from the hills. I may not buy it before the bell, and after the bell there is none. So do not ask.',
    fish: 'Fish! Yesterday’s is the cheap one. You will find me honest about it.',
    eggs: 'Eggs. I carry each of them up here as if it were somebody’s child.',
  },
  WHY = {
    hurt: (n, w) => `It began with ${w.what === 'grain' ? 'a sack of grain' : `a load of ${w.what}`}. Something in my back went, right there on the ramp.`,
    'fell ill': () => 'It began with the fever. You do not earn lying down.',
    died: (n, w) => `It began when ${w.name} died. ${w.name} earned the bread.`,
    struck: (n, w) => (w.by === 'you' ? 'It began the day you knocked me down.' : 'It began with a blow on the head.'),
    lent: n => `It began with ten pence from ${n('by')}. It is never ten pence that you give back.`,
    'sold their door': n => `Before that I sold ${n('to')} my own door.`,
  },
  FROM = {
    'no land': 'There was land for one of us, and I have a brother.',
    work: 'They said there was always work here. There is. It is just never mine.',
    hunger: 'The store was empty by midwinter. We walked.',
    kin: 'I had a cousin here. I never found the house.',
  },
  LOAD = { grain: 'Grain', wood: 'Firewood', yarn: 'Yarn', leather: 'Hides', clay: 'Clay', tallow: 'Tallow', staves: 'Staves' },
  ASKED = {
    rent: 'That nobody is put out for three weeks.',
    gutter: 'Two pence a door, for the gutter.',
    watch: 'A penny a door, for more guards at night.',
    bread: 'That they open the store.',
    lantern: 'That the red lantern comes down.',
  },
  DONE = {
    rent: 'Nobody is put out now, for three weeks. Then we will see.',
    gutter: 'We all pay, and one can cross the lane again in shoes.',
    watch: 'There are more of them about at night now. I sleep better, and I pay for it.',
    bread: 'They opened the store. It was three loaves each. I had forgotten the smell.',
    lantern: 'The red lantern had to come down. Those who shouted for it loudest knew the way best.',
  },
  CALL = { landlord: 'who has houses to let', reckoner: 'the reckoner', baker: 'the baker', guard: 'of the guard', porter: 'a porter', hawker: 'who sells bread in the street', labourer: 'who works by the day', raker: 'the raker', spinner: 'who spins', bawd: 'who keeps the red lantern', weaver: 'the weaver', cobbler: 'the cobbler', potter: 'the potter', chandler: 'the candle maker', cooper: 'the cooper' }; // prettier-ignore

// What one takes in one's hand there, and what one learns first.
const HOLD = { weaver: 'a shuttle', cobbler: 'an awl', potter: 'wet clay', chandler: 'a wick', cooper: 'a drawknife', baker: 'a peel', reckoner: 'a pen' }, // prettier-ignore
  LEARN = {
    weaver: 'You find the one wrong thread, and then you take out everything that came after it.',
    cobbler: 'A left one and a right one. It sounds easy until you have made two left ones.',
    potter: 'If there is air in the clay it bursts, and takes the one beside it along.',
    chandler: 'You dip it, you wait, you dip it. I dream of it. Everything smells of sheep.',
    cooper: 'It holds water or it does not. There is no saying that it nearly does.',
    baker: 'I get up when the watch goes by for the second time. They laugh at me. I laugh when it rains.',
    reckoner: 'I write down what others owe. It is odd how friendly they are to me since.',
  };

export class Said {
  constructor(street) {
    this.street = street;
  }
  name(id) {
    const { s } = this.street;
    return id === 'you'
      ? 'you'
      : (s.people[id]?.name ??
          s.log.find(e => e.kind === 'died' && e.who === id)?.name ??
          'somebody who has gone');
  }
  call(h) {
    return CALL[h.trade];
  }
  tale(e, map) {
    return map[e?.kind]?.(k => this.name(e[k]), e);
  }
  // Why somebody has no door, in one or two sentences.
  fell(h) {
    const { street } = this,
      e = street.event(h.fell),
      why = e?.why.map(i => street.event(i)).find(w => w && WHY[w.kind]);
    return [e && this.tale(e, FELL), why && this.tale(why, WHY)].filter(Boolean);
  }
  // Somebody who is learning. They say how it is with the master when the master is not listening, and that is never quite loud.
  learns(p, h) {
    const { street } = this,
      { learn } = street,
      m = street.head(h),
      f = learn.feels(p, m),
      n = learn.skill(p, h.trade),
      hit = street.event(p.learns.why),
      home = street.s.houses[p.learns.from],
      l = [];
    if (p.learns.done) {
      l.push(
        `I know the trade now. ${Math.floor(p.learns.saves ?? 0)} pence put by, and I am waiting for a door.`,
      );
      if (!street.empty().length) l.push('There is not one house empty on this street. Somebody would have to move, or worse.'); // prettier-ignore
      l.push(f < -0.1 ? `The day I have my own door I will never say ${m.name}’s name again.` : `${m.name} pays me now. It is odd, to be paid by the one who taught you to hold ${HOLD[h.trade] ?? 'your tongue'}.`); // prettier-ignore
      return l;
    }
    if (hit && street.s.d - hit.day < 12) l.push('It is nothing. I walked into the door.', `I spoiled one. Only one. ${m.name} does not count like that.`); // prettier-ignore
    if (f < -0.25) l.push('Do not tell anybody that I asked, but how far is it to the next city?');
    else if (f > 0.2) l.push(`${m.name} showed me again, and did not even sigh.`);
    l.push(n < 0.25 ? 'I sweep. I carry. I watch. Mostly I sweep.' : n < 0.6 ? 'Last year I was not allowed to touch it. Now I am not allowed to stop.' : 'That one there is mine. Nobody can tell. I can tell.'); // prettier-ignore
    if (LEARN[h.trade]) l.push(LEARN[h.trade]);
    if (home)
      l.push(home.home === null ? 'My people have no door any more. I give them my crust when nobody looks.' : `My people live just over there. I see ${street.head(home).name} go by. We nod.`); // prettier-ignore
    else if (p.learns.place) l.push(`I am from ${p.learns.place}. I walked here by myself.`);
    else l.push('There is nobody I could go home to. So I had better learn this.');
    return l;
  }
  // What there is to say in a house where somebody learns, or from which a child has gone to learn.
  house(h) {
    const { street } = this,
      { s } = street,
      l = [],
      [q] = street.learn.of(h);
    if (q && !q.learns.done) {
      const f = street.learn.feels(street.head(h), q),
        good = street.learn.skill(q, h.trade);
      l.push(f > 0.15 ? `${q.name} has better hands than I had. I have not said so.` : good < 0.3 ? `${q.name} spoils more than they make. I did too, they say.` : `${q.name} is learning it. One day I will be in the way.`); // prettier-ignore
    }
    const c = Object.values(s.people).find(p => p.learns?.from === h.id && !p.learns.done);
    if (c)
      l.push(`Our ${c.name} is learning with ${street.head(street.of(c)).name}. It is quieter at table.`);
    if (h.home !== null) l.push(...tells(street.past(h.home), h.folk.some(i => street.age(s.people[i]) < 14)).slice(0, 2)); // prettier-ignore
    return l;
  }
  // What they have to say about what was stolen: whoever lost it, whoever stood before the judge, and the others, who heard of it.
  stolen(p, h) {
    const { street } = this,
      { s } = street,
      l = [],
      late = kind => s.log.findLast(e => e.kind === kind && s.d - e.day < 20),
      mine = kind =>
        s.log.findLast(e => e.kind === kind && s.d - e.day < 24 && s.people[e.by]?.home === h.id),
      it = w => (w === 'bread' ? 'bread' : 'coin'),
      over = e => OVER[e.over] ?? `some ${it(e.of)}`,
      lost = mine('something is missing'),
      went = mine('went to the judge'),
      j = late('judged'),
      own = late('owned up');
    if (p.shamed && s.d - p.shamed < 30) return ['Yes. It is me. You can stop looking now.', 'You learn a great deal about people, standing in the square. They all have the same shoes.']; // prettier-ignore
    if (went) l.push(`I went to the judge about ${this.name(went.to)}. One does not like to. One does it.`);
    else if (lost) l.push(`Somebody has been in our house. ${it(lost.what) === 'bread' ? 'They took bread. Who takes bread?' : `${Math.round(lost.n)} pence gone, and the door was shut.`} I look at everybody now.`); // prettier-ignore
    if (j && j.to === p.id) l.push(j.what === 'cleared' ? 'They had me before the judge for something I never did. I was let go. People still move their purse when I sit down.' : 'I have paid for it. Ask the judge, if you must.'); // prettier-ignore
    else if (j?.to === 'you') l.push(j.what === 'cleared' ? 'They let you go. That does not mean that everybody believes it.' : `You stood before ${j.by}. I would keep my purse in my hand, if I were talking to you. I am talking to you.`); // prettier-ignore
    else if (j) l.push({ cleared: `${j.by} let ${j.name} go. ${j.over ? 'Half of the street would have bet on something else.' : 'Somebody took it, though. Somebody who is standing here somewhere.'}`, warned: `${j.name} was before ${j.by} over ${over(j)}. ${j.over ? '' : 'Gave it back. '}That is all it was, this time.`, fined: `${j.by} made ${j.name} pay, and more than it was worth.`, shamed: `They stood ${j.name} in the square until noon, for ${over(j)}. I went to look. I wish I had not.`, banished: `${j.name} has been sent out of the city. ${j.by} did not even look up.` }[j.what]); // prettier-ignore
    if (own && own.by !== p.id) l.push(`It was never ${this.name(own.to)}. ${this.name(own.by)} went to the judge and said so. I could not have done that.`); // prettier-ignore
    return l.filter(Boolean);
  }
  // now: { u } the hour, what: what they are at (the last entry of their stretch), n: how often they have been spoken to
  line(id, n, { u, what = {}, liked = 0 }) {
    const { street } = this,
      { s } = street,
      p = s.people[id],
      h = p && street.of(p);
    if (!h) return null;
    const rank = street.rank(h),
      age = street.age(p),
      any = l => l[Math.floor(hash(id, n, 961) * l.length)],
      l = [],
      own = h.home !== null && s.houses[s.doors[h.home]],
      lord = own && street.head(own);
    if (p.held) return 'Keep away from me.';
    if (h.likes.you < -0.3) return any(['I know who you are. Go on walking.', 'Not with you.']);
    if (p.learns) return any(this.learns(p, h));
    if (age < 14) {
      if (street.foul > 0.6) l.push('The stream goes all the way to the gate now. I sent a boat.');
      if (h.hungry > 1) l.push('Is that bread? Do you have bread?');
      if (Object.keys(s.stalls).length)
        l.push('If you help them pack up they sometimes give you what fell off.');
      l.push('The one everybody steps aside for never looks down. We put things in the way.', 'I am not supposed to go past the baker’s.', `When I am big I will be ${['a guard', 'the reckoner', 'a porter, but a strong one'][id % 3]}.`); // prettier-ignore
      return any(l);
    }
    if (h.home === null) {
      const why = this.fell(h);
      if (n < why.length) return why[n];
      if (liked > 0.2) l.push('It was you who gave us something. I had not forgotten.');
      l.push(FROM[street.event(h.came)?.because] ?? 'I am not from here.');
      if (h.coin >= 1)
        l.push(`I have ${Math.floor(h.coin)} pence. With twenty-four somebody would let us a room.`);
      l.push('They step round one. They do not look, but they always know exactly where one is.');
      if (street.houses.some(q => q.home === null && q !== h))
        l.push('There is a place by the gate where the wind does not come. The watch lets us be, mostly.');
      if (what?.begs) l.push('The ones who give are never the ones you would think.');
      return any(l);
    }
    if (s.trays[id]) return s.trays[id].n > 2 ? any([`Bread! This morning’s bread! ${s.trays[id].n} left.`, 'I pay for what I do not bring back. So buy something.']) : 'Sold out. Ask at the oven.'; // prettier-ignore
    if (street.bawdy.works(id) || street.bawdy.is(h)) {
      const t = what?.calls || n % 2 === 0 ? street.bawdy.calls(p, n) : null;
      if (t) return t;
    }
    const o = s.orders.find(o => o.id === s.loads[id]);
    if (o) {
      const to = s.houses[o.to];
      return any([
        `Mind your back! ${LOAD[o.what]}, for ${street.head(to)?.name}.`,
        `Cannot stop. If I put this down I will not get it up again.`,
      ]);
    }
    if (what?.light) return u > BELL || u < 0.1 ? any(['The bell has gone. Have you somewhere to be?', 'It is mostly cats.', 'You would not believe what people do at night, when they think it is dark.']) : null; // prettier-ignore
    // what they are at, and why
    const why = n === 0 && what?.task && !what.sells && !(s.shut && hash(id, 7, 961) < 0.4) && says(what);
    if (why) return why;
    if (s.shut && n === 0) return { muster: 'No stalls today. They want the street clear for the men.', mourning: 'Shutters down, all day. Somebody has died up there.', sickness: 'Do not stand so near. There is fever in half the houses.', graves: 'We buried too many this week. Nobody has the heart to sell anything.' }[s.shut] ?? 'The street is closed today.'; // prettier-ignore
    const stall = Object.values(s.stalls).find(t => t.h === h.id);
    if (stall && what?.sells) {
      l.push(SELLS[stall.ware] ?? 'Made behind that door there. I can show you the marks on my hands.');
      if (stall.n < 4) l.push('That is nearly all of it. You should have got up earlier.');
      if (s.count && u < 0.42) return 'I know what day it is. If you see the reckoner, cough.';
      return any(l);
    }
    // what is going on
    if (s.count && u < 0.42)
      l.push(
        h.coin < 2
          ? 'Is the reckoner past our door yet? No. I am not in. You have not seen me.'
          : 'Counting day. No stalls until the reckoner is through.',
      );
    if (street.foul > 0.7)
      l.push(
        'Step over it, not in it. It has not been raked for days.',
        s.chest < 4
          ? 'Smell that? There is nothing in the chest to pay a raker with.'
          : 'You stop smelling it after a year. They say.',
      );
    if (h.over) l.push('The pit is full. More than full. The raker says one night this week.');
    else if (h.pit > 0)
      l.push('We have a pit, and somebody who comes for it at night. One does not talk about it.');
    if (h.trade === 'raker')
      l.push(
        'The fine houses pay me a penny to come before it is light, so that nobody sees what they have in common with the rest.',
      );
    if (s.lost) l.push('A sack went over in the street this morning. There will be less bread.');
    if (h.late) l.push(`${lord.name} has been waiting ${h.late === 1 ? 'a week' : `${h.late} weeks`} for the rent. ${lord.kind > 0.5 ? 'And asks so politely.' : 'I hear every step on the stairs.'}`); // prettier-ignore
    if (h.hungry > 1) l.push('We have had better weeks. Water is good, if you boil it with an onion.');
    const d = s.debts.find(d => d.owes === h.id),
      c = s.debts.find(d => d.owed === h.id);
    if (d)
      l.push(
        `I owe ${street.head(s.houses[d.owed])?.name} ${Math.ceil(d.n)} pence, so I say good morning first.`,
      );
    if (c && rank !== 'seat')
      l.push(
        `${street.head(s.houses[c.owes])?.name} owes me ${Math.ceil(c.n)} pence. You would think that made me the happier one.`,
      );
    l.push(...street.barber.says(p, h), ...this.house(h), ...this.stolen(p, h), ...street.bawdy.says(p));
    l.push(...(street.stories?.says(p.id) ?? []));
    // what they are
    if (h.trade === 'baker')
      l.push(
        s.shop.open && s.shop.loaves > 0 ? `${s.shop.loaves} left. When they are gone they are gone.` : u < SHUT && u > 0.13 ? 'Sold out. I bake what I am brought, and no more.' : 'The oven is lit when you are all still snoring.',
        s.shop.sacks > 2 ? `${s.shop.sacks} sacks in the back. I sleep well with ${s.shop.sacks} sacks in the back.` : 'I have hardly a sack left. If the porters do not come, nobody eats.',
        s.shop.price > 1.2 ? 'Yes, it costs more. So does the grain. Shout at the granary.' : 'A penny a loaf. It was a penny a loaf for my mother.',
      ); // prettier-ignore
    else if (h.trade === 'porter' || h.trade === 'labourer')
      l.push(...(h.turned ? [`I was ${CALL[street.event(h.turned)?.what] ?? 'something else'} once. Nobody needs another one.`] : []), 'One stands by the gate at first light and tries to look strong.', 'Two pence a sack. Down there it is a sack, up here it is two sacks.', 'They took the one with the hammer today. I should buy a hammer.'); // prettier-ignore
    else if (h.trade === 'guard')
      l.push(
        'By day I look at strangers, by night at cats.',
        'I live here. People forget that when they see the spear.',
      );
    else if (h.trade === 'raker')
      l.push('Everybody holds their nose and nobody holds a rake.', `There are ${Math.round(s.chest)} pence in the street’s chest. I am the one who keeps count.`); // prettier-ignore
    else if (h.trade === 'reckoner')
      l.push('One penny in two is for the wall. Nobody ever asks about the other one.', 'People are so often out, on the day I come.'); // prettier-ignore
    else if (h.trade === 'landlord')
      l.push(`${street.owns(h).length} doors on this street are mine. People think that is all roof and no leaks.`, 'They step aside for me. I have never asked them to.'); // prettier-ignore
    else if (h.stuff <= 0 && h.trade !== 'spinner' && h.trade !== 'hawker')
      l.push('I am out of everything. I have asked for more. One waits.');
    if (rank === 'key') l.push('This door is mine. Nobody can put me out of it but me.');
    if (rank === 'tenant' && lord)
      l.push(`The house is ${lord.name}’s. The nails I put in it are ${lord.name}’s now, too.`);
    const e = [...s.log].reverse().find(e => ['put out', 'lost the house', 'bought their door', 'has a door again', 'died', 'sold their door', 'fined', 'went away', 'took other work', 'ran away', 'ran home', 'opened their own door', 'took over the workshop', 'shut the workshop', 'took the trade along', 'sealed', 'inherited', 'opened it again', 'left here', 'brought here', 'walked out of there'].includes(e.kind) && s.d - e.day < 24 && e.by !== p.id && e.to !== p.id); // prettier-ignore
    if (e) l.push({ 'left here': `There is a new one by the wall, ${this.name(e.by)}. Somebody brought them in through the gate and went on alone.`, 'brought here': `${this.name(e.by)} is new here. Somebody brought them, and asked from door to door until there was a bed.`, 'walked out of there': `They wanted to sell ${this.name(e.by)} at the red lantern. ${this.name(e.by)} walked straight out again, past all of us.`, sealed: `There is a seal on ${e.name}’s door. Everything is still in there. If nobody comes who is family, the ruler has it.`, inherited: `${e.name} had family after all. ${this.name(e.by)} came with a letter, and has the key now.`, 'opened it again': `${this.name(e.by)} has ${e.name}’s old place. It went to the ruler first, naturally, with whatever was in the box.`, 'lost the house': `${this.name(e.by)}’s house is gone. ${e.what === 'fire' ? 'One hearth, and half the lane carried buckets.' : 'One day there is a wall there and one day there is not.'}`, 'put out': `${this.name(e.to)} has been put out. ${this.name(e.by)} had the door off the hinges by noon.`, 'bought their door': `${this.name(e.by)} has a door of their own now. We are very happy for them. Very.`, 'has a door again': `${this.name(e.by)} has a room again, after all that.`, died: `${this.name(e.who)} died. ${e.what === 'illness' ? 'It was the fever.' : e.what === 'a wound' ? 'It was not even the cut. It was what came after.' : 'Just like that.'}`, 'sold their door': `${this.name(e.by)} sold the house and still lives in it. As a tenant!`, fined: `They took ${this.name(e.by)}’s stall away, for a table with a cloth on it.`, 'went away': `${e.name ?? 'Somebody'} has gone, with the whole family. There was nothing to do here that anybody pays for.`, 'took other work': `${this.name(e.by)} carries stones at the wall now. The old work did not feed them.` , 'ran away': `${this.name(e.to)}’s ${e.name} is gone, in the middle of the night. Nobody asks why. Everybody looks at ${this.name(e.to)}.`, 'ran home': `${this.name(e.by)} has run home from learning. ${this.name(e.to)} opened the door and said nothing.`, 'opened their own door': `${this.name(e.by)} has a door of their own now, and does what ${this.name(e.to)} does, one street end further.`, 'took over the workshop': ({ child: `${this.name(e.by)} has ${e.name}’s bench now. Same hands, if you ask me. Same temper too.`, spouse: `${this.name(e.by)} keeps the shop alone now. They say it was ${this.name(e.by)} who did the sums all along.`, kin: `${this.name(e.by)} has the shop now. It stays in the family, whatever the family says.` }[e.as] ?? `${this.name(e.by)} came to sweep there once. Now it is their name on the door.`) + (e.early ? ' It is too early for it, if you ask me. But who else was there?' : ''), 'shut the workshop': `${e.name}’s shop is shut. ${e.for === 'nobody could' ? 'Nobody in that house ever learned how it is done.' : 'They could have gone on with it. They did not want to.'}`, 'took the trade along': `${e.name} has gone to look for a place where there is no ${e.what} yet.` }[e.kind]); // prettier-ignore
    l.push(...this.#papers(p, h));
    if (!l.length)
      l.push(
        'One gets by.',
        'It is a loud street. You stop hearing it.',
        'You learn who everybody is by what they carry.',
      );
    return any(l);
  }
  // What was decided, what is written down, who is locked up, and letters (offices.js, base/mail.js).
  #papers(p, h) {
    const { street } = this,
      { s } = street,
      l = [],
      late = (kind, days, test = () => true) =>
        s.log.findLast(e => e.kind === kind && s.d - e.day < days && test(e)),
      n = i => this.name(i),
      m = s.offices?.matter,
      home = i => s.people[i]?.home === h.id;
    if (m) l.push(m.by === p.id ? `I have said it, and now it has to be asked. ${ASKED[m.what]} In the hall, in front of everybody.` : `${n(m.by)} wants us in the hall. ${ASKED[m.what]}`); // prettier-ignore
    const d = late('decided', 14) ?? late('decided against', 14);
    if (d) l.push(`${d.n} for it and ${d.of} against. ${d.kind === 'decided' ? DONE[d.what] : 'So everything stays as it is. It is good at that.'}`); // prettier-ignore
    if (d?.bought && d.by === p.id) l.push('There were hands down that I had counted as up. And the baker says somebody paid with new coin.'); // prettier-ignore
    const j = late('locked up', 12, e => s.people[e.by]?.jail);
    if (j) l.push(home(j.by) ? `${n(j.by)} is behind the court, until the judge has time. I bring the bread there. They look into the bread.` : `They have ${n(j.by)} behind the court until the day. ${n(j.by)}’s people walk there every morning with something in a cloth.`); // prettier-ignore
    const w = late('it says otherwise', 40, e => home(e.by) && s.offices?.wrong.some(o => o.e === e.id));
    if (w) l.push({ deed: 'I went to the record house. It says there that my house is not my house. I was born in it.', note: 'It says there that I owe more than I ever had in my hand. It is written down, so it must be so, they say.' }[w.what]); // prettier-ignore
    const f = late('found the copy', 20);
    if (f) l.push(f.to && home(f.to) ? `There was a copy! ${f.name === 'you' ? 'You found it. I have not forgotten.' : `${f.name ?? 'Somebody'} found it.`} I would never have been believed.` : `${f.of} at the record house took coin for ${{ page: 'cutting out a page', note: 'a sum', deed: 'somebody’s house' }[f.what]}. ${n(f.by)}’s coin.`); // prettier-ignore
    const r = late('would not be paid', 20);
    if (r && r.by !== p.id) l.push(`${n(r.by)} wanted to pay ${r.name} for something that is written down, and ${r.name} called the guard.`); // prettier-ignore
    const u = late('spoke up', 20);
    if (u) l.push(u.by === p.id ? 'I had not wanted to say anything. Then I saw them standing there, and it was the wrong one.' : `${n(u.by)} stood up in the middle of it and said who it really was. You could hear the beams.`); // prettier-ignore
    const c = late('a letter came', 30, e => home(e.to));
    if (c) l.push({ sends: `${c.name} has sent something, from ${c.of}. We were not going to ask again.`, cannot: `${c.name} wrote. It took a whole page to say no.`, asks: `${c.name} writes from ${c.of} that they have nothing. As if we were at court here.`, died: `There was a letter from ${c.of}. I would rather there had been none.` }[c.what] ?? `${c.name} has written, from ${c.of}! I have had it read to me three times.`); // prettier-ignore
    const g = !c && late('a letter went', 30, e => home(e.by));
    if (g) l.push(`We have written to ${g.name}, in ${g.of}. ${s.d - g.day > 14 ? 'It has been a long time now. One looks at every cart.' : 'It goes with the next cart.'}`); // prettier-ignore
    return l.filter(Boolean);
  }
  // One line about each household, for the tools and the curious.
  list() {
    const { street } = this;
    return street.houses
      .map(h => ({ rank: street.rank(h), h }))
      .sort((a, b) => RANKS.indexOf(a.rank) - RANKS.indexOf(b.rank) || b.h.coin - a.h.coin)
      .map(({ rank, h }) => `${rank.padEnd(9)} ${street.head(h).name.padEnd(9)} ${CALL[h.trade].padEnd(32)} ${String(Math.round(h.coin)).padStart(5)}p  owes ${Math.round(street.owes(h))}${h.home === null ? '  ' + this.fell(h).join(' ') : ''}`); // prettier-ignore
  }
  today() {
    const { s } = this.street,
      day = ((s.d % WEEK) + WEEK) % WEEK;
    return s.shut ?? (day === COUNT ? 'the wall-penny is counted' : s.market ? 'market' : 'an ordinary day');
  }
}
