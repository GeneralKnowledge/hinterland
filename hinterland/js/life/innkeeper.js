// An innkeeper's life: a house where two roads meet, as base/inns.js has it, and everything that is true of it stays true: how many come by, what is in the casks, who sleeps in the
// barn, who owes whom at dice, what it costs every day. The host is whoever plays. So nobody unbars the door, brews or mends unless they do, and what is in the box under the
// counter is what the house has to live on. Guests are the carts and patrols that really stop and the two dozen who come of an evening (base/tavern.js); credit is given to
// them, and comes back with them, or does not.
//   s.inn   the inn            s.slate  [{ name, n, i: one of the evening, or party: a cart, from: who pays for it, day }]
//   w.own   (base/inns.js) { dear, beer, there, folk }
import { lives } from 'base/livelihood.js';
import { OPEN, SHUT } from 'base/tavern.js';
import { YEAR } from 'base/world.js';
import { D, wind } from '../asking.js';
import { dress } from '../wares.js';
import { Housed, cap, ceil, floor, max, min, n1, round } from './worker.js';

const RENT = 7, // coin a season, to whoever the road belongs to
  OWED = 20,
  STINT = 0.035, // of a day, behind the counter
  HIRE = 1.6, // coin a day, which each of the help costs (base/inns.js)
  BOX = 30, // coin in it when one begins
  WALLS = 200, // for the house itself
  EMPTY = 24, // coin, for a house with the shutters closed
  DEAR = [
    [0.8, 'cheap'],
    [1, 'what it costs everywhere'],
    [1.25, 'dear'],
    [1.5, 'shameless'],
  ],
  one = (l, n) => l[((n % l.length) + l.length) % l.length];

// Not the one where every cart of two cities stops, and not the one where nobody does: one that has to be kept going.
const best = trade => trade.inns.list.filter(i => !i.w.storm && i.w.seen > 0.5).sort((a, b) => Math.abs(a.w.seen - 1.2) - Math.abs(b.w.seen - 1.2))[0]; // prettier-ignore

