// A king's life: the seat of a city, and whoever comes up to it in the morning. Nobody comes with a made-up trouble: it is a town that really is
// hungry, a cart that really was robbed, a commander whose armoury really is empty (base/trade.js). What is ordered is really done, by carts,
// guards and hunters who can fail, and what is not done is held against one: towns go over to the other side, and a commander can take the seat.
import { hash } from 'base/random.js';
import { GEAR } from 'base/crowd.js';
import { seatOn } from 'base/seat.js';
import { Leaf } from 'base/leaf.js';
import { dress } from '../wares.js';
import { CITIES } from '../lands.js';
import { cities } from '../cities.js';
import { THRONE, court } from '../greats.js';
import { D, wind } from '../asking.js';
import { told } from '../told.js';
import { POSTS } from 'base/court.js';
import { YEAR } from 'base/world.js';
import { LAWS } from 'base/fashion.js';
import { sexOf } from 'base/clothes.js';
import { wed } from '../salon.js';
import { DYES } from 'base/looks.js';

const TAX = [0.12, 0.45, 0.9], // how greedy that makes one, as base/trade.js counts it
  ROADS = [0.2, 0.55, 0.9], // how just
  STANCE = [0.1, 0.5, 0.9], // how bold
  RIDE = 3, // what it costs a day to have guards on every road
  ARMS = 20,
  GIFT = 25,
  BLOOD = 8, // what is given to a family for one of them
  COURT = [0.02, 0.62]; // the hours in which people come up
const rand = (k, n = 1) => hash(k, n, 1551),
  clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

