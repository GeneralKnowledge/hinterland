// A king's life: the seat of a city, and whoever comes up to it in the morning. Nobody comes with a made-up trouble: it is a town that really is
// hungry, a cart that really was robbed, a commander whose armoury really is empty (base/trade.js). What is ordered is really done, by carts,
// guards and hunters who can fail, and what is not done is held against one: towns go over to the other side, and a commander can take the seat.
import { hash } from 'base/random.js';
import { GEAR } from 'base/crowd.js';
import { seatOn } from 'base/seat.js';
import { Leaf } from 'base/leaf.js';
import { dress } from '../wares.js';
import { CITIES } from '../lands.js';
import { THRONE } from '../city.js';
import { D, wind } from '../asking.js';
import { told } from '../told.js';

const TAX = [0.12, 0.45, 0.9], // how greedy that makes one, as base/trade.js counts it
  ROADS = [0.2, 0.55, 0.9], // how just
  STANCE = [0.1, 0.5, 0.9], // how bold
  WORTH = [0.35, 0.7, 1.2], // coin a day from each town that pays
  RIDE = 3, // what it costs a day to have guards on every road
  ARMS = 20,
  GIFT = 25,
  SEAT = Math.PI / 4,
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
      side = [...trade.sides].sort(
        (a, b) => King.#trouble(trade.set, trade, g.ledger, b) - King.#trouble(trade.set, trade, g.ledger, a),
      )[0],
      S = trade.s.sides[side],
      name = trade.name('life'),
      was = S.ruler?.name ?? trade.name('life');
    g.st.sword = 0;
    dress(g.st, 'cloak', 'yellow');
    dress(g.st, 'head', 'bare');
    const o = {
      kind: 'king',
      name,
      side,
      was,
      is: rand(g.st.seed) < 0.5 ? 'uncle' : 'aunt',
      chest: 40,
      tax: 1,
      roads: 1,
      stance: 1,
      day: Math.floor(g.date()) - 1,
      since: Math.floor(g.date()),
      read: g.ledger.deeds({}, 1)[0]?.id ?? 0,
      court: [],
      last: {}, // when each kind of trouble was last heard, by kind and place
      spared: {}, // towns that pay nothing, until when
      word: null, // where one has said one would go: { town, due }
      fallen: null,
    };
    trade.enthrone(side, { name, bold: STANCE[1], just: ROADS[1], greed: TAX[1] });
    return o;
  }

  constructor(g, s) {
    Object.assign(this, { g, s, wait: 0, answer: null, sits: false });
    const { set } = g.roads.trade;
    this.kind = 'king';
    this.seat = set.nodes.find(n => n.id === set.sides[s.side].seat);
    this.at = CITIES.find(c => c.id === this.seat.id);
    this.home = { x: this.at.x, z: this.at.z };
    this.leaf = new Leaf({
      title: `The seat of ${this.seat.name}`,
      lines: () => this.#page(),
      onShut: () => this.#rise(),
    });
    this.trade.onFallen = (id, by) => id === s.side && this.#fall(by);
  }
  get name() {
    return this.s.name;
  }
  get side() {
    return this.s.side;
  }
  get trade() {
    return this.g.roads.trade;
  }
  get S() {
    return this.trade.s.sides[this.s.side];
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
    this.trade.onFallen = null;
    this.leaf.el.remove();
  }
  // A place on the hill, so far from its middle and so far round.
  #spot(r, a) {
    return { x: this.at.x + Math.cos(a) * r, z: this.at.z + Math.sin(a) * r };
  }
  start() {
    const p = this.#spot(33, SEAT + 0.05);
    return {
      ...p,
      y: this.at.y + 14,
      drop: true,
      yaw: Math.atan2(p.x - this.at.x, p.z - this.at.z) + Math.PI,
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
        `You are ${s.name}, and since this morning you rule ${this.seat.name}. ${s.was}, your ${s.is}, had the seat before you and left it warm, and not much else: ${Math.floor(s.chest)} in coin, ${this.#bread()}, arms for ${Math.round(S.arms)}.`,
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
    l.push(
      `${this.called(this.rival)} ${v < -0.4 ? 'is only waiting for a reason' : v < -0.15 ? 'does not like you, and did not like your ' + s.is : 'has sent nobody, which is polite'}.`,
      'People come up in the morning. Sit, and hear them. What you order is done by carts and guards, on real roads, and may go wrong there.',
    );
    return l;
  }
  #bread() {
    const n = Math.round(this.K.food / 11);
    return n > 40 ? 'bread for the whole winter' : n < 2 ? 'hardly any bread' : `bread for ${n} days`;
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
    return l.sort((a, b) => b.w - a.w).slice(0, 4);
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
        s.chest -= cost;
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
                const got = trade.relief(s.side, q.town, 18, 3);
                if (!got) return 'The carts are ready, but no road goes there today.';
                loyal(0.15);
                return `A cart is loaded while you watch. ${got} sacks, and three guards. If it gets there, it will be spoken of. If it does not, that will be too.`;
              },
            ],
            s.word === null && come,
            [
              'Let them keep what they owe, for thirty days',
              () => {
                s.spared[q.town] = day + 30;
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
                s.spared[q.town] = day + 40;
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
                trade.want(s.side, q.gang, 6, ...q.at);
                loyal(0.12);
                return `${S.commander?.name ?? 'Somebody'} nods to somebody, who nods to somebody else. They go out through the gate before noon.`;
              },
            ],
            s.chest >= 8 && [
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
            s.chest >= ARMS && [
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
                S.commander = null;
                (S.empty ??= {}).commander = trade.day;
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
            s.chest >= GIFT && [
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
  // ---------------------------------------------------------------- the seat
  #page() {
    const { s, S, K, trade } = this,
      l = [],
      say = (text, small) => l.push({ text, small }),
      turn = () => this.leaf.start();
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
      `${Math.floor(s.chest)} in coin, ${this.#bread()}, ${Math.round(S.men)} guards and arms for ${Math.round(S.arms)}.`,
    );
    for (const n of this.#own()) {
      const N = trade.s.nodes[n.id];
      l.push({
        text: n.name,
        mark: N.loyal * 2 - 1,
        small: `${Math.round(N.folk)} people${N.hunger > 0.5 ? ', starving' : N.hunger > 0.2 ? ', hungry' : ''}${s.spared[n.id] > this.g.date() ? ', paying nothing for now' : ''}`,
      });
    }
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
    const d = D(this.#spot(31, SEAT), st);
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
    const p = this.#spot(31, SEAT),
      { st, one } = this.g;
    Object.assign(st, { x: p.x, z: p.z, yaw: Math.atan2(this.at.x - p.x, this.at.z - p.z) });
    one.place(st, st.yaw);
    this.sits = true;
    this.answer = null;
    this.sure = false;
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
    if (D(st, this.at) < 262) {
      // inside the walls there are guards enough: these wait at the gate that is nearest
      const a = Math.round(Math.atan2(st.z - this.at.z, st.x - this.at.x) / (Math.PI / 2)) * (Math.PI / 2),
        q = this.#spot(268, a);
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
      for (const n of this.#own()) {
        const N = trade.s.nodes[n.id];
        if (!(s.spared[n.id] > s.day)) s.chest += WORTH[s.tax] * (1 - N.hunger) * (N.loyal > 0.15 ? 1 : 0.3);
      }
      s.chest -= s.roads === 2 ? RIDE : 0;
      if (s.chest < 0) {
        s.chest = 0;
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
  #fall(by) {
    const { s, g, trade } = this;
    if (s.fallen) return;
    s.fallen = { by: by.name, day: Math.floor(g.date()) };
    s.court = [];
    if (this.sits) this.#rise();
    trade.want(s.side, 'you', 5, this.at.x, this.at.z);
    const c = g.cities.find(q => q.name === this.at.id);
    if (c) c.world.s.you.city = -0.6;
    this.tell(
      `${by.name} is sitting in your seat. It was quick, and most of the guard helped. You had better not be found here.`,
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
    const { s, at } = this;
    if (!this.open || s.fallen) return;
    s.court.forEach((q, i) => {
      const { x, z } = this.#spot(37 + 1.6 * (i >> 1), SEAT + ((i % 2 ? 1 : -1) * (i ? 1.3 : 0)) / 37),
        id = 2000 + i;
      this.folk ??= {};
      const p = (this.folk[i] ??= { id, folk: 'city', job: 'guest', home: null, health: 1, bold: 0, grudge: {}, parents: [] }); // prettier-ignore
      if (p.name !== q.name)
        Object.assign(p, { name: q.name, born: -26 - 34 * rand(q.name.length * 31 + i, s.day), health: 1, dead: false, dye: Math.floor(14 * rand(i, s.day + 5)) }); // prettier-ignore
      add(p, {
        x,
        z,
        yaw: Math.atan2(x - at.x, z - at.z),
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
            ? ['Long may you sit.', `My mother says ${s.was} would have taken twice as much.`]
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
      `${Math.floor(s.chest)} in coin, ${Math.round(S.men)} guards.`,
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