export class Innkeeper extends Housed {
  static id = 'innkeeper';
  static title = 'An innkeeper';
  static about =
    'A house where two roads meet, two casks, nine places in the straw, and whoever comes in when it gets dark.';
  static score() {
    return trade => {
      const i = best(trade);
      if (!i || i.w.seen < 0.5) return -1;
      const near = trade.s.gangs.filter(G => D(G, i.at) < 2200).length;
      return (
        1 + min(1.2, 0.5 * i.w.seen) + min(0.6, 0.3 * near) + 0.3 * min(2, i.tavern.s.rivals?.length ?? 0)
      );
    };
  }
  static begin(g) {
    return Innkeeper.#has(g, best(g.roads.trade), g.roads.trade.name('life'), 0.4);
  }
  static #has(g, inn, name, knows) {
    const { trade } = g.roads,
      day = floor(g.date()),
      who = 'innkeeper:you',
      { w } = inn;
    trade.lives.learns(who, 'innkeeper', max(0, knows - (trade.lives.knows(who).innkeeper ?? 0)));
    dress(g.st, 'cloak', 'wool');
    dress(g.st, 'head', 'bare');
    w.host = { name, age: 34, since: day, after: w.host?.name, you: true };
    w.own = { dear: 1, beer: 0.85, there: day, folk: 0, share: 0.75, last: min(w.store.coin, BOX) };
    // what was saved up in there went with whoever had it before
    trade.purses.gives(inn.purse, w.store, -max(0, w.store.coin - BOX));
    w.lean = 0;
    return {
      kind: 'innkeeper',
      name,
      inn: inn.id,
      day,
      slate: [],
      w: lives({ craft: 'innkeeper', who, day, tools: ['pans'] }),
      house: { ...Housed.house(), larder: 2, wood: 3 },
    };
  }
  // A house beside the road that has been given up: who has the coin for it takes the shutters down.
  static joins(g, st) {
    const { trade } = g.roads,
      e = [...trade.inns.all.values()].find(
        e => e.w.shut !== null && e.w.since !== null && D(e.at, st) < (e.at.plan?.R ?? 20) + 4,
      );
    if (!e) return [];
    return [{ d: 2.4, label: `Look at the empty house`, act: () => g.errands.talk(() => ({
      name: e.at.name,
      text: ['The shutters are closed, and somebody has written the day on the door. Inside it smells of beer that was there long ago.', `${trade.nearNode(e.at, q => q.kind !== 'farm').name} would want ${EMPTY} coin for the key. ${e.w.seen > 0.6 ? 'Carts go past again, these days.' : 'Hardly anybody goes past here. That was the trouble with it.'}`],
      replies: st.bag.coin < EMPTY || g.life.now ? [] : [[`Pay ${EMPTY} coin, and open it again`, () => {
        const inn = trade.inns.opens(e.at.id);
        if (!inn) return 'The key does not turn.';
        st.bag.coin -= EMPTY;
        trade.purses.put(inn.purse, EMPTY);
        g.life.takes(Innkeeper.#has(g, inn, trade.name('life'), 0.1));
        return 'The key turns on the third try. There are two people in the yard already, who ask whether you need somebody.';
      }]],
    })) }]; // prettier-ignore
  }
  constructor(g, s) {
    super(g, s);
    this.home = { x: this.inn.at.x, z: this.inn.at.z };
    this.market = this.trade.node[this.inn.purse];
  }
  homely() {
    return 'the house';
  }
  get inn() {
    return this.trade.inns.get(this.s.inn);
  }
  get mine() {
    return this.inn?.w.own;
  }
  get box() {
    return this.inn.w.store;
  }
  // The same house as it is drawn.
  get lodge() {
    return (this.drawn ??= this.g.wayside?.all.find(o => o.at.id === this.s.inn));
  }
  get spots() {
    const { lodge: L, home } = this;
    if (!L) return { counter: home, pans: home, rooms: home };
    const p = ([x, z]) => ({ x, z }),
      { barn, rooms, tavern } = L.of,
      q = rooms.plan.spots.host[0],
      b = barn?.plan.spots.brewer[0];
    return {
      counter: p(L.part(tavern, 3.45, 0.35)),
      pans: p(
        b
          ? L.world(barn, b.x, b.z)
          : L.to(...(L.spots.brewer ? [L.spots.brewer[0].x, L.spots.brewer[0].z] : [2, 2])),
      ),
      rooms: p(L.world(rooms, q.x, q.z)),
    };
  }
  start() {
    const { at } = this.inn,
      { counter } = this.spots;
    return { x: at.x, z: at.z, yaw: Math.atan2(at.x - counter.x, at.z - counter.z), pitch: 0 };
  }
  // Who sleeps or sits here now.
  get guests() {
    return this.trade.s.parties.filter(p => p.inn === this.s.inn);
  }
  opening() {
    const { s, inn, market } = this,
      { w } = inn,
      S = w.store,
      rivals = inn.tavern.s.rivals?.[0],
      bad = this.trade.inns.bad(inn.at);
    return [
      `You are ${s.name}. ${inn.name} is yours, as far as the door, the beds and the debts go.`,
      `${w.seen > 1.4 ? 'A cart or two stops here every day.' : 'A cart stops here on some days, and on the others one looks down the road.'} ${market.name} is ${wind(inn.at, market)} of here.`,
      `In the barn there are ${n1(floor(S.casks), 'cask')}, and grain for ${n1(floor(S.grain / 0.8), 'brew')} more. Nobody brews it but you, and it takes three days.`,
      `${w.help ? `${['', 'One', 'Two', 'Three'][w.help]} ${w.help === 1 ? 'helps' : 'help'}` : 'Nobody helps'} in the house, and ${n1(w.guards.length, 'guard')} ${w.guards.length === 1 ? 'sits' : 'sit'} in the yard. Together they cost ${round(1.4 * w.guards.length + HIRE * w.help)} coin a day, before anybody has drunk anything.`,
      ...(rivals
        ? [
            `${inn.tavern.name(rivals.a)} and ${inn.tavern.name(rivals.b)} both come of an evening, and should not sit at one table.`,
          ]
        : []),
      ...(bad.length ? [`They say the road by ${bad[0]} is bad. Fewer come from there.`] : []),
    ].map(cap);
  }

  // ---------------------------------------------------------------- what one does
  hands(st) {
    const { inn, mine: own, spots } = this,
      l = [];
    if (!inn?.open || !own) return l;
    const h = this.g.date() % 1,
      { w } = inn,
      near = (q, r, d, label, act) => D(q, st) < r && l.push({ d, label, act, stay: true });
    if (own.there < this.day && h < SHUT) near(spots.counter, 2.6, 0.1, 'Open up', () => this.#opens());
    else if (h >= OPEN && h < SHUT && own.there === this.day)
      near(spots.counter, 2.6, 0.15, 'Serve whoever is there', () => this.#serves());
    near(spots.counter, 2.6, 0.5, 'See to the house', () => this.opens());
    if (h > 0.6)
      near(
        spots.rooms,
        3,
        0.4,
        'Lie down',
        () => (this.eatsHere(true), this.g.sleep(true, 'Morning. Somebody is already knocking.')),
      );
    if (w.kept < 0.95) near(spots.rooms, 3, 0.5, 'Sweep, and mend what is broken', () => this.#mends());
    if (w.brew.length < 3) near(spots.pans, 3, 0.5, 'Brew', () => this.#brews());
    return l;
  }
  #opens() {
    if (!this.works('pour', 'pans', { time: 0.012 })) return;
    this.mine.there = this.day;
    this.g.hint(this.inn.w.storm ? 'You push the door open against the snow.' : one(['The bar comes up, the shutters go back, and last night goes out of the door.', 'You open up. There is somebody asleep under the bench who was not there yesterday.', 'You open up. The road is there, with nobody on it yet.'], this.day), 6); // prettier-ignore
  }
  #brews() {
    const S = this.box,
      { w } = this.inn;
    if (S.grain < 0.8)
      return this.g.hint('There is not enough grain for it. It comes by cart, or you fetch it.', 6);
    if (S.wood < 0.3) return this.g.hint('There is no wood under the copper.', 5);
    if (!this.works('pour', 'pans', { time: 0.05 })) return;
    S.grain -= 0.8;
    S.wood -= 0.2;
    w.brew.push(this.day + 3);
    const v = this.good('pans');
    this.mine.beer = round(100 * (0.6 * this.mine.beer + 0.4 * min(1.1, v))) / 100;
    this.learned(2, 'pans');
    this.g.hint(v > 0.95 ? 'It smells as it should. In three days it is beer.' : v > 0.7 ? 'It will be beer in three days. People have drunk worse, and here.' : 'In three days it will be something. You would not ask for a second one.', 7); // prettier-ignore
  }
  #mends() {
    const { w } = this.inn;
    if (this.box.wood < 0.1) return this.g.hint('There is no board left to mend it with.', 5);
    if (!this.works('pour', undefined, { time: 0.03 })) return;
    this.box.wood -= 0.05;
    w.kept = min(1, w.kept + 0.05 + 0.03 * this.good());
    this.g.hint(w.kept > 0.9 ? 'You would sleep here yourself. You do.' : w.kept > 0.5 ? 'One board less that talks.' : 'The rain still comes in over the good room, but on the other side now.', 6); // prettier-ignore
  }
  // A while behind the counter: what is drunk is drunk because somebody is there to draw it, and every now and then somebody wants more than beer.
  #serves() {
    const { inn, g, mine: own } = this,
      { tavern } = inn,
      N = tavern.s.night;
    if (!this.works('pour', 'pans', { time: STINT })) return;
    const l = (N?.who ?? []).map(i => tavern.s.folk[i]).filter(p => p.coin >= 1);
    let n = 0;
    for (const p of l) {
      if (this.trade.r('livelihoods') > 0.22 * this.good('pans') * own.beer * (2 - own.dear)) continue;
      const got = tavern.draw(1);
      if (!got) break;
      p.coin -= 1;
      inn.w.store.coin += 1;
      n++;
    }
    const e = this.#wants(N);
    if (e) return g.errands.talk(e);
    g.hint(!N?.who.length && !this.guests.length ? 'Nobody. You wipe the counter, and then the other half of it.' : inn.w.store.casks < 1 && inn.w.store.beer < 1 ? 'You tip the last cask. That was it, and they can hear that it was.' : n ? `${cap(n1(n, 'mug', 'mugs'))} more over the counter. ${one(['Somebody is singing, or in pain.', 'Nobody has asked what you think, and they are going to.', 'The one in the corner has been looking at the same beer for an hour.'], this.day + n)}` : 'They hold on to what they have. It is that time of the week.', 7); // prettier-ignore
  }
  // Who wants something: a page, or null.
  #wants(N) {
    const { s, trade, inn } = this,
      { tavern } = inn,
      r = trade.r('livelihoods'),
      { folk } = tavern.s;
    if (!N) return null;
    const f = N.fight;
    if (f && !f.done && s.broke !== this.day) return ((s.broke = this.day), this.#quarrel(f));
    const back = s.slate.find(
      o => o.i !== undefined && N.who.includes(o.i) && folk[o.i].coin > o.n && this.day - o.day > 5,
    );
    if (back && r < 0.6) return this.#back(back);
    const cart = this.guests.find(p => p.kind === 'cart' && s.met !== p.id);
    if (cart) return ((s.met = cart.id), this.#driver(cart));
    const dry = folk.filter(
      p =>
        !N.who.includes(p.i) &&
        p.coin < 1 &&
        p.thirst > 0.5 &&
        !(p.out > this.day) &&
        !s.slate.some(o => o.i === p.i),
    )[0];
    if (dry && r < 0.45) return this.#credit(dry);
    const cheat = N.dice.map(i => folk[i]).find(p => p.cheat > 0.5);
    if (cheat && r < 0.6 && s.knew !== cheat.i) return ((s.knew = cheat.i), this.#loaded(cheat));
    const who = N.who.find(i => tavern.tells(i));
    if (who !== undefined && r < 0.8 && s.heard !== this.day) return ((s.heard = this.day), this.#news(who));
    return null;
  }
  #credit(p) {
    const { s, inn } = this,
      name = inn.tavern.name(p.i);
    let done = false;
    return () => ({
      name,
      text: [`${name} has come in and not sat down. “Could you write it down? Until somebody pays me.” ${p.hot > 0.7 ? 'It is said quite loudly.' : 'It is said to the counter.'}`],
      replies: done ? [] : [
        ['Write it down', () => {
          done = true;
          const n = inn.tavern.draw(3);
          if (!n) return 'You would, but the cask is empty, and then it is no favour.';
          s.slate.push({ name, n, i: p.i, day: this.day });
          p.grudge.you = 0;
          return `${cap(n1(n, 'stroke'))} on the slate, and ${name} sits down where it is warm.`;
        }],
        ['“Not here.”', () => ((done = true), (p.thirst = max(0.2, p.thirst - 0.08)), `${name} nods, and goes out again, and leaves the door open.`)],
      ],
    }); // prettier-ignore
  }
  #back(o) {
    const { s, inn } = this,
      p = inn.tavern.s.folk[o.i];
    s.slate = s.slate.filter(q => q !== o);
    const honest = p.cheat < 0.3 || this.trade.r('livelihoods') < 0.4;
    if (honest) ((p.coin -= o.n), (this.box.coin += o.n));
    return () => ({
      name: o.name,
      text: [honest ? `${o.name} puts ${o.n} coin down, one beside the other. “Wipe it off. I want to see you do it.”` : `“That was paid,” says ${o.name}. “You were drunk. Ask anybody.” Nobody looks up.`],
      replies: honest ? [] : [
        ['Let it be', () => 'You wipe it off. It was not much, and now it is nothing.'],
        ['“Then you need not come here again”', () => ((p.out = this.day + 40), `${o.name} finishes what is in the mug first, slowly.`)],
      ],
    }); // prettier-ignore
  }
  #driver(p) {
    const { trade, inn, s } = this,
      S = this.box,
      from = trade.node[p.from],
      to = trade.node[p.to],
      name = trade.alive(p)[0]?.n ?? 'The driver',
      food = p.load?.food ?? 0,
      n = round(10 * min(2, food * 0.25, 5 - S.grain)) / 10;
    let done = false,
      told = false;
    return () => {
      const replies = [];
      if (!done && n >= 0.4) {
        const ask = ceil(n * 3 * 1.2);
        if (S.coin >= ask) replies.push([`Buy grain off the cart for ${n1(max(1, floor(n / 0.8)), 'brew')}, ${ask} coin out of the box`, () => {
          done = true;
          p.load.food -= n;
          S.grain += n;
          S.coin -= ask;
          trade.purses.put(p.from, ask);
          return 'They carry it in themselves. It is less to drive.';
        }]); // prettier-ignore
      }
      if (!told) replies.push(['Ask how the road was', () => {
        told = true;
        const bad = trade.inns.bad(inn.at);
        return bad.length ? `“We did not stop by ${bad[0]}. I can recommend that.”` : '“Long,” and then, after a while, “but nobody was on it.”';
      }]); // prettier-ignore
      if (!done && !s.slate.some(o => o.party === p.id) && (trade.s.nodes[p.from]?.coin ?? 0) > 5) replies.push(['“Pay on the way back, if you like”', () => {
        done = true;
        const n = 5;
        s.slate.push({ name, n, party: p.id, from: p.from, day: this.day });
        inn.w.seen = min(4, inn.w.seen + 0.05); // that gets about among drivers
        inn.tavern.draw(2);
        S.food = max(0, S.food - 0.15);
        return `${name} looks at you, to see what is wrong with you. Then they order for everybody.`;
      }]); // prettier-ignore
      return {
        name: `${name}, with a cart`,
        text: [
          `From ${from?.name ?? 'somewhere'} to ${to?.name ?? 'somewhere else'}. ${food > 1 ? 'There is grain on it, and it is not all spoken for.' : 'The cart stands in the yard, and one of them sleeps on it.'}`,
        ],
        replies,
      };
    };
  }
  #quarrel(f) {
    const { tavern } = this.inn,
      [a, b] = [tavern.name(f.a), tavern.name(f.b)],
      out = i => {
        tavern.s.folk[i].out = this.day + 30;
        f.done = true;
        return `${tavern.name(i)} is helped through the door by two people who have waited all day for something to do. It is quieter. It is also one fewer.`;
      };
    let done = false;
    return () => ({
      name: 'The tap room',
      text: [`${a} has stood up, and ${b} is taking off a coat. Everybody has moved their mug a little nearer to themselves.`],
      replies: done ? [] : [
        [`Have ${a} put outside`, () => ((done = true), out(f.a))],
        [`Have ${b} put outside`, () => ((done = true), out(f.b))],
        ['Give them both one on the house', () => {
          done = true;
          const n = tavern.draw(2),
            p = tavern.s.folk[f.a];
          if (n < 2) return 'There is nothing left to give them, and they can see that.';
          if (this.trade.r('livelihoods') > 0.35 + 0.5 * this.good()) return 'They drink it. Then they go on.';
          f.done = true;
          p.grudge[f.b] = (p.grudge[f.b] ?? 0) * 0.5;
          return 'They look at the mugs, and at each other, and it would be a pity about the beer. One of them laughs first.';
        }],
        ['Let them', () => ((done = true), this.inn.w.kept = max(0, this.inn.w.kept - 0.06), 'You take the good jug off the counter and wait. A bench is not a bench any more.')],
      ],
    }); // prettier-ignore
  }
  #loaded(p) {
    const { inn } = this,
      name = inn.tavern.name(p.i);
    let done = false;
    return () => ({
      name: 'The dice',
      text: [`${name} has won again. You have wiped that table for long enough to know how a die falls that has nothing in it, and that one does not fall like that.`],
      replies: done ? [] : [
        ['Take the dice away, before everybody', () => {
          done = true;
          p.cheat = 0;
          p.out = this.day + 25;
          for (const q of inn.tavern.s.folk) if (q !== p) q.thirst = min(1, q.thirst + 0.02);
          return `You bite on one, and there is lead in it. ${name} leaves by the window, which was closed.`;
        }],
        ['Say it quietly, for half', () => {
          done = true;
          const n = min(4, floor(p.coin / 2));
          p.coin -= n;
          this.box.coin += n;
          return `${name} counts out ${n} coin under the table, and after that loses for a while, which is good for everybody.`;
        }],
        ['You are an innkeeper, not a priest', () => ((done = true), 'You wipe the next table.')],
      ],
    }); // prettier-ignore
  }
  #news(i) {
    const { inn, g } = this,
      name = inn.tavern.name(i);
    return () => ({
      name,
      text: [`${name} leans over the counter. “Have you heard?”`, g.roads.news(i)],
      replies: [],
    });
  }

  // ---------------------------------------------------------------- the page of the house
  greets() {
    const { inn } = this,
      { w } = inn,
      S = w.store;
    if (w.lean > 8)
      return 'There has not been enough in the box for a while. The help has begun to count the days as well.';
    if (S.casks < 1 && !w.brew.length)
      return 'There is one sound a cask makes when it is empty, and everybody knows it.';
    if (w.kept < 0.4) return 'It rains into the good room. One could call it the cool room.';
    if (this.guests.length)
      return `${cap(n1(this.guests.length, 'party', 'parties'))} in the yard. The stable smells of somebody else’s road.`;
    return one(
      [
        'The cat has had the cheese. It does not deny it.',
        'It is quiet. You can hear the beer working in the barn.',
        'Somebody has left a boot. One.',
      ],
      this.day,
    );
  }
  own(l, say, does) {
    const { inn, s, mine: own, bag, trade } = this,
      { w } = inn,
      S = w.store,
      costs = round(10 * (1.4 * w.guards.length + HIRE * max(0, w.help - own.folk) + 1.8)) / 10;
    l.push({ head: 'The inn' });
    say(`${floor(S.coin)} coin in the box. It costs ${costs} a day to be open.`, `${cap(n1(floor(S.casks), 'cask'))} of beer${w.brew.length ? `, ${n1(w.brew.length, 'more', 'more')} on the way` : ''}. Grain for ${n1(floor(S.grain / 0.8), 'brew')}. Hay for ${n1(floor(S.hay / 0.5), 'animal')}.`); // prettier-ignore
    if (S.coin >= 20)
      does(
        'Take 10 coin out of the box',
        () => (
          (S.coin -= 10),
          (own.last -= 10),
          this.earn('the house', 10),
          'You write it down. Then you know who it was.'
        ),
      );
    if (bag.coin >= 10)
      does(
        'Put 10 coin into the box',
        () => (
          (S.coin += 10),
          (own.last += 10),
          this.spend('the house', 10),
          'The box sounds better at once.'
        ),
      );
    if (own.share > 0.5) {
      say(
        `The walls belong to somebody in ${this.market.name}, and so do three of every four coin that are left over in the evening.`,
      );
      if (bag.coin >= WALLS) does(`Buy the walls, ${WALLS} coin`, () => (trade.purses.put(this.market.id, this.spend('the walls', WALLS)), (own.share = 0.4), 'There is a paper, with a seal, and under it in small letters what still has to be paid for the roads. You hang it behind the counter.')); // prettier-ignore
    }
    say(`It is ${DEAR.find(d => d[0] === own.dear)?.[1] ?? 'what it is'} here.`);
    for (const [v, as] of DEAR) if (Math.abs(v - own.dear) > 0.01 && Math.abs(v - own.dear) < 0.3) does(`Make it ${as}`, () => ((own.dear = v), v > own.dear ? '' : 'You wipe the slate by the door and write it new.')); // prettier-ignore
    if (w.help > own.folk)
      does('Let one of the help go', () => ((w.help -= 1), 'They had seen it coming, and had packed.'));
    if (w.help < 2)
      does(
        `Take on somebody to help, ${HIRE} coin a day`,
        () => ((w.help += 1), 'By the afternoon somebody stands in the yard with a bucket.'),
      );
    if (this.folk.length < 2) does('Ask who on the road would like to stay and learn it', () => {
      const p = this.asks(11, 32);
      this.#count();
      return p ? `${p.name} does, from ${trade.node[p.from]?.name ?? 'somewhere'}. They get the room under the stairs, and no wages.` : 'Nobody, this week. People on the road would mostly like to be at the end of it.';
    }); // prettier-ignore
    if (bag.food >= 4)
      does(
        'Give four of your food to the kitchen',
        () => ((bag.food -= 4), (S.food += 0.4), 'It will be stew. Everything is.'),
      );
    if (bag.wood >= 1)
      does(
        'Put your wood under the copper',
        () => ((S.wood += bag.wood * 0.25), (bag.wood = 0), 'That is a brew, or two.'),
      );
    if (s.w.owes >= 1 && bag.coin >= 1) {
      const n = min(bag.coin, ceil(s.w.owes));
      does(
        `Send ${n} coin to ${this.market.name}, for the house`,
        () => (
          this.pays(n, 'for the house'),
          'The next cart takes it along, and a receipt comes back with a stain on it.'
        ),
      );
    }
    for (const [label, f] of this.mending()) does(label, f);
    if (s.slate.length) {
      l.push({ head: 'On the slate' });
      for (const o of s.slate) say(`${o.name}, ${n1(o.n, 'coin', 'coin')}${o.from ? `, from ${trade.node[o.from]?.name ?? 'somewhere'}` : ''}. ${this.day - o.day > 20 ? 'It has been there for a while.' : ''}`); // prettier-ignore
    }
  }
  #count() {
    const { mine: own, inn } = this,
      n = this.folk.filter(p => this.age(p) >= 12).length;
    if (!own) return;
    inn.w.help = min(3, max(n, inn.w.help - own.folk + n));
    own.folk = n;
  }
  daily(day) {
    const { s, inn, trade, house } = this;
    if (!inn?.open || !this.mine) return this.#closed();
    const S = this.box;
    // those who live here eat what the kitchen has, and burn what is under the copper
    if (house.larder < 2 && S.food > 0.4) ((S.food -= 0.2), (house.larder += 2.5));
    if (house.wood < 1 && S.wood > 0.5) ((S.wood -= 0.3), (house.wood += 2));
    super.daily(day);
    this.#count();
    // whoever drove on without paying comes past again, or the road had them
    for (const o of [...s.slate]) {
      if (!o.party || day - o.day < 9) continue;
      const lost = trade.ledger
        ?.deeds({ since: o.day, kind: 'robbed' }, 12)
        .some(e => e.to === o.party || e.party === o.party);
      if (lost || day - o.day > 30) {
        s.slate = s.slate.filter(q => q !== o);
        this.tell(lost ? `${o.name} will not be paying. They were stopped on the road, and somebody else has it now.` : `${o.name} has not been seen again. You can wipe it off.`); // prettier-ignore
      } else if (trade.r('livelihoods') < 0.12) {
        const n = trade.purses.coins(o.from, o.n + 1);
        if (!n) continue;
        S.coin += n;
        s.slate = s.slate.filter(q => q !== o);
        this.tell(`${o.name} came past and paid, ${n} coin, and one of them was for having been trusted.`);
      }
    }
    if (day % (YEAR / 4) === 0) {
      this.falls(RENT);
      this.tell(s.w.owes > OWED ? `${this.market.name} has sent somebody, who walked through all the rooms and wrote down what is in them. That is how it starts.` : `It is ${RENT} coin for the season, to ${this.market.name}.`); // prettier-ignore
      if (s.w.owes > OWED * 1.6) {
        this.gives();
        return this.g.life.moment(inn.name, `They came from ${this.market.name} with a paper. It is somebody else’s house now, and somebody else’s slate.`); // prettier-ignore
      }
    }
    if (inn.w.lean > 12 && inn.w.lean % 5 === 0)
      this.tell('We can go on like this for some weeks, if nobody falls ill and nobody asks for anything.');
    if (S.casks < 1 && inn.w.brew.length < 1)
      this.tell('There is nothing in the casks, and nothing that is going to be.');
  }
  #closed() {
    if (this.g.st.life !== this.s) return;
    this.g.st.life = null;
    this.g.st.was = [
      ...(this.g.st.was ?? []),
      { kind: this.s.kind, name: this.s.name, since: this.s.w.since, till: this.day },
    ].slice(-6);
    for (const p of [...this.folk]) this.sends(p, 'work');
    this.g.life.moment(
      'The shutters',
      'There was not enough in the box for too long. The guards were the last to go, and they closed the shutters for you, because it has to be done from outside.',
    );
  }
  over() {
    const { inn } = this,
      to = this.heir();
    inn.passes(to ? { name: to.name, age: max(18, this.age(to)) } : null);
    if (to) this.trade.lives.forget(to.mind);
    return [to ? `${to.name} stands behind the counter when you look back, and is already wiping it.` : `${inn.w.host.name} has the keys now, from ${this.market.name}, and has opinions about the curtains.`]; // prettier-ignore
  }
  says(p, n) {
    if (p.of !== this.lodge || !this.lodge) return null;
    const S = this.box;
    return [
      null,
      S.casks < 1 ? 'They ask me whether there is any. I say I will ask you.' : null,
      this.inn.w.lean > 5 ? 'I only wanted to ask whether it is this week, or next week.' : null,
    ][n % 3];
  }
  notes() {
    const { s, inn, house } = this;
    return [
      `You are ${s.name}, and ${inn.name} is yours. ${inn.w.seen > 1.4 ? 'Every day somebody stops.' : 'On some days somebody stops.'}`,
      `${floor(this.box.coin)} coin in the box. The beer is ${this.mine.beer > 0.95 ? 'what people come for' : this.mine.beer > 0.75 ? 'beer' : 'talked about'}.`,
      ...(house.folk.length
        ? [
            `${house.folk.map(p => p.name).join(' and ')} ${house.folk.length > 1 ? 'live' : 'lives'} here with you and ${house.folk.length > 1 ? 'learn' : 'learns'} it.`,
          ]
        : []),
      ...(s.slate.length
        ? [
            `${n1(
              s.slate.reduce((n, o) => n + o.n, 0),
              'coin',
              'coin',
            )} on the slate.`,
          ]
        : []),
      ...this.ledger(),
    ].map(cap);
  }
  marks() {
    const { home, inn } = this;
    return [{ x: home.x, z: home.z, name: inn.name, mark: 'home', note: 'Yours', m: 60, dot: 60 }];
  }
}