export class King {
  static id = 'king';
  static title = 'A king';
  static about =
    'A city on its hill, a store that is never full enough, and a morning of people who have walked a long way to say so.';
  static #trouble(set, trade, book, side) {
    const { s, day } = trade,
      S = s.sides[side],
      own = set.nodes.filter(n => n.kind === 'town' && s.nodes[n.id].side === side && s.nodes[n.id].folk > 5),
      rival = Object.keys(S.regard)[0];
    if (own.length < 3) return -1;
    return (
      Math.min(2.5, 1.6 * own.reduce((v, n) => v + s.nodes[n.id].hunger, 0)) +
      Math.min(2, 0.5 * book.deeds({ kind: 'robbed', to: side, since: day - 12 }, 9).length) +
      Math.min(1.5, own.filter(n => s.nodes[n.id].loyal < 0.35).length * 0.6) +
      (S.commander?.bold > 0.6 ? 1 : 0) -
      (s.nodes[set.sides[side].seat].stock.food > 300 ? 1.5 : 0) +
      (S.regard[rival] < -0.3 ? 1 : 0) -
      (s.war ? 1 : 0) // a war already lost is no beginning
    );
  }
  static score(set) {
    return (trade, book) => Math.max(...trade.sides.map(id => King.#trouble(set, trade, book, id)));
  }
  static begin(g) {
    const { trade } = g.roads,
      free = trade.sides.filter(id => !trade.conquest?.yoke(id)), // where a band from the wood sits on the seat, nobody is handed it
      side = [...(free.length ? free : trade.sides)].sort(
        (a, b) => King.#trouble(trade.set, trade, g.ledger, b) - King.#trouble(trade.set, trade, g.ledger, a),
      )[0],
      S = trade.s.sides[side],
      name = trade.name('life'),
      was = S.ruler?.name ?? trade.name('life'),
      years = S.ruler ? S.ruler.age + (trade.day - (S.ruler.since ?? trade.day)) / YEAR : 99;
    g.st.sword = 0;
    dress(g.st, 'cloak', 'yellow');
    dress(g.st, 'head', 'bare');
    const o = {
      kind: 'king',
      name,
      side,
      was,
      is: years < 14 ? 'cousin' : rand(g.st.seed) < 0.5 ? 'uncle' : 'aunt',
      ...(years < 14 && { child: Math.floor(years) }),
      tax: 1,
      roads: 1,
      stance: 1,
      day: Math.floor(g.date()) - 1,
      since: Math.floor(g.date()),
      read: g.ledger.deeds({}, 1)[0]?.id ?? 0,
      court: [],
      last: {}, // when each kind of trouble was last heard, by kind and place
      word: null, // where one has said one would go: { town, due }
      fallen: null,
    };
    trade.enthrone(side, { name, bold: STANCE[1], just: ROADS[1], greed: TAX[1] });
    const { c } = trade.court(side);
    c.chest = 40; // what was left
    c.unpaid = 0;
    return o;
  }

  constructor(g, s) {
    Object.assign(this, { g, s, wait: 0, answer: null, sits: false });
    const { set } = g.roads.trade;
    this.kind = 'king';
    this.room = null; // whose post one is looking at
    if (s.chest !== undefined) {
      // a game from before the city had a treasurer
      Object.assign(this.C.c, { chest: s.chest, spared: s.spared });
      delete s.chest;
      delete s.spared;
    }
    this.seat = set.nodes.find(n => n.id === set.sides[s.side].seat);
    this.at = CITIES.find(c => c.id === this.seat.id);
    this.home = { x: this.at.x, z: this.at.z };
    this.leaf = new Leaf({
      title: `The seat of ${this.seat.name}`,
      lines: () => this.#page(),
      onShut: () => this.#rise(),
    });
    this.trade.onFallen = (id, now, by) => id === s.side && this.#fall(now, by);
    this.trade.onDares = (id, o) => id === s.side && this.#dared(o);
  }
  get name() {
    return this.s.name;
  }
  // What the figure has on its head (base/fashion.js), once there is the coin for it.
  get crown() {
    return this.C.fashion.crown;
  }
  get side() {
    return this.s.side;
  }
  // whoever rules carries nothing: there are others for that
  get bare() {
    return true;
  }
  get trade() {
    return this.g.roads.trade;
  }
  get S() {
    return this.trade.s.sides[this.s.side];
  }
  // The court (base/court.js), and what is in the chest and whom one has let off their taxes, which are kept there.
  get C() {
    return this.g.roads.trade.court(this.s.side);
  }
  get chest() {
    return this.C.c.chest;
  }
  set chest(n) {
    this.C.c.chest = n;
  }
  get spared() {
    return (this.C.c.spared ??= {});
  }
  get K() {
    return this.trade.s.nodes[this.seat.id].stock;
  }
  get rival() {
    return this.trade.sides.find(o => o !== this.s.side);
  }
  get open() {
    const h = this.g.date() % 1;
    return h > COURT[0] && h < COURT[1];
  }
  called(id) {
    return id === 'you'
      ? 'you'
      : (this.trade.set.sides[id]?.name ??
          this.trade.node[id]?.name ??
          this.trade.gang(id)?.name ??
          'a gang that is no more');
  }
  end() {
    this.trade.onFallen = this.trade.onDares = null;
    this.leaf.el.remove();
  }
  // A place in the court before the seat: u metres to its left as whoever sits there sees it, v before the throne.
  #spot(u, v) {
    const { site, S } = this.#lies,
      [x, z] = site.from(S, u, court(S).throne + v);
    return { x: this.at.x + x, z: this.at.z + z };
  }
  get #lies() {
    const site = cities[this.at.id];
    return { site, S: site.place('seat') };
  }
  start() {
    const p = this.#spot(0.9, 1.2);
    return {
      ...p,
      y: this.at.y + this.#lies.S.y + 1,
      drop: true,
      yaw: this.#lies.S.yaw + Math.PI,
      pitch: 0,
    };
  }
  opening() {
    const { s, S, trade } = this,
      own = this.#own(),
      hungry = own.filter(n => trade.s.nodes[n.id].hunger > 0.25),
      { commander: C } = S,
      v = S.regard[this.rival],
      l = [
        `You are ${s.name}, and since this morning you rule ${this.seat.name}. ${s.child === undefined ? `${s.was}, your ${s.is}, had the seat before you and left it warm, and not much else:` : `${s.was}, your cousin, had the seat before you, and is ${s.child || 'not yet one'}. Others did what was done. What they left is not much:`} ${Math.floor(this.chest)} in coin, ${this.#bread()}, arms for ${Math.round(S.arms)}.`,
        `${own.length} towns answer to you. ${
          hungry.length
            ? `${hungry.map(n => n.name).join(' and ')} ${hungry.length > 1 ? 'are' : 'is'} going hungry.`
            : 'None of them is hungry today.'
        }${trade.s.gangs.length ? ` There are ${trade.s.gangs.length === 1 ? 'thieves' : `${trade.s.gangs.length} bands of thieves`} on the roads between them.` : ''}`,
      ];
    if (C)
      l.push(
        `${C.name} commands the guard. ${
          C.bold > 0.6
            ? `${C.name} looked at the seat for a while this morning, before looking at you.`
            : C.skill > 0.6
              ? 'They would follow such a commander anywhere. It would be well if it were where you said.'
              : 'Nobody has ever said anything against it, or for it.'
        }`,
      );
    const T = this.C.holder('coin'),
      E = this.C.holder('ear');
    if (T && E)
      l.push(
        `${T.name} keeps the coin and ${E.name} keeps the door${this.C.kin(T, E) ? ', and they are related' : ''}. They were here before you, and know where everything is.`,
      );
    l.push(
      `${this.called(this.rival)} ${v < -0.4 ? 'is only waiting for a reason' : v < -0.15 ? (s.child === undefined ? 'does not like you, and did not like your ' + s.is : 'does not like you, whoever you are') : 'has sent nobody, which is polite'}.`,
      'People come up in the morning. Sit, and hear them. What you order is done by carts and guards, on real roads, and may go wrong there.',
    );
    return l;
  }
  #bread() {
    // one is told what whoever keeps the granary says there is
    const p = this.C.holder('grain'),
      n = Math.round((this.K.food / 11) * (p && this.#sly(p) ? 1 + Math.min(1.2, p.took / 25) : 1));
    return n > 25 ? 'bread for the whole winter' : n < 2 ? 'hardly any bread' : `bread for ${n} days`;
  }
  #sly(p) {
    return p.greed > p.just && p.greed > 0.45 && p.took > 3;
  }
  // Does an order go the way it was given? Through somebody who is obeyed more than one is, and wants something else, it goes slowly, or not all of it goes.
  #slips(post) {
    const p = this.C.holder(post);
    return p && this.C.hold(post) > 0.4 && (p.greed > p.just || this.C.house(p).mood < -0.2) ? p : null;
  }
  #own() {
    const { trade, s } = this;
    return trade.set.nodes.filter(
      n => n.kind === 'town' && trade.s.nodes[n.id].side === s.side && trade.s.nodes[n.id].folk > 5,
    );
  }

  // ---------------------------------------------------------------- who comes, and why
  // Everything that is the matter today, the worst first. Whoever comes says what is so at that hour, or does not come.
  #matters() {
    const { trade, s, S, g } = this,
      day = Math.floor(g.date()),
      l = [],
      fresh = (key, n) => day - (s.last[key] ?? -99) >= n,
      from = n => trade.s.nodes[n.id].trader?.name ?? trade.name('life');
    for (const n of this.#own()) {
      const N = trade.s.nodes[n.id];
      if (N.hunger > 0.2 && fresh('bread' + n.id, 6))
        l.push({ kind: 'bread', key: 'bread' + n.id, town: n.id, name: from(n), w: 1 + 2 * N.hunger });
      else if (N.loyal < 0.3 && fresh('leave' + n.id, 8))
        l.push({ kind: 'leave', key: 'leave' + n.id, town: n.id, name: from(n), w: 1.6 - N.loyal });
    }
    for (const e of g.ledger.deeds({ kind: 'robbed', to: s.side, since: day - 9 }, 12)) {
      const G = trade.gang(e.by);
      if (!G || !fresh('robbed' + e.by, 7) || l.some(q => q.gang === e.by)) continue;
      const n = trade.node[e.node] ?? this.seat,
        N = trade.s.nodes[n.id],
        kin = e.dead && N.kin?.[0];
      l.push({
        kind: 'robbed',
        key: 'robbed' + e.by,
        gang: e.by,
        town: n.id,
        at: [e.x, e.z],
        dead: e.dead ?? 0,
        name: kin?.name ?? from(n),
        is: kin?.is,
        w: 1.2 + 0.4 * (e.dead ?? 0),
      });
    }
    if (S.commander && (S.arms < 50 || (S.sour ?? 0) > 0.15) && fresh('arms', 5))
      l.push({ kind: 'arms', key: 'arms', name: S.commander.name, w: 1.5 + (S.sour ?? 0) * 3 });
    const v = S.regard[this.rival];
    if (trade.s.war ? S.weary > 0.35 && fresh('envoy', 5) : v < -0.2 && fresh('envoy', 9))
      l.push({ kind: 'envoy', key: 'envoy', name: trade.name('life'), w: trade.s.war ? 3 : 1.4 - v });
    const b = g.ledger.deeds({ kind: 'broken', by: s.side, since: day - 4 }, 1)[0];
    if (b && fresh('taken' + b.id, 99))
      l.push({
        kind: 'taken',
        key: 'taken' + b.id,
        band: b.name,
        name: trade.name('life'),
        at: [b.x, b.z],
        w: 1.7,
      });
    this.#ofCourt(l, day, fresh);
    // somebody has to ask about it, and it is whoever has to answer for it to the others
    const W = this.C.c,
      V = W.grave && W.grave.day > W.struck.day - 2 ? W.grave : W.struck,
      P = W.wrong > 0.12 && V && fresh('wrong' + V.e, 99) && [V.job === 'guard' ? 'guard' : 'ear', 'ear', 'guard', 'judge'].map(k => this.C.holder(k)).find(p => p && p.name !== V.name); // prettier-ignore
    if (P) l.push({ kind: 'wrong', key: 'wrong' + V.e, name: P.name, of: P.id, struck: V.name, dead: V.dead ? 1 : 0, w: 2.8 }); // prettier-ignore
    // Whoever keeps the door decides who comes through it. What one is not told comes out later, by itself.
    const E = this.C.holder('ear');
    if (E && this.#sly(E) && this.C.hold('ear') > 0.25)
      for (const q of [...l]) {
        const bad = { bread: 'grain', robbed: 'roads', told: null, gift: null }[q.kind],
          B = bad && this.C.holder(bad);
        if (!B || !(this.C.kin(E, B) || this.C.tie(E.house, B.house) > 0.2 || B.greed > 0.6) || rand(day, q.key.length) > 0.5) continue; // prettier-ignore
        l.splice(l.indexOf(q), 1);
        s.last[q.key] = day;
        (s.kept ??= []).push({ day, name: q.name, town: q.town, by: E.name });
      }
    return l.sort((a, b) => b.w - a.w).slice(0, 4);
  }
  // What the court itself brings before one.
  #ofCourt(l, day, fresh) {
    const { C, S, s } = this,
      { c } = C,
      G = C.holder('guard');
    if (c.riot && !c.riot.asked) l.push(this.#crowd());
    // Somebody has talked them round at home (base/softly.js), and now one after another comes up with it as if it had only just occurred to them.
    const P = C.soft.s.plea;
    if (P && P.pressed > 0.25 && P.what !== 'another' && fresh('plea', 2)) {
      const all = Object.keys(P.won).map(i => C.who(i)).filter(p => p && !p.you && fresh(`plea${P.since}${p.id}`, 99)), // prettier-ignore
        p = all.find(p => C.post(p)) ?? all[0];
      if (p) l.push({ kind: 'plea', key: `plea${P.since}${p.id}`, also: 'plea', since: P.since, name: p.name, of: p.id, w: 1.6 + P.pressed }); // prettier-ignore
    }
    // Those who have a third of the city working for their bread would like it to be for good; and where it is, whoever judges has to hear about it (base/bound.js)
    const B = C.bound,
      rich = C.houses.filter(h => h.id !== C.ruler?.house).sort((a, b) => b.coin - a.coin)[0],
      asks = B.s.law ? C.holder('judge') : rich && C.head(rich);
    if (asks && (B.s.law ? B.s.sour > 0.3 : B.share > 0.3) && fresh('bonds', 40))
      l.push({ kind: 'bonds', key: 'bonds', law: !!B.s.law, name: asks.name, of: asks.id, w: 2 });
    if (G && !s.gift && day - s.since >= 1)
      l.push({ kind: 'gift', key: 'gift', name: G.name, n: Math.round(8 + S.men * 0.12), w: 2.2 });
    const T = c.told;
    if (T && C.holder(T.post)?.id === T.of) l.push({ kind: 'told', key: 'told' + T.why, post: T.post, name: T.by, w: 2.6 }); // prettier-ignore
    for (const h of C.houses)
      if (h.mood < -0.4 && h.id !== C.ruler?.house && fresh('house' + h.id, 14)) {
        const p = C.head(h);
        if (p) l.push({ kind: 'house', key: 'house' + h.id, house: h.id, name: p.name, w: 1.3 - h.mood });
        break;
      }
  }
  #crowd() {
    const { riot: R } = this.C.c;
    return { kind: 'riot', key: 'riot' + R.since, since: R.since, name: this.C.holder('guard')?.name ?? 'a guard', w: 5 }; // prettier-ignore
  }
  // What each of them says, and what one can say to that: [label, f], where f gives back what comes of it.
  #hear(q) {
    const { trade, s, S, K, g } = this,
      n = trade.node[q.town],
      N = trade.s.nodes[q.town],
      day = Math.floor(g.date()),
      loyal = by => N && (N.loyal = clamp(N.loyal + by)),
      sour = by => (S.sour = clamp((S.sour ?? 0) + by, 0, 0.6)),
      feel = by => (trade.regard(s.side, this.rival, by), trade.regard(this.rival, s.side, by)),
      pay = (cost, f) => () => {
        this.chest -= cost;
        return f();
      },
      come = [
        `Say you will come to ${n?.name} yourself, within three days`,
        () => {
          s.word = { town: q.town, due: day + 3 };
          return `“You? Yourself?” ${q.name} looks round to see who else heard it.`;
        },
      ];
    switch (q.kind) {
      case 'bread':
        return {
          who: `${q.name}, from ${n.name}`,
          text: [
            N.hunger > 0.6
              ? `We have boiled the harness. There are ${Math.round(N.folk)} of us in ${n.name}, and there were more.`
              : `There is not enough in ${n.name}. We send you what we make, and what comes back is a receipt.`,
            `In your own store there is ${this.#bread()}.`,
          ],
          replies: [
            K.food > 16 && [
              'Send a cart of it',
              () => {
                const slow = this.#slips('grain'),
                  got = trade.relief(s.side, q.town, slow ? 10 : 18, 3);
                if (!got) return this.K.food < 11 ? 'They open the store for you. There is less in it than you were told. There is nothing to send.' : 'The carts are ready, but no road goes there today.'; // prettier-ignore
                loyal(slow ? 0.08 : 0.15);
                if (slow)
                  return `You say eighteen sacks. ${slow.name} writes down eighteen. You count them as they go out through the gate, and it is ${got}.`;
                return `A cart is loaded while you watch. ${got} sacks, and three guards. If it gets there, it will be spoken of. If it does not, that will be too.`;
              },
            ],
            s.word === null && come,
            [
              'Let them keep what they owe, for thirty days',
              () => {
                this.spared[q.town] = day + 30;
                loyal(0.22);
                N.stock.food += 4;
                return '“Then we will eat the tax.” It is not quite a joke.';
              },
            ],
            [
              'Everybody is hungry',
              () => {
                loyal(-0.18);
                return `${q.name} looks at the table behind you, for as long as is allowed, and goes.`;
              },
            ],
          ],
        };
      case 'leave':
        return {
          who: `${q.name}, from ${n.name}`,
          text: [
            `I am to say that ${n.name} is loyal. I am to say it twice, they told me, so that you would ask.`,
            `There are people from ${this.called(this.rival)} in the inn. They pay for everybody.`,
          ],
          replies: [
            s.word === null && come,
            S.men > 20 && [
              'Put six guards in the town, to keep it safe',
              () => {
                S.men -= 6;
                N.guard = (N.guard ?? 0) + 6;
                loyal(0.08);
                return '“Safe from whom?” But six guards go, and people who have guards in the street do not talk in the inn.';
              },
            ],
            [
              'Halve what the town pays',
              () => {
                this.spared[q.town] = day + 40;
                loyal(0.3);
                return '“I will tell them you asked.”';
              },
            ],
            [
              'Let them go, if they want to',
              () => {
                loyal(-0.3);
                return 'Nobody on the steps says anything. Somebody at the back writes it down.';
              },
            ],
          ],
        };
      case 'robbed': {
        const G = trade.gang(q.gang);
        return {
          who: q.is ? `${q.name}, the ${q.is} of a driver from ${n.name}` : `${q.name}, from ${n.name}`,
          text: [
            q.dead
              ? `${G.name} took the cart, and left ${q.dead === 1 ? 'one of ours' : `${q.dead} of ours`} beside the road. We buried them where they were.`
              : `${G.name} took the cart. They were quite polite about it. They said to tell you.`,
            `Everybody knows where they are. ${cap(wind(this.at, G))} of here, in the trees.`,
          ],
          replies: [
            S.men > 14 && [
              'Send the guard after them',
              () => {
                const slow = this.#slips('guard');
                trade.want(s.side, q.gang, slow ? 1.5 : 6, ...q.at);
                loyal(slow ? 0.05 : 0.12);
                if (slow)
                  return `“Of course,” says ${slow.name}. Towards evening a few of them stroll out of the gate. One has brought a chair.`;
                return `${S.commander?.name ?? 'Somebody'} nods to somebody, who nods to somebody else. They go out through the gate before noon.`;
              },
            ],
            this.chest >= 8 && [
              'Pay for what was lost: 8',
              pay(8, () => {
                loyal(0.14);
                return q.dead
                  ? `${q.name} counts it, and puts it away. “That was the cart,” they say.`
                  : '“They said you would not.”';
              }),
            ],
            [
              'Let every cart go with more guards',
              () => {
                S.fear = clamp(S.fear + 0.4);
                return 'It is written down. There will be more guards on every cart for a while, and fewer on the walls.';
              },
            ],
            [
              'The roads are dangerous',
              () => {
                loyal(-0.14);
                return `“Yes,” says ${q.name}. “That is what I came to tell you.”`;
              },
            ],
          ],
        };
      }
      case 'gift':
        return {
          who: `${q.name}, who commands the guard`,
          text: [
            `When somebody new sits down here, the guard drinks to them. It is an old custom. ${s.child === undefined ? `${s.was} knew it` : 'Somebody has to explain it to you'}.`,
            `It comes to ${q.n}. They stood very still for you, that morning. They could have stood somewhere else.`,
          ],
          replies: [
            this.chest >= q.n && [
              `Pay it: ${q.n}`,
              pay(q.n, () => {
                s.gift = 'paid';
                sour(-0.2);
                const h = this.C.house(this.C.holder('guard'));
                if (h) h.mood = clamp(h.mood + 0.3, -1, 1);
                return 'You hear them drink to you all night. They will know the way next time.';
              }),
            ],
            this.chest >= q.n / 2 && [
              `Half of it: ${Math.round(q.n / 2)}`,
              pay(Math.round(q.n / 2), () => {
                s.gift = 'half';
                sour(0.06);
                return `“Half,” says ${q.name}. “I will tell them it was meant kindly.”`;
              }),
            ],
            [
              'The guard is paid to guard',
              () => {
                s.gift = 'refused';
                sour(0.2);
                return `It is so quiet that you hear a buckle. “As you say,” says ${q.name}.`;
              },
            ],
          ],
        };
      case 'riot': {
        const { soft, c } = this.C,
          R = c.riot?.since === q.since ? c.riot : null,
          M = R?.name && R.name !== 'you' ? R.name : null;
        if (!R) return { who: q.name, text: ['They have gone home. It began to rain.'], replies: [['Good', () => 'You find that you have been holding the arm of the chair.']] }; // prettier-ignore
        const did = {
          bread: 'The doors of the granary are opened. Nobody cheers. They stop, which is better.',
          words:
            'You go out to them, and say it, and some of those at the front tell those at the back to be quiet. By evening there are only children there, and one shoe.',
          jeered:
            'You go out to them, and say it. It is not heard past the second row. Something hits the door beside you, and it is a turnip, and it is not even a fresh one.',
          dead: 'It takes less time than you had thought. Then it is very quiet, and somebody asks you what is to be done with them.',
          refused: `${q.name} does not move. “My sister is standing down there,” says ${q.name}. “I can see her hat.”`,
        };
        return {
          who: `${q.name}, out of breath`,
          text: [
            R.over === 'bread'
              ? 'They have come for the bread. It is not that they are hungry today. It is that they had got used to not being hungry.'
              : R.over === 'bonds'
                ? 'They have put everything down, where they stood, and come up here. All of them, with their arms in four colours. I did not know that there were so many. Nobody has ever seen them in one place.'
                : 'They are down there, and there are more of them than there were.',
            R.over === 'bonds' ? 'They are not shouting. I would rather they did.' : M ? `They are shouting ${M}. I do not think that ${M} asked them to.` : 'They are shouting your name. It is not meant kindly.', // prettier-ignore
          ],
          replies: [
            this.K.food > 20 && ['Open the granary', () => did[soft.calms('bread')] ?? ''],
            R.over === 'bonds' && [
              'Tell them that they are free to go',
              () => {
                this.C.bound.ends();
                R.heat = 0.05;
                return 'You say it. Nobody moves. Then somebody at the back asks where to, and somebody else laughs, and then they are all talking. By evening five great houses have had to light their own fires.';
              },
            ],
            ['Go out and speak to them', () => did[soft.calms('words')] ?? ''],
            S.men > 5 && ['Send the guard', () => did[soft.calms('guard')] ?? ''],
            ['Shut the door, and wait', () => ((R.asked = 1), 'You wait. One can hear it through the door, and later one can hear that it has stopped.')], // prettier-ignore
          ],
        };
      }
      case 'bonds': {
        const { bound: B } = this.C,
          n = Math.round(100 * B.share),
          h = this.C.who(q.of) && this.C.house(this.C.who(q.of));
        if (!!B.s.law !== q.law) return { who: q.name, text: ['It has been settled, I hear.'], replies: [['It has', () => `${q.name} nods, and would like to have been asked.`]] }; // prettier-ignore
        return q.law
          ? {
              who: `${q.name}, who has to judge in it`,
              text: [
                `Three came back with the guard this week. I am to say what is done with them. They are ${B.s.word}, so they cannot be fined. They have nothing.`,
                `It is ${n} in a hundred now. I do not say anything against it. I say only that it is ${n}, and that they can count as well.`,
              ],
              replies: [
                ['Let them all go. Have it cried', () => (B.ends(), 'It is cried at noon, when they stand before the doors for their bread. Most of them stay for the bread. That evening no great house in the city has anybody to light its lamps.')], // prettier-ignore
                ['They are to be fed better', () => ((B.s.eased = this.C.trade.day + 90), (B.s.sour = Math.max(0, B.s.sour - 0.1)), (h && this.C.angers(h, 0.05)), 'It is written down. The houses say that they have always done so.')], // prettier-ignore
                [
                  'They are where they belong',
                  () => `“As you say,” says ${q.name}, and writes it down, and looks at it.`,
                ],
              ],
            }
          : {
              who: `${q.name}, of the house of ${h?.name}`,
              text: [
                `${n} in a hundred of your people eat at our doors. We do not complain. We have taken them in when they had nothing. Somebody had to.`,
                'But they go, when it suits them. One feeds a family for three years, and then there is an empty bed. It would be tidier if it were for good. And for the children. It would be for their own good, the children.',
              ],
              replies: [
                ['Have it cried', () => (B.decrees(), `It is cried in the market. You had thought that there would be a noise. ${q.name} sends a goose.`)], // prettier-ignore
                ['No', () => (h && this.C.angers(h, 0.15), `“It was only a thought,” says ${q.name}. There are five houses where it was only a thought.`)], // prettier-ignore
                ['Nobody belongs to anybody. Let them go', () => (B.ends(), `${q.name} does not understand at first. Then ${q.name} does. By evening there are people standing in the lanes with a blanket each, looking at the sky.`)], // prettier-ignore
              ],
            };
      }
      case 'plea': {
        const { soft } = this.C,
          P = soft.s.plea?.since === q.since ? soft.s.plea : null,
          p = this.C.who(q.of);
        if (!P || !p) return { who: q.name, text: ['I had something to say. It has been said.'], replies: [['Good', () => `${q.name} seems a little disappointed.`]] }; // prettier-ignore
        const from = this.C.who(P.won[p.id]),
          post = this.C.post(p),
          home = from && from.id === p.mate,
          them = from && sexOf(from) === 1 ? 'She' : 'He',
          n = Object.keys(P.won).length,
          about = {
            bread: ['The city could give bread to those who have none. Every morning, at the gate. It would not be much.', 'Have it given out, every morning'],
            taxes: ['People are paying what they have not got. One could ask for less, for half a year.', 'Ask for less, for half a year'],
            peace: ['I have been thinking about the war. I have been thinking that one could stop.', 'Send somebody to ask for peace'],
          }[P.what]; // prettier-ignore
        return {
          who: `${q.name}${post ? `, your ${POSTS[post].title}` : `, of the house of ${this.C.house(p)?.name}`}`,
          text: [
            about[0],
            home
              ? `I have thought of it quite by myself. My ${wed(from)} agrees with me. ${them} agreed with me before I had said it.`
              : from
                ? `${from.name} thinks so too. ${n > 5 ? 'Everybody seems to think so. I do not know when they had the time.' : 'We happened to speak of it.'}`
                : 'Nobody has sent me. I shall say it again tomorrow, and then others will.',
          ],
          replies: [
            [
              about[1],
              () => {
                const e = soft.yields();
                if (!e) return 'It is written, and sealed, and sent. They would not even open it. It will have to be asked again.'; // prettier-ignore
                return `“How good of you to think of it,” says ${q.name}. That evening there is a light in every one of the good houses, and somebody is laughing.`;
              },
            ],
            from && [
              'Ask who began this',
              () => {
                const l = [from];
                while (P.won[l.at(-1).id] && l.length < 6 && this.C.who(P.won[l.at(-1).id])) l.push(this.C.who(P.won[l.at(-1).id])); // prettier-ignore
                return `“I had it from ${l.map(o => o.name).join(', who had it from ')},” says ${q.name}, and seems to hear only now how that sounds.`;
              },
            ],
            ['I will think about it', () => `“Of course,” says ${q.name}. “So will we.”`],
            [
              `No, and I do not want to hear it again`,
              () => {
                soft.denies();
                return `${q.name} bows. It is quite a small matter. There are ${n > 5 ? 'a great many' : 'several'} houses tonight where nobody will say your name at the table.`;
              },
            ],
          ],
        };
      }
      case 'told': {
        const p = this.C.holder(q.post),
          { title } = POSTS[q.post],
          { told: T } = this.C.c ?? {},
          done = () => (this.C.c.told = null);
        if (!p || !T) return { who: q.name, text: ['It is nothing. It has seen to itself.'], replies: [['Good', () => (done(), 'They seem relieved, and so are you.')]] }; // prettier-ignore
        return {
          who: q.name === 'a clerk' ? 'A clerk, with ink on both hands' : q.name,
          text: [
            `It is about ${p.name}, your ${title}. I have the two books here. They ought to say the same.`,
            `It is ${T.n}, or more. I would be glad if you did not say that it was I.`,
          ],
          replies: [
            [
              `Let it be judged`,
              () => {
                done();
                const v = this.C.accuse(q.post, q.name, T.why);
                return v === 'refused'
                  ? `${p.name} is sent for, and told to go, and does not go. The guards at the door are studying the ceiling. Now you know.`
                  : v === 'warned' || v === 'nothing'
                    ? `The judge finds that it is a matter of handwriting. ${p.name} bows to you, on the way out, a little too low.`
                    : this.C.holder(q.post) === p
                      ? `${p.name} pays it back, and stays. Everybody has seen it.`
                      : `${p.name} is out of the gate, or out of the post, before the bell. The house of ${this.C.house(p)?.name ?? p.name} does not come to supper.`;
              },
            ],
            [
              `Speak to ${p.name} alone`,
              () => {
                done();
                const h = this.C.house(p),
                  n = Math.min(h.coin, T.n * 0.6);
                h.coin -= n;
                this.chest += n;
                p.took = 0;
                this.C.angers(h, 0.15);
                this.C.c.grip[q.post] *= 0.8;
                return `Neither of you says the word. ${Math.round(n)} in coin is found behind a cupboard. ${p.name} will be careful for a while, or careful of you.`;
              },
            ],
            [
              'You have seen nothing',
              () => {
                done();
                const h = this.C.house(p);
                h.mood = clamp(h.mood + 0.3, -1, 1);
                this.C.c.grip[q.post] = clamp(this.C.c.grip[q.post] + 0.1);
                return `${cap(q.name)} shuts both books. By evening ${p.name} has heard how kind you were, and what it cost.`;
              },
            ],
          ],
        };
      }
      case 'house': {
        const h = this.C.c.houses[q.house],
          free = Object.keys(POSTS).find(k => !this.C.holder(k)),
          one = h && this.C.members(h).find(p => this.C.candidates(free ?? 'ear').includes(p));
        return {
          who: `${q.name}, whose house has stood here longer than yours`,
          text: [
            'My father used to be asked. I notice that I am not asked.',
            h?.coin > 60
              ? 'We have a little put by, as you know. One likes to know what it is for.'
              : 'We are not what we were. We remember who was there when it happened.',
          ],
          replies: [
            free &&
              one && [
                `Make ${one.name} ${POSTS[free].title}`,
                () => {
                  this.C.appoint(free, one.id, 'promise');
                  return `“${one.name} is quite able,” says ${q.name}, who seems to be hearing it for the first time.`;
                },
              ],
            this.chest >= 12 && [
              'A present, for the house: 12',
              pay(12, () => {
                if (h) Object.assign(h, { coin: h.coin + 12, mood: clamp(h.mood + 0.4, -1, 1) });
                return '“That was not what I meant,” but it is taken.';
              }),
            ],
            [
              'You are being asked now. Go home',
              () => {
                if (h) this.C.angers(h, 0.2);
                return `${q.name} goes home. There will be a light there tonight, and visitors.`;
              },
            ],
          ],
        };
      }
      case 'wrong': {
        const P = this.C.who(q.of),
          hard = P && P.just > 0.55,
          { dread = 0 } = this.C.c;
        return {
          who: `${q.name}, who has shut the door`,
          text: [
            q.dead
              ? hard
                ? `${q.struck} is dead. I was asked by three people this morning who did it, and all three of them had been there.`
                : `There is the matter of ${q.struck}. There is less of a matter if we all say the same.`
              : `${q.struck} has been asked about the bruises. ${q.struck} said it was the stairs. There are no stairs there.`,
            dread > 0.4
              ? 'They stop talking when I come in. They used to stop only for you.'
              : 'What do I tell them?',
          ],
          replies: [
            this.chest >= BLOOD && [
              `Say that it was wrong, and give ${q.dead ? 'the family' : q.struck} ${BLOOD} in coin`,
              pay(BLOOD, () => {
                this.C.owns();
                return `It is carried over there in a cloth. ${q.dead ? 'They take it. They do not count it, and they do not say thank you.' : `${q.struck} says there was no need. ${q.struck} takes it.`}`;
              }),
            ],
            [
              `Say that ${q.struck} began it`,
              () =>
                P && this.C.denies(P)
                  ? `${q.name} says it so well that by evening there are people who saw it.`
                  : `${q.name} says it, to a room full of people who were there. Nobody contradicts. It is worse than if they had.`,
            ],
            [
              'Say that it can happen to anybody',
              () => {
                this.C.threatens();
                return `“To anybody,” says ${q.name}, and nods for rather too long.`;
              },
            ],
          ],
        };
      }
      case 'arms':
        return {
          who: `${q.name}, who commands the guard`,
          text: [
            S.arms < 50
              ? `I have ${Math.round(S.men)} who can stand in a line, and arms for ${Math.round(S.arms)}. The others can hold hands.`
              : 'The guard has been standing in the rain for you. They would like to know whether you have noticed.',
            (S.sour ?? 0) > 0.3 ? 'I have asked before.' : 'I would not ask if it could wait.',
          ],
          replies: [
            this.chest >= ARMS && [
              `Pay the smiths: ${ARMS}`,
              pay(ARMS, () => {
                S.arms = Math.min(170, S.arms + 28);
                sour(-0.25);
                return `“They will be told where it came from.” For a moment ${q.name} seems to mean it kindly.`;
              }),
            ],
            [
              'You will have it when there is some',
              () => {
                sour(0.12);
                return `“When there is some,” says ${q.name}, slowly, as if learning it by heart.`;
              },
            ],
            [
              `Tell ${q.name} to give up the command`,
              () => {
                if (this.C.stays('guard'))
                  return `${q.name} looks at you for a while. “No,” says ${q.name}. Nobody else in the room has heard anything, it seems.`;
                this.C.dismiss('guard');
                S.uproar = clamp(S.uproar + 0.3);
                S.sour = 0;
                return `A sword is put down on the steps, carefully. It takes three days to find somebody else, and until then the guard belongs to nobody.`;
              },
            ],
          ],
        };
      case 'envoy': {
        const O = trade.s.sides[this.rival],
          who = `${q.name}, sent by ${O.ruler?.name ?? 'whoever has the seat'} of ${this.called(this.rival)}`;
        if (trade.s.war)
          return {
            who,
            text: [
              'We are both burying people we can’t spare. I have been told not to say so.',
              `You have ${Math.round(S.men)} left. We have counted.`,
            ],
            replies: [
              [
                'Offer peace',
                () =>
                  trade.sue(s.side)
                    ? 'It takes the whole morning to write down, and half of that is titles. It is peace.'
                    : `“I will carry it,” says ${q.name}. But they think that they are winning, and they may be right.`,
              ],
              ['Go home while the road is open', () => `${q.name} bows, a little less than before.`],
            ],
          };
        return {
          who,
          text: [
            'We find your guards on our side of the stones, and you find ours on yours. Somebody will be killed over it, and then we shall both have to be angry.',
            `${O.ruler?.name ?? 'My city'} asks whether you want that.`,
          ],
          replies: [
            this.chest >= GIFT && [
              `Send ${q.name} home with a gift: ${GIFT}`,
              pay(GIFT, () => {
                feel(0.22);
                return `${q.name} did not expect that, and forgets the rest of the speech.`;
              }),
            ],
            [
              'Keep your people off my roads, and I will do the same',
              () => {
                feel(0.06);
                s.stance = 0;
                this.#set();
                return 'It is agreed. Agreeing is not difficult. It is the week after.';
              },
            ],
            [
              `Tell ${O.ruler?.name ?? 'them'} to come and ask me`,
              () => {
                feel(-0.2);
                sour(-0.08);
                return `Somebody at the back laughs. ${q.name} does not. The guards like you better for it.`;
              },
            ],
          ],
        };
      }
      default:
        return {
          who: `${q.name}, who was with ${q.band}`,
          text: [
            `The guard found ${q.band} and brought back what was left of it: one, with a hand tied up in a shirt.`,
            'I held the horse. We had no horse. I held where it would have been.',
          ],
          replies: [
            [
              'Hang them at the gate',
              () => {
                S.fear = clamp(S.fear - 0.15);
                for (const m of this.#own())
                  trade.s.nodes[m.id].loyal = clamp(trade.s.nodes[m.id].loyal - 0.03);
                sour(-0.06);
                g.standing.wicked?.(0.05);
                return 'It is done before noon. The market is quieter than usual, and the roads will be too, for a week or so.';
              },
            ],
            [
              'Give them a spear, and a place in the guard',
              () => {
                S.men += 1;
                for (const m of this.#own())
                  trade.s.nodes[m.id].loyal = clamp(trade.s.nodes[m.id].loyal + 0.02);
                sour(0.05);
                return `${S.commander?.name ?? 'The guard'} says nothing, in a way that can be heard. ${q.name} asks which end one holds.`;
              },
            ],
            [
              'Let them go home',
              () => {
                loyal(0.05);
                return `“I have not got one,” says ${q.name}. “That was how it began.” But they go.`;
              },
            ],
          ],
        };
    }
  }
  // What is worn at one's court: how grand it is to be, in which colour, and what is forbidden to whom (base/fashion.js). The others decide about the rest.
  #wardrobe(l, say, turn) {
    const { fashion: F } = this.C,
      { s } = F,
      show = s.you?.show ?? 0.5,
      act = (label, f) => l.push({ quiet: true, act: [label, () => (f(), turn())] });
    if (this.answer) say(this.answer);
    say(
      F.crown !== null
        ? 'You have a crown. It leaves a mark on the forehead.'
        : s.crown
          ? 'The crown is in a chest. There is nothing to wear with it.'
          : 'You have no crown. The last one was sold, or nobody ever had one. It is told both ways.',
      `${Math.floor(this.chest)} in coin. Gold thread has to be paid for every day.`,
    );
    for (const [v, words] of [
      [0.1, 'Wear what everybody wears'],
      [0.5, 'Dress as somebody who rules'],
      [1, 'Gold, and fur, and whatever else there is'],
    ])
      // prettier-ignore
      act(`${words}${Math.abs(show - v) < 0.05 ? ' (as it is now)' : ''}`, () => {
        F.asks({ show: v });
        this.answer = v < 0.2 ? 'Somebody goes to look for the old coat.' : v < 0.9 ? 'The tailor bows, and measures you, and writes it down.' : 'The tailor sits down for a moment. Then the tailor asks about the chest.'; // prettier-ignore
      });
    const { hue } = F.wears(this.C.ruler);
    act(`Your colour is ${DYES[hue][0]}. Have another`, () => {
      F.asks({ hue: (hue + 1) % DYES.length });
      this.answer = null;
    });
    l.push({ head: 'Orders about it' });
    const law = k => s.law[k]?.kind,
      { borrowed } = F,
      no = ['beard', 'hue'].map(k => F.seen.find(p => p !== this.C.ruler && F.breaks(p, k))).find(Boolean); // prettier-ignore
    for (const kind in LAWS) {
      const k = kind === 'colour' ? 'hue' : 'beard';
      if (law(k) === kind)
        act(`Take it back: ${LAWS[kind].replace('the ruler’s', 'your')}`, () => {
          F.lifts(k);
          this.answer = 'It is read out at the gate that it no longer matters.';
        });
      else
        act(cap(LAWS[kind].replace('the ruler’s', 'your')), () => {
          F.decree(kind);
          this.answer =
            'It is read out at the gate. People laugh, and then they see that it has a seal on it.';
        });
    }
    if (no) say(`${no.name} has heard the order, and looks as before.`);
    const [b] = borrowed;
    if (b) say(`${b.p.name} has begun to dress like ${b.from}.`);
    act('Back', () => {
      this.room = null;
      this.answer = null;
    });
    return l;
  }
  // ---------------------------------------------------------------- the seat
  #page() {
    const { s, S, K, trade } = this,
      l = [],
      say = (text, small) => l.push({ text, small }),
      turn = () => this.leaf.start();
    if (this.room === 'looks') return this.#wardrobe(l, say, turn);
    if (this.room) return this.#room(this.room, l, say, turn);
    if (this.answer) say(this.answer);
    else for (const e of this.#news()) say(e);
    const q = this.open ? s.court[0] : null;
    if (q) {
      const h = this.#hear(q);
      l.push({ head: h.who });
      for (const t of h.text) say(t);
      for (const [label, f] of h.replies.filter(Boolean))
        l.push({
          quiet: true,
          act: [
            label,
            () => {
              this.answer = f();
              s.court.shift();
              turn();
            },
          ],
        });
      if (s.court.length > 1)
        say('', `${s.court.length - 1} more ${s.court.length === 2 ? 'is' : 'are'} waiting on the steps.`);
      return l;
    }
    if (!this.open) say('Nobody comes up at this hour.');
    else say(this.answer ? 'That was the last of them for today.' : 'Nobody is waiting.');
    l.push({ head: 'What you have' });
    say(
      `${Math.floor(this.chest)} in coin, ${this.#bread()}, ${Math.round(S.men)} guards and arms for ${Math.round(S.arms)}.`,
    );
    for (const n of this.#own()) {
      const N = trade.s.nodes[n.id];
      l.push({
        text: n.name,
        mark: N.loyal * 2 - 1,
        small: `${Math.round(N.folk)} people${N.hunger > 0.5 ? ', starving' : N.hunger > 0.2 ? ', hungry' : ''}${this.spared[n.id] > this.g.date() ? ', paying nothing for now' : ''}`,
      });
    }
    l.push({ head: 'Your court' });
    say('', 'Press a name to have a word about them.');
    for (const k in POSTS) {
      const p = this.C.holder(k);
      l.push({
        quiet: true,
        act: [
          `${cap(POSTS[k].title)}: ${p ? p.name : 'nobody'}`,
          () => {
            this.room = k;
            this.answer = null;
            turn();
          },
        ],
      });
    }
    l.push({
      quiet: true,
      act: [
        'What is worn at your court',
        () => {
          this.room = 'looks';
          this.answer = null;
          turn();
        },
      ],
    });
    const turnOf = (what, words) => {
      l.push({
        quiet: true,
        act: [
          words[s[what]],
          () => {
            s[what] = (s[what] + 1) % 3;
            this.#set();
            this.answer = null;
            turn();
          },
        ],
      });
    };
    l.push({ head: 'Orders that stand' });
    say('', 'Press one to change it.');
    turnOf('tax', [
      'Taxes are light',
      'Taxes are what they always were',
      'Take what they can spare, and a little more',
    ]);
    const { soft } = this.C,
      D = soft.s.dole;
    l.push({
      quiet: true,
      act: [
        !D
          ? 'Nobody is given bread at the gate'
          : this.stop
            ? 'Yes. No more bread at the gate'
            : `Bread is given out at the gate every morning${D.name && D.name !== 'you' ? `, as ${D.name} wished` : ''}`,
        () => {
          if (!D) {
            if (this.K.food < 20)
              this.answer = 'You are shown the floor of the granary. It is quite a clean floor.';
            else {
              soft.gives(null, 'you');
              this.answer = 'It is given out from tomorrow. People will come from the huts, and hold it with both hands. You will not find it easy to stop.'; // prettier-ignore
            }
          } else if (!this.stop) {
            this.stop = true;
            this.answer = 'The clerk has stopped writing. They stand there every morning, says the clerk. They would stand there tomorrow, too.'; // prettier-ignore
          } else {
            this.stop = false;
            soft.stops('order');
            this.answer =
              'It is written down. The clerk asks whether the door to the street ought to be kept shut.';
          }
          turn();
        },
      ],
    });
    turnOf('roads', [
      'The guard stays on the walls',
      'Guards ride the roads now and then',
      `Guards on every road, ${RIDE} in coin a day`,
    ]);
    turnOf('stance', [
      `Leave ${this.called(this.rival)} alone`,
      `Be civil to ${this.called(this.rival)}`,
      `Let ${this.called(this.rival)} see spears`,
    ]);
    if (trade.s.war)
      l.push({
        quiet: true,
        act: [
          'Ask for peace',
          () => {
            this.answer = trade.sue(s.side)
              ? 'They are as tired of it as you are. It is peace.'
              : 'The answer comes back the same evening. It is one word long.';
            turn();
          },
        ],
      });
    else if (S.men > 40)
      l.push({
        quiet: true,
        act: [
          this.sure
            ? `Yes. War with ${this.called(this.rival)}`
            : `Go to war with ${this.called(this.rival)}`,
          () => {
            if (!this.sure) {
              this.sure = true;
              this.answer = 'Everybody has stopped talking. Did you mean that?';
            } else {
              this.sure = false;
              trade.declare(s.side, this.rival);
              S.sour = 0;
              this.answer = `It is said, and somebody has already run to say it further. ${S.commander?.name ?? 'The guard'} will march when there are men and arms for it.`;
            }
            turn();
          },
        ],
      });
    if (S.men > 12)
      l.push({
        quiet: true,
        act: [
          this.suite ? 'Send your own guards back to the walls' : 'Have four guards go with you',
          () => {
            this.answer = this.suite ? this.#dismiss() : this.#attend();
            turn();
          },
        ],
      });
    return l;
  }
  // One post, and what one can do about it. One sees what anybody would who sits here: how long, whose family, and how they are spoken to; not what they are.
  #room(k, l, say, turn) {
    const { C, s } = this,
      p = C.holder(k),
      { title, of } = POSTS[k],
      act = (label, f, stay = true) =>
        l.push({
          quiet: true,
          act: [
            label,
            () => {
              this.answer = f() ?? null;
              if (!stay) this.room = null;
              turn();
            },
          ],
        });
    l.push({ head: cap(title) });
    if (this.answer) say(this.answer);
    if (p) {
      const h = C.house(p),
        years = Math.floor((this.trade.day - (p.since ?? this.trade.day)) / YEAR),
        grip = C.hold(k),
        kin = Object.keys(POSTS).filter(q => q !== k && C.holder(q) && C.kin(p, C.holder(q)));
      say(
        `${p.name}, ${Math.floor(C.age(p))} years old, of the house of ${h.name}${h.id === C.ruler?.house ? ', which is your own' : ''}. ${years ? `${years === 1 ? 'A year' : `${years} years`} in the post.` : 'New in the post.'}`,
        kin.length ? `A relative of your ${kin.map(q => POSTS[q].title).join(' and your ')}.` : undefined,
      );
      say(
        grip > 0.65
          ? `You ask something about ${of}, and they all look at ${p.name} before they answer.`
          : grip > 0.35
            ? `${cap(of)} does what you say, when ${p.name} has said it too.`
            : `${cap(of)} does as you say.`,
        h.mood < -0.3 ? `The house of ${h.name} has not been to see you for some time.` : h.coin > 110 ? `The house of ${h.name} has a new gate, with a lion on it.` : undefined, // prettier-ignore
      );
      if (this.chest >= 5 && k !== 'guard')
        act('Have the books counted by somebody from outside: 5', () => {
          this.chest -= 5;
          C.angers(h, 0.08);
          if (p.took > 5 && rand(Math.floor(this.g.date()), p.born) < 0.75) {
            C.c.told = { post: k, of: p.id, by: 'a clerk', n: Math.round(p.took), day: s.day };
            s.court.push({ kind: 'told', key: 'told', post: k, name: 'a clerk', w: 3 });
            return 'The one from outside comes back pale, and would like to speak to you alone, when you hear people.';
          }
          return p.took > 2 ? 'There is a little missing. There is always a little missing.' : 'It is all there. The one from outside seems disappointed.'; // prettier-ignore
        });
      act(`Tell ${p.name} to give it up`, () => {
        if (C.stays(k))
          return `${p.name} thanks you for your concern, and goes on writing. You look round for somebody to say it again to, and find nobody who has heard it.`;
        C.dismiss(k);
        if (k === 'guard') this.S.uproar = clamp(this.S.uproar + 0.3);
        return `${p.name} puts the keys on the table, one at a time.`;
      });
    } else {
      say('Nobody has the post. Somebody will, before long, whether you choose or not.');
      const all = C.candidates(k)
        .sort((a, b) => b.skill + 0.4 * C.house(b).mood - a.skill - 0.4 * C.house(a).mood)
        .filter((p, i, l) => l.findIndex(q => q.house === p.house) === i)
        .slice(0, 4);
      for (const q of all) {
        const h = C.house(q);
        act(`Give it to ${q.name}, of the house of ${h.name}`, () => {
          C.appoint(k, q.id);
          return `${q.name} is ${title} from this morning. ${q.skill > 0.6 ? 'The first question is a good one.' : q.skill < 0.35 ? 'The first question is where to sit.' : 'There are no questions.'}`;
        });
        l.push({
          text: '',
          small: [
            h.id === C.ruler?.house ? 'Your own family.' : h.coin > 80 ? 'From money.' : 'Not from money.',
            q.skill > 0.6 ? 'Said to be able.' : q.skill < 0.35 ? 'Said to be pleasant.' : '',
            h.mood < -0.3 ? 'The family does not like you.' : '',
          ].join(' '),
        });
      }
    }
    act('Back', () => null, false);
    return l;
  }
  // Orders that stand are how the ruler is, for the world.
  #set() {
    const { s, S } = this;
    if (S.ruler?.you)
      Object.assign(S.ruler, { greed: TAX[s.tax], just: ROADS[s.roads], bold: STANCE[s.stance] });
  }
  // What has happened since one last sat here, to one's own.
  #news() {
    const { s, g, trade } = this,
      l = g.ledger
        .deeds({ since: s.since }, 60)
        .filter(
          e =>
            e.id > s.read &&
            e.w > 0 &&
            !e.quiet &&
            (e.by === s.side || e.to === s.side || trade.s.nodes[e.to]?.side === s.side) &&
            !['sent', 'marched', 'asked'].includes(e.kind),
        )
        .slice(0, 5)
        .reverse();
    s.read = g.ledger.deeds({}, 1)[0]?.id ?? s.read;
    return l.map(e => told(e, id => this.called(id), ''));
  }
  hands(st) {
    const { s } = this,
      l = [];
    if (s.fallen) return l;
    const d = D(this.#spot(0, 0), st);
    if (d < 7)
      l.push({
        d: 0.3,
        label: s.court.length && this.open ? 'Sit, and hear them' : 'Sit',
        act: () => this.#sit(),
      });
    return l;
  }
  // What stands there: the ruler's seat, city.js
  get chair() {
    if (!this.sits) return null;
    const { st } = this.g;
    return seatOn(THRONE, st);
  }
  #sit() {
    const p = this.#spot(0, 0),
      { st, one } = this.g;
    Object.assign(st, { x: p.x, z: p.z, yaw: this.#lies.S.yaw + Math.PI });
    one.place(st, st.yaw);
    this.sits = true;
    this.room = null;
    this.answer = null;
    this.sure = this.stop = false;
    this.g.shell.aside(this.leaf);
  }
  #rise() {
    this.sits = false;
    this.g.shell.play();
  }
  // ---- four who go where one goes: a company of the guard like any other, except in where it is going
  get suite() {
    return this.s.suite ? this.trade.party(this.s.suite) : null;
  }
  #attend() {
    const { st } = this.g,
      p = this.trade.fitOut(this.s.side, 4, 3, 'patrol', this.seat, {
        goal: [st.x, st.z],
        suite: true,
        to: null,
      });
    if (!p) return 'There is nobody to spare.';
    this.s.suite = p.id;
    return 'Four of them will be at the gate, and go where you go.';
  }
  #dismiss() {
    this.trade.back(this.suite);
    this.s.suite = null;
    return 'They salute, and look forward to supper.';
  }
  #lead() {
    const { suite: p } = this,
      { st } = this.g;
    if (!p) return (this.s.suite = null);
    if (p.fight || p.homeward) return;
    const { site } = this.#lies,
      out = p => Math.hypot(p.x - st.x + this.at.x, p.z - st.z + this.at.z);
    if (D(st, this.at) < site.most + 40 && site.outside(st.x - this.at.x, st.z - this.at.z) < 30) {
      // inside the walls there are guards enough: these wait at the gate that is nearest
      const [x, z] = site.gates.reduce((a, b) => (out(b) < out(a) ? b : a)).at(36),
        q = { x: this.at.x + x, z: this.at.z + z };
      Object.assign(p, { x: q.x, z: q.z, goal: [q.x, q.z], legs: null, wait: 2 });
      return;
    }
    const far = D(p, st);
    if (far > 9 || !p.goal) {
      const u = Math.max(0, (far - 6) / (far || 1)),
        // they are not left behind, however fast one goes
        k = far > 60 ? u : Math.min(u, 4.6 / far);
      p.x += (st.x - p.x) * k;
      p.z += (st.z - p.z) * k;
    }
    Object.assign(p, { goal: [p.x, p.z], legs: null, wait: 2 });
  }

  // ---------------------------------------------------------------- what goes on without one
  #morning() {
    const { s, g, trade, S } = this,
      day = Math.floor(g.date());
    while (s.day < day) {
      s.day++;
      this.chest -= s.roads === 2 ? RIDE : 0;
      if (this.chest < 0) {
        this.chest = 0;
        s.roads = 1;
        this.#set();
      }
      // whoever came up and was not heard goes home and says so
      for (const q of s.court) {
        const N = trade.s.nodes[q.town];
        if (N) N.loyal = clamp(N.loyal - 0.06);
        if (q.kind === 'arms') S.sour = clamp((S.sour ?? 0) + 0.1, 0, 0.6);
      }
      s.court = [];
      S.sour = Math.max(0, (S.sour ?? 0) - 0.01);
      if (s.word && s.day > s.word.due) {
        const N = trade.s.nodes[s.word.town];
        N.loyal = clamp(N.loyal - 0.3);
        this.tell(`They waited for you in ${this.called(s.word.town)}. Somebody had swept the street.`);
        s.word = null;
      }
      for (const q of (s.kept ?? []).filter(q => s.day - q.day > 3)) {
        s.kept.splice(s.kept.indexOf(q), 1);
        this.tell(`Somebody by the gate: “${q.name} from ${this.called(q.town)} stood at your door for a whole day. ${q.by} said that you were ill.”`); // prettier-ignore
      }
      const B = this.C.who(this.C.c.behind?.id);
      if (B && s.day - (s.last.behind ?? -99) > 12) {
        s.last.behind = s.day;
        this.tell(
          `You gave an order this morning. Everybody in the room looked at ${B.name}, and then began.`,
        );
      }
      if (s.day === day) {
        s.court = this.#matters();
        for (const q of s.court) s.last[q.key] = day;
        if (trade.restless(s.side) && day - (s.last.warned ?? -99) > 4) {
          s.last.warned = day;
          const { commander: C } = S,
            { hunger } = trade.s.nodes[this.seat.id];
          this.tell(
            `One of the guards, not looking at you: “${C.name} was talking in the hall last night. ${
              hunger > 0.25
                ? 'About bread, and who has it.'
                : s.tax === 2
                  ? 'About taxes, and where they go.'
                  : (S.sour ?? 0) > 0.2
                    ? 'About being asked to wait.'
                    : S.weary > 0.2
                      ? 'About the war, and what it was for.'
                      : 'About you, and nobody else.'
            } People were listening.”`,
          );
        }
      }
    }
  }
  tell(line) {
    (this.s.news ??= []).push(line);
  }
  // One has struck somebody of one's own: what one sees of what they make of it. The rest of it is in the court (base/court.js, wronged and dares).
  wronged(p, { e, by, believed, dead, seen, dares }) {
    const { s } = this,
      { c } = this.C,
      { name } = p;
    if (s.fallen) return;
    if (dead && p.job === 'guest') s.court = s.court.filter(q => q.name !== name);
    if (dares) this.#dared(dares);
    if (dares?.failed || !(e || dead) || (s.news?.length && !dead)) return; // what somebody wants to say in one's ear comes first
    const pick = l => l[Math.floor(rand(name.length + Math.round(100 * (c.wrong ?? 0)), s.day) * l.length)];
    this.#atOnce(
      !seen
        ? dead
          ? `Nobody has seen it. Tonight somebody will ask where ${name} is, and then ask somebody else.`
          : `${name} looks round for somebody who saw that. There is nobody.`
        : by
          ? believed
            ? dead
              ? `${by.name}, loudly: “${name} drew first. You all saw it.” One after another, they have all seen it.`
              : `${by.name} laughs, a little too long, and says that ${name} never could keep a guard up. Then the others laugh too.`
            : dead
              ? pick([`${by.name} says that ${name} had a knife. Nobody asks where it is now.`, `“An accident,” says ${by.name}. Somebody asks what kind, and is looked at until they stop asking.`])
              : pick([`“A lesson,” says ${by.name}, to nobody in particular. Nobody in particular answers.`, `${by.name} says that ${name} was standing in the wrong place. ${name} had been told to stand there.`, `“They are very close, those two,” says ${by.name}. It does not help.`])
          : (c.dread ?? 0) > 0.45
            ? pick(['They look at the ground. It is very clean, and they go on looking at it.', 'Those who can go, go. The guards can’t, and stand very straight.', 'Somebody begins to kneel, and then they all do. Nobody has asked them to.', 'A door is shut, very softly, and then another one, further off.', 'Somebody is counting under their breath. It is the guards that they are counting.'])
            : dead
              ? pick([`It is quiet enough to hear ${name}’s helmet roll. Every guard here is looking at the next one.`, `Somebody says ${name}’s name, twice. Nobody says yours.`])
              : pick([`${name} has been struck by the one person ${name} may not strike. Nobody moves.`, 'The guards look at each other, to see what one does. None of them knows.']), // prettier-ignore
    );
  }
  // Said now, before anything that was waiting to be said.
  #atOnce(line) {
    if (line === this.said) return; // nobody says it twice running
    this.said = line;
    this.g.hint(line, 7);
    this.quiet = 8;
  }
  #dared({ plot, failed }) {
    if (failed) {
      this.s.news = this.s.news?.filter(l => !l.includes(failed.name));
      return this.#atOnce(
        `${failed.name} says “Enough,” and puts a hand on a sword, and looks round for the others. The others are looking at the wall. By evening ${failed.name} is on the road, with one bag.`,
      );
    }
    if (!plot) return;
    const E = this.C.holder('ear'),
      G = this.C.holder('guard'),
      from = [E, G].find(p => p && p !== plot && this.C.house(p).mood > -0.2);
    this.tell(
      from
        ? `${from.name}, close to your ear: “${plot.name} has been to see people. One at a time, with the door shut. I was asked whether I was happy.”`
        : `A cloak you know goes round a corner, and then another. ${plot.name} has begun to have friends.`,
    );
  }
  // One of them did strike back, and one is lying there. Nobody throws a ruler out of the gate.
  carried() {
    const { g } = this,
      { c } = this.C;
    g.st.T += 0.12;
    for (const q of g.cities) if (q.name === this.at.id) q.people.fray.clear();
    g.fight.wake();
    if (c.dread) c.dread *= 0.6; // it can be done, then
    g.visit(this.start());
    g.shell.play();
    g.hint('You wake before your own seat, under somebody’s cloak. They say that you slipped. They have all agreed on the step.', 9); // prettier-ignore
  }
  #fall(by, who = by) {
    const { s, g, trade } = this;
    if (s.fallen) return;
    s.fallen = { by: by.name, day: Math.floor(g.date()) };
    s.court = [];
    if (this.sits) this.#rise();
    trade.want(s.side, 'you', 5, this.at.x, this.at.z);
    const c = g.cities.find(q => q.name === this.at.id);
    if (c) c.world.s.you.city = -0.6;
    s.news = []; // whatever it was, it is too late for it
    const near = who !== by && D(this.at, g.st) < this.#lies.site.most;
    if (near) this.#atOnce(`“That is enough,” says ${who.name}, quite quietly. And every guard who has been looking at the ground looks at you.`); // prettier-ignore
    this.tell(
      `${by.name} is sitting in your seat${who.name === by.name ? '' : `, and ${who.name} stands beside it`}. It was quick, and most of the guard helped. You had better not be found here.`,
    );
  }
  update(dt, how) {
    const { s, g } = this;
    if ((this.wait -= dt) > 0) return;
    this.wait = 1;
    if (!s.fallen) {
      if (!this.S.ruler?.you)
        return this.#fall(this.S.ruler ?? this.S.commander ?? { name: 'Somebody else' });
      this.#morning();
      this.#lead();
      const { riot } = this.C.c;
      if (riot && s.riot !== riot.since) {
        s.riot = riot.since;
        s.court.unshift(this.#crowd());
        this.tell('There is a noise from the streets like a river. It is people. Somebody ought to be at the seat, and it is you.'); // prettier-ignore
      }
      const w = s.word;
      if (w && D(this.trade.node[w.town], g.st) < 70) {
        const N = this.trade.s.nodes[w.town];
        N.loyal = clamp(N.loyal + 0.45);
        s.word = null;
        this.tell(
          `They have come out of their houses in ${this.called(w.town)}. Nobody can remember a ruler walking here. It will be told for years, and get longer.`,
        );
      }
    }
    if (how.playing && s.news?.length && (this.quiet = (this.quiet ?? 0) - 1) <= 0) {
      g.hint(s.news.shift(), 9);
      this.quiet = 10;
    }
  }

  // ---------------------------------------------------------------- what others see and say of it
  // Whoever is waiting, standing on the steps before the seat; for city.js.
  guests(add) {
    const { s } = this;
    if (!this.open || s.fallen) return;
    s.court.forEach((q, i) => {
      const { x, z } = this.#spot((i % 2 ? 1 : -1) * (i ? 1.3 : 0), 4.2 + 1.6 * (i >> 1)),
        id = 2000 + i;
      this.folk ??= {};
      const p = (this.folk[i] ??= { id, folk: 'city', job: 'guest', home: null, health: 1, bold: 0, grudge: {}, parents: [] }); // prettier-ignore
      if (p.name !== q.name)
        Object.assign(p, { name: q.name, born: -26 - 34 * rand(q.name.length * 31 + i, s.day), health: 1, dead: false, dye: Math.floor(14 * rand(i, s.day + 5)) }); // prettier-ignore
      add(p, {
        x,
        z,
        yaw: this.#lies.S.yaw,
        act: i ? 'idle-foldarms' : 'idle-talking',
        gear: q.kind === 'arms' ? GEAR.sword : GEAR.none,
      });
    });
  }
  says(p, n, m, city) {
    const { s, S } = this;
    if (!m && p.job === 'guest')
      return n ? 'I can wait. I have been waiting since the gate opened.' : 'When you sit, I will say it.';
    if (!m || city?.at !== this.at) return null;
    const pick = l => l[Math.floor(rand(m.i, n + 7) * l.length)];
    if (s.fallen) return m.job === 'guard' ? null : pick([`${s.name}? You should not be here. ${s.fallen.by} has the seat.`, 'I did not see you. Go, before I do.']); // prettier-ignore
    const { wrong = 0, dread = 0, struck } = this.C.c;
    if (wrong > 0.35 && struck && rand(m.i, n + 31) < 0.4 + 0.3 * wrong)
      return m.role === 'commander'
        ? wrong > 1.2
          ? 'I have to find people for the wall. They ask me which of us they are guarding it from.'
          : `${struck.name} was one of mine. I only mention it.`
        : m.job === 'guard'
          ? pick(dread > 0.4 ? ['Yes. Whatever it is, yes.', 'I am standing where I was told. I have been standing here the whole time.'] : [`${struck.name} had the watch after mine.`, 'Is there anything you want? With your hands where I can see them? I beg your pardon.']) // prettier-ignore
          : pick(dread > 0.4 ? ['I saw nothing. I never see anything.', 'Long may you sit. Long, long may you sit.'] : [`They say ${struck.name} began it. That is what they say, and I say it too.`, 'My mother told me not to look up. Good day.']); // prettier-ignore
    if (m.role === 'commander')
      return this.trade.restless(s.side)
        ? 'The guard is ready. They sometimes ask what for.'
        : `${Math.round(S.men)} in a line, and arms for ${Math.round(S.arms)}. I will be up in the morning if there is anything.`;
    if (m.role === 'by the ruler' || m.job === 'guard')
      return pick((S.sour ?? 0) > 0.3
        ? ['We follow the commander. That is, we follow you.', 'It is nothing. Some of us were talking.']
        : ['Nothing to report.', 'All quiet. It was quiet yesterday too.', 'You need not come down here for that.']); // prettier-ignore
    const K = this.K.food / 11,
      N = this.trade.s.nodes[this.seat.id];
    if (n % 2) return null;
    return pick(
      N.hunger > 0.25 || K < 1.5
        ? ['There was no bread this morning. I thought you ought to know.', 'My children ask whether you eat every day.']
        : s.tax === 2
          ? ['Your health. You have the rest.', 'Good day. I would bow lower, but the purse is not there to hold me down.']
          : s.tax === 0
            ? ['Long may you sit.', `My mother says ${s.child === undefined ? s.was : 'the last one'} would have taken twice as much.`]
            : ['Is it you? I mean: good day.', 'They said you walk about. I did not believe them.', 'I once came up to the seat. I forgot what I wanted to say.'], // prettier-ignore
    );
  }
  notes() {
    const { s, S } = this;
    if (s.fallen)
      return [
        `You were ${s.name}, who ruled ${this.seat.name} for ${s.fallen.day - s.since} days. ${s.fallen.by} has the seat now.`,
      ];
    const l = [
      `You are ${s.name}, and you rule ${this.seat.name}. There ${s.court.length === 1 ? 'is one person' : `are ${s.court.length} people`} waiting to be heard.`,
      `${Math.floor(this.chest)} in coin, ${Math.round(S.men)} guards.`,
    ];
    if (s.word)
      l.push(
        `You said you would come to ${this.called(s.word.town)}, ${wind(this.at, this.trade.node[s.word.town])} of the city, before ${s.word.due - Math.floor(this.g.date()) > 0 ? `${s.word.due - Math.floor(this.g.date()) + 1} days are over` : 'the day is over'}.`,
      );
    if (this.trade.restless(s.side)) l.push(`${S.commander.name} did not bow today.`);
    return l;
  }
}
const cap = s => s[0].toUpperCase() + s.slice(1);
