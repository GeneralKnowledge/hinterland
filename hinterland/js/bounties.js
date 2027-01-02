// A price on somebody's head, and what can be done about it. Nobody makes a price up: a city wants a gang for what it has done and for as long as it is
// angry (base/trade.js, `wanted`), and pays out of its own purse. The same three facts serve everybody: who is wanted, where their fire is, who knows.
//   at a notice board   read who is wanted; say where their fire is; hand somebody over; be paid
//   at a gang's fire    call out with empty hands, sit down, warn them, ask to be one of them (life/bandit.js), or come by night with a rope
//   on the road         whoever is led on a rope has friends, and those who were given away find out who it was
// Kept in st.book.bounties:
//   seen { gang: { x, z, day } }     fires the traveller has seen; read { gang: day } of whom they have read a notice
//   told { gang: { side, x, z, coin, day } }   whom they gave away; due { side: coin }   what a city owes them
//   owes { gang: day }               gangs that were warned; trust { gang: n }; grudge { gang: why: 'told' | 'took' }
//   cap { m, gang, name, party, x, z, yaw, day }   whoever is led on a rope
//   gone [{ m, name, day, gang, left }]   those who were let go again by a city, and are on their way back
import { hash } from 'base/random.js';
import { GEAR } from 'base/crowd.js';
import { Bandit } from './life/bandit.js';
import { wind } from './asking.js';

const { hypot, floor, round, max, min, exp, atan2, PI } = Math,
  D = (a, b) => hypot(a.x - b.x, a.z - b.z),
  CALL = 46, // metres: near enough for a gang to hear somebody call, and further than they run at anybody
  SIT = 6,
  LEASH = 1.9,
  LOST = 55,
  FRESH = 12, // days that one can say for certain that a fire is still where one saw it
  many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`,
  cap = s => s[0].toUpperCase() + s.slice(1),
  far = d => (d > 950 ? `${(d / 1000).toFixed(1).replace('.0', '')} kilometres` : `${max(1, round(d / 100)) * 100} metres`),
  any = (l, k, n = 1) => l[floor(hash(floor(k), n, 3001) * l.length)]; // prettier-ignore
const ANSWERS = [
    '“Hands. Show me both of them. All right. Come to the fire, and slowly, because we are.”',
    '“Nobody calls out, when they come here. It is quite nice. Sit down.”',
    '“It is one person. With nothing. Let them come, I want to know how that is done.”',
  ],
  SOLD = [
    '“I know what you are worth in %. We can count, out here. It is most of what we do.”',
    '“You are on the same board as I am, in %. A bit further down. Do not come any nearer, or I shall start to think about it.”',
  ],
  WHY = [
    '“The first cart was for bread. The second one was because the first had gone so well.”',
    '“I had a trade. Then there were three of us with the same trade, and two of them had shoes.”',
    '“It was not my idea. It was my idea by the time we got there.”',
    '“Somebody has to go first through the trees. I did it once, and after that they all looked at me.”',
  ],
  WAYS = [
    'They walk quite well, for somebody with their hands tied. They have done it before.',
    '“You could slacken that a bit. No? No. I should not either.”',
    '“Is it far? I only ask because I know how far it is.”',
    '“What do they give for me? Is that all? There was a year when it was more.”',
  ];

export class Bounties {
  constructor(g) {
    Object.assign(this, { g, wait: 0, calls: new Map(), trail: [], v: 0, says: 0 });
  }
  get s() {
    const { book } = this.g.st;
    return (book.bounties ??= {
      seen: {},
      read: {},
      told: {},
      due: {},
      owes: {},
      trust: {},
      grudge: {},
      cap: null,
      gone: [],
    });
  }
  get trade() {
    return this.g.roads.trade;
  }
  get cap() {
    return this.s.cap;
  }
  clear() {
    this.calls.clear();
    this.trail = [];
    this.last = null;
  }
  #city(side) {
    return this.trade.set.sides[side].name;
  }
  // Whether a gang leaves the traveller alone, for a reason of its own (wayfarers.js).
  pals(gang) {
    const { s } = this;
    return !s.grudge[gang] && (!!s.owes[gang] || this.calls.get(gang) > this.g.date());
  }

  // ---------------------------------------------------------------- the board
  // Whom a city wants, as it would nail it up: [{ G, coin, line }]
  wanted(c) {
    const { trade } = this;
    return trade.s.gangs
      .map(G => ({ G, coin: trade.prices(G.id).find(p => p.side === c.side)?.coin ?? 0 }))
      .filter(o => o.coin && !this.g.life?.pals(o.G.id))
      .sort((a, b) => b.coin - a.coin)
      .slice(0, 3)
      .map(({ G, coin }) => {
        const [x, z] = trade.s.wanted[c.side][G.id].last,
          at = { x, z },
          n = G.men.length - 1,
          e = this.g.ledger.deeds({ kind: 'robbed', by: G.id }, 1)[0],
          from = e?.node && trade.node[e.node]?.name,
          what = from ? `for the cart from ${from}${e.dead ? `, and ${e.dead === 1 ? 'one who was' : `${e.dead} who were`} with it` : ''}` : 'for what was done on the road'; // prettier-ignore
        return { G, coin, line: `${coin} coin for ${G.boss}, ${what}. Alive. Last seen ${far(D(c.at, at))} ${wind(c.at, at)} of here${n > 0 ? `, with ${n === 1 ? 'one other' : `${n} others`}` : ''}.` }; // prettier-ignore
      });
  }
  // Something of all this is to be read there, or done.
  any(c) {
    return this.wanted(c).length > 0 || this.s.due[c.side] > 0 || !!this.cap || this.#mine(c) > 0;
  }
  // What the traveller is worth there themselves.
  #mine(c) {
    return this.trade.prices('you').find(p => p.side === c.side)?.coin ?? 0;
  }
  // o: { text } what else is on that board.
  board(c, others) {
    this.g.errands.talk(() => {
      const { s, cap: C } = this,
        l = this.wanted(c),
        mine = this.#mine(c),
        day = this.g.date(),
        text = l.map(o => o.line),
        replies = [];
      for (const { G } of l) s.read[G.id] = floor(day);
      if (mine) text.push(`And, lower down: ${mine} coin for somebody on foot, with a pack. It is not a good likeness. You stand a little to one side of it.`); // prettier-ignore
      text.push(others);
      if (C) {
        const p = l.find(o => o.G.id === C.gang)?.coin ?? C.worth?.[c.side] ?? 0;
        replies.push(
          p
            ? [`Call the guard, and hand ${C.name} over for ${p} coin`, () => this.#hands(c, p)]
            : [`Call the guard, and hand ${C.name} over`, () => `The guard looks at ${C.name}, and then at the board. “Not one of ours. You could try somewhere that has been robbed.”`], // prettier-ignore
        );
      }
      if (s.due[c.side] > 0)
        replies.push([
          `Ask for what they owe you: ${floor(s.due[c.side])} coin`,
          () => this.#pays(c.side, s.due[c.side], (s.due[c.side] = 0)),
        ]);
      for (const { G, coin } of l) {
        const at = s.seen[G.id];
        if (!at || day - at.day > FRESH || s.told[G.id]) continue;
        replies.push([
          `Say where ${G.boss} has their fire, for half of it`,
          () => this.#tells(c, G, at, max(1, round(coin / 2))),
        ]);
      }
      return { name: 'The notice board', text, replies };
    });
  }
  #pays(side, n) {
    const { bag } = this.g.st,
      { due } = this.s,
      got = floor(this.trade.purses.take(this.trade.set.sides[side].seat, n));
    bag.coin += got;
    if (got < floor(n)) due[side] = (due[side] ?? 0) + n - got; // an empty purse pays late
    return got >= floor(n)
      ? `${many(got, 'coin')}, counted twice, and you sign for it with a cross next to a great many other crosses.`
      : `${many(got, 'coin')}. “That is what there is. You can see the box, if you like.” You can see the box.`;
  }
  #tells(c, G, at, coin) {
    const { s, trade } = this,
      p = trade.tip(c.side, G.id, at);
    if (!p) return '“We have nobody to send. Come back when we have been paid.”';
    s.told[G.id] = { side: c.side, x: at.x, z: at.z, coin, day: this.g.date() };
    delete s.owes[G.id];
    return `Somebody draws it with a wet finger on the table, and you move the finger. ${cap(many(p.men.length, 'guard'))} will go. “If they are there, there is ${coin} for you here. If they are not, we have had a walk.” ${G.men.length > 3 ? 'You have a feeling between the shoulders on the way out. Somebody always knows somebody.' : ''}`; // prettier-ignore
  }
  // What becomes of whoever is handed over is for the judge there to say, who is as just and as greedy as they are.
  #hands(c, coin) {
    const { s, trade, g } = this,
      C = s.cap,
      G = trade.gang(C.gang),
      day = floor(g.date()),
      { just = 0.5, greed = 0.5 } = g.law?.judge(c.side) ?? {},
      dead = g.ledger.deeds({ kind: 'robbed', by: C.gang }, 6).reduce((n, e) => n + (e.dead ?? 0), 0),
      r = hash(C.m.i, 5, 3001),
      end = r < 0.18 * min(3, dead) * (1.3 - just) ? 'hanged' : r > 1 - 0.55 * greed ? 'bought' : 'kept';
    s.cap = null;
    const said = this.#pays(c.side, coin);
    if (G && trade.s.wanted[c.side][C.gang]) trade.s.wanted[c.side][C.gang].heat *= 0.35; // they have the one they wanted
    g.ledger.note('brought in', day, c.at.x, c.at.z, {
      by: 'you',
      to: c.side,
      name: C.name,
      what: end,
      w: 2,
    });
    g.roads.world.wrong('gang', -0.15);
    if (end === 'bought' && G) s.gone.push({ m: C.m, name: C.name, gang: C.gang, day: day + 3 });
    return [
      said,
      {
        hanged: `${C.name} is taken in at the small door. They will hang, somebody says, for the ${dead === 1 ? 'one' : dead} by the road. ${C.name} looks round at you once, not angrily, more as if they had forgotten what you look like.`,
        bought: `${C.name} is taken in at the small door, and says something to the guard, and the guard laughs. You think that they know each other.`,
        kept: `${C.name} is taken in at the small door. “A year of carrying stone for the wall,” somebody says. “It is what the wall is made of, really.”`,
      }[end],
    ];
  }

  // ---------------------------------------------------------------- their fire
  // Anybody who belongs to a gang and lies there beaten, or is asleep: { o, m, G, how } or null.
  #to(st) {
    const { g, trade } = this;
    if (this.cap) return null;
    let best = null;
    for (const o of g.roads.people.list) {
      const G = o.net?.gang && !o.dead && trade.gang(o.net.gang);
      if (!G || o.p.name !== G.boss) continue;
      const d = D(o, st),
        beaten = o.fray === 'down' && d < 2.4,
        asleep = o.net.home && o.sit && !o.fray && g.date() % 1 > 0.7 && d < 3 && d > 0;
      if ((beaten || asleep) && (!best || d < best.d)) best = { o, G, d, m: G.men.find(m => m.i === o.p.id), how: beaten ? 'beaten' : 'asleep' }; // prettier-ignore
    }
    return best?.m ? best : null;
  }
  // The gang whose fire this is, if they are at home.
  #camp(st, r) {
    const { trade } = this;
    return trade.s.gangs.find(G => D(G, st) < r && !trade.s.parties.some(p => p.gang === G.id)) ?? null;
  }
  hands(st) {
    const { g, trade, s } = this,
      l = [];
    if (!trade || st.savage) return l;
    const on = this.#to(st);
    if (on)
      l.push({
        d: 0.5,
        label: on.how === 'beaten' ? `Tie ${on.G.boss}’s hands` : `Put a hand over ${on.G.boss}’s mouth`,
        act: () => this.#takes(on),
      });
    if (this.cap && D(this.cap, st) < 3.5)
      l.push({ d: 1.5, label: `Talk to ${this.cap.name}`, act: () => g.errands.talk(() => this.#captive()) });
    const G = this.#camp(st, CALL);
    if (!G || G.held || g.life?.pals(G.id) || s.grudge[G.id]) return l;
    const d = D(G, st);
    if (this.pals(G.id)) {
      if (d < SIT) l.push({ d: 0.9, label: `Talk to ${G.boss}`, act: () => g.errands.talk(() => this.#fire(G)) }); // prettier-ignore
    } else if (d > 20 && g.date() % 1 < 0.7)
      l.push({ d: 2.3, label: 'Call out, with empty hands', act: () => this.#calls(G) });
    return l;
  }
  #calls(G) {
    const { g, trade } = this,
      { st } = g,
      mine = trade.prices('you').sort((a, b) => b.coin - a.coin)[0];
    st.sword = 0;
    g.sound.whistle?.(0.7);
    if (mine && mine.coin > 9 && G.bold > 0.45 && !this.s.owes[G.id])
      return g.hint(any(SOLD, G.since, 2).replace('%', this.#city(mine.side)), 7);
    this.calls.set(G.id, g.date() + 0.12); // about as long as anybody is patient
    g.hint(any(ANSWERS, G.since + floor(g.date())), 7);
  }
  #fire(G) {
    const { g, trade, s } = this,
      { st } = g,
      { bag } = st,
      day = g.date(),
      after = trade.s.parties.filter(p => p.after === G.id && !p.homeward),
      prices = trade.prices(G.id),
      text = [
        G.loot < -10
          ? '“There is nothing to eat, so you may as well sit down.”'
          : any(
              [
                '“That is a stone. You can have it.” It is a good stone, near the fire.',
                '“We do not get many who come on purpose.”',
                '“Eat something. It is not ours, so do not thank us.”',
              ],
              G.since + floor(day),
              4,
            ),
      ],
      replies = [];
    // what the traveller really knows: that somebody is on the way, or that there is a price
    const known = prices.filter(p => s.read[G.id] !== undefined || s.told[G.id]?.side === p.side),
      told = s.told[G.id];
    if ((after.length || known.length) && !G.warned)
      replies.push([
        after.length && (s.read[G.id] !== undefined || told)
          ? `Say that ${this.#city(after[0].side)} has sent somebody, and knows about this place`
          : `Say what is on the board in ${this.#city((known[0] ?? prices[0] ?? after[0]).side)}`,
        () => this.#warns(G, after, prices),
      ]);
    if (bag.food > 0)
      replies.push([
        `Put food in the pot: ${min(3, bag.food)}`,
        () => {
          const n = min(3, bag.food);
          bag.food -= n;
          G.loot += 2.5 * n;
          s.trust[G.id] = (s.trust[G.id] ?? 0) + 1;
          return 'It goes in as it is. Somebody stirs, and somebody else says that it wants salt, and they have plainly been saying it for a year.';
        },
      ]);
    if (!st.life || st.life.out)
      replies.push(['Ask whether there is room for one more', () => this.#joins(G)]);
    replies.push(['Ask how it began', () => any(WHY, G.since * 7 + G.men.length, 3)]);
    return { name: G.boss, text, replies };
  }
  #warns(G, after, prices) {
    const { g, trade, s } = this,
      was = { x: G.x, z: G.z };
    if (!trade.shift(G)) return '“Then they know. There is nowhere else. We have looked.”';
    G.warned = floor(g.date());
    s.owes[G.id] = g.date();
    delete s.seen[G.id];
    s.trust[G.id] = (s.trust[G.id] ?? 0) + 2;
    const coin = min(floor(G.coin ?? 0), 4 + floor(hash(G.since, 8, 3001) * 6));
    if (coin > 0) {
      G.coin -= coin;
      g.st.bag.coin += coin;
    }
    // whoever is near enough to see who comes from that fire will say so
    for (const p of after) if (D(p, was) < 260) trade.want(p.side, 'you', 0.9, was.x, was.z);
    g.ledger.note('warned', floor(g.date()), was.x, was.z, { by: 'you', to: G.id, name: G.boss, side: prices[0]?.side, w: 1 }); // prettier-ignore
    return [
      `${G.boss} looks at the others, and they are already rolling up the blankets. It takes less time than it takes you to stand up.`,
      `“We are going ${wind(was, G)}, ${far(D(was, G))} or so. I tell you because you told us. Nobody here will lay a hand on you.”${coin > 0 ? ` Somebody puts ${many(coin, 'coin')} into your hand, and it is still warm.` : ''}`,
    ];
  }
  #joins(G) {
    const { g, trade, s } = this,
      hunted = trade.prices('you').length > 0;
    if (!s.owes[G.id] && !hunted && (s.trust[G.id] ?? 0) < 2 && G.men.length > 3)
      return `“And why?” says ${G.boss}. “You have a good coat. Nobody is looking for you. Come back when you are hungry, or bring something for those who are.”`;
    g.st.life = Bandit.joins(g, G);
    s.trust[G.id] = 0;
    return [
      hunted
        ? '“You are on a board yourself. Then it is the same to them whether they hang you alone or with company.”'
        : `“${G.men.length > 5 ? 'We are too many as it is' : 'We are too few as it is'},” says ${G.boss}. That turns out to be a yes.`,
      'Somebody shows you where the wood is, and where the other wood is, that one does not talk about. You are one of them now.',
    ];
  }

  // ---------------------------------------------------------------- on a rope
  #takes({ o, G, m, how }) {
    const { g, trade, s } = this,
      worth = Object.fromEntries(trade.prices(G.id).map(p => [p.side, p.coin])),
      near = g.roads.people.list.filter(q => q !== o && q.net?.gang === G.id && !q.dead && q.fray !== 'down' && D(q, o) < 9); // prettier-ignore
    // whoever is woken bites, and then the others are awake too
    if (how === 'asleep' && hash(m.i, floor(g.date()), 3002) < 0.12 + 0.1 * near.length) {
      g.hint(`${G.boss} was not asleep. Or was, and has teeth.`, 5);
      for (const q of [o, ...near]) g.roads.people.rouse(q, 'fight');
      return;
    }
    const left = trade.loses(G, m, 'you');
    m.hp = max(m.hp, 0.6);
    s.cap = { m, gang: G.id, name: m.n, party: { id: 'bound', bound: true, side: 'gang', kind: 'bound', men: [m] }, x: o.x, z: o.z, yaw: o.yaw, day: g.date(), worth, last: trade.day }; // prettier-ignore
    g.roads.people.fray.delete(o.id);
    this.trail = [];
    this.comes = left && left.men.length > 2 ? 45 + 60 * hash(m.i, 2, 3001) : 0;
    s.grudge[G.id] = 'took';
    delete s.owes[G.id];
    const best = Object.entries(worth).sort((a, b) => b[1] - a[1])[0];
    g.hint(
      `${how === 'asleep' ? `${m.n} looks at you over your own hand, and then at the others, who sleep. They get up very quietly.` : `${m.n} holds out both hands before you ask.`} ${best ? `There is a board in ${this.#city(best[0])} where they are worth ${best[1]} coin.` : 'Nobody has asked for them, as far as you know.'}`, // prettier-ignore
      9,
    );
  }
  #captive() {
    const { g, s, trade } = this,
      C = s.cap,
      G = trade.gang(C.gang),
      coin = G ? floor(G.coin ?? 0) : 0,
      replies = [
        ['Ask how it began', () => any(WHY, C.m.i, 3)],
        [
          'Untie them',
          () => {
            this.#frees();
            delete s.grudge[C.gang];
            if (G) s.owes[C.gang] = g.date();
            return [
              `${C.name} rubs their wrists, and does not run. “Why?” You do not really have an answer. “Well,” says ${C.name}. “I will think of one, then, and tell it like that.”`,
            ];
          },
        ],
      ];
    if (coin > 3)
      replies.push([
        `“What is it worth to you?”`,
        () => {
          G.coin -= coin;
          g.st.bag.coin += coin;
          this.#frees();
          s.grudge[C.gang] = 'took';
          return `“Under the flat stone by the fire,” says ${C.name}, “but I carry it on me, because of the others.” It is ${many(coin, 'coin')}, sewn into the hem. You untie one hand, and the rest they do themselves. You have not made a friend.`;
        },
      ]);
    return { name: C.name, text: [any(WAYS, C.m.i + floor(g.date() * 6), 6)], replies };
  }
  // Loose again: back to the fire, if there still is one.
  #frees() {
    const { s, trade } = this,
      C = s.cap,
      G = trade.gang(C.gang);
    s.cap = null;
    if (G) trade.rejoins(G, C.m);
    return G;
  }
  // As wayfarers.js draws people: where whoever is led is now.
  show(put) {
    const C = this.cap;
    if (C) put(C.party, C.m, { x: C.x, z: C.z, yaw: C.yaw, gear: GEAR.none, exact: true, net: null, party: null, doing: 'led' }); // prettier-ignore
  }
  #lead(dt, st) {
    const C = this.cap,
      { g, trade } = this,
      day = g.date();
    if (C.m.hp <= 0) {
      this.s.cap = null;
      return g.hint(`${C.name} is dead. They wanted them alive. So did ${C.name}.`, 7);
    }
    if (D(C, st) > LOST || day - C.last > 0.12) {
      const slept = day - C.last > 0.12 && D(C, st) <= LOST;
      if (!slept || hash(C.m.i, floor(day), 3003) < 0.55) {
        const G = this.#frees();
        return g.hint(slept ? `There is a rope by the ashes, and nobody in it. ${G ? 'The knot has been undone from the outside.' : 'It was a good rope.'}` : `${C.name} has seen that nobody was looking.`, 7); // prettier-ignore
      }
    }
    C.last = day;
    // behind the traveller, where the traveller has walked
    const t = this.trail,
      e = t.at(-1);
    if (!e || hypot(e[0] - st.x, e[1] - st.z) > 0.5) t.push([st.x, st.z]);
    if (t.length > 14) t.shift();
    const [x, z] = t[max(0, t.length - 1 - round(LEASH / 0.5))],
      d = hypot(x - C.x, z - C.z),
      near = D(C, st) < LEASH * 0.8,
      want = d < 0.3 || near ? 0 : min(6, max(0.8, d * 2));
    this.v += (want - this.v) * (1 - exp(-dt * 5));
    const go = min(d, this.v * dt);
    if (d > 0.01) {
      C.x += ((x - C.x) / d) * go;
      C.z += ((z - C.z) / d) * go;
    }
    const to = this.v > 0.4 ? atan2(-(x - C.x), -(z - C.z)) : atan2(-(st.x - C.x), -(st.z - C.z)),
      turn = ((((to - C.yaw + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;
    C.yaw += turn * (1 - exp(-dt * 6));
    // the others have found the place empty by now
    if (this.comes > 0 && (this.comes -= dt) <= 0) {
      const G = trade.gang(C.gang);
      if (G) this.#waylay(G);
    }
  }
  // They lie down beside the road that the traveller will most likely take. It is a raid like any other of theirs.
  #waylay(G) {
    const { trade, g } = this,
      { st } = g,
      q = { ...trade.nearest(st.x, st.z) };
    Object.assign(q, trade.on(q.i, q.m));
    if (q.d > 260 || D(G, st) > 1500) return false;
    const w = trade.ways[q.i],
      on = trade.on(q.i, min(w.long, q.m + 2)),
      ahead = (on.x - q.x) * -Math.sin(st.yaw) + (on.z - q.z) * -Math.cos(st.yaw) > 0 ? 1 : -1,
      m = q.m + 130 * ahead;
    return !!trade.raid(
      G,
      q.i,
      m > 15 && m < w.long - 15 ? m : max(15, min(w.long - 15, q.m - 130 * ahead)),
      58,
    );
  }

  // ---------------------------------------------------------------- what comes of it
  // trade.onBroken: paid is what each city gave for them.
  broken(G, by, paid = []) {
    const { s } = this,
      t = s.told[G.id];
    if (by === 'you') for (const { side, coin } of paid) if (s.read[G.id] !== undefined) s.due[side] = (s.due[side] ?? 0) + round(coin / 2); // prettier-ignore
    if (t && by === t.side) {
      s.due[t.side] = (s.due[t.side] ?? 0) + t.coin;
      this.g.roads.onNews?.(`They say that ${this.#city(t.side)} has found ${G.boss}’s fire, and that nobody got away from it. There is ${t.coin} coin for you at the board there.`, 9); // prettier-ignore
    }
    for (const k of ['told', 'owes', 'trust', 'grudge', 'read', 'seen']) delete s[k][G.id];
  }
  // trade.onFound: a city's people stand where they were told to go.
  found(p, G, there) {
    const { s } = this,
      t = G && s.told[G.id];
    if (!t || t.side !== p.side) return;
    if (!there) {
      delete s.told[G.id];
      return this.g.roads.onNews?.(`They say that ${many(p.men.length, 'guard')} from ${this.#city(p.side)} stood round some cold ashes, and that one of them has asked who it was that said so.`, 8); // prettier-ignore
    }
    t.found = floor(this.g.date());
  }
  // What a gang that has come for the traveller calls out, if it has a reason.
  cry(gang) {
    const why = this.s.grudge[gang];
    if (why === 'took' && this.cap) return '“Let go of the rope!”';
    return why === 'told' ? '“That is the one who told them where we sleep.”' : null;
  }
  #dawn(day) {
    const { s, trade, g } = this;
    for (const o of [...s.gone])
      if (day >= o.day) {
        s.gone.splice(s.gone.indexOf(o), 1);
        const G = trade.gang(o.gang);
        if (G && trade.rejoins(G, o.m)) {
          s.grudge[G.id] = 'took';
          g.roads.onNews?.(
            `They say that ${o.name} has been seen on the road again. It must have cost somebody something.`,
            7,
          );
        }
      }
    for (const id of Object.keys(s.told)) {
      const t = s.told[id],
        G = trade.gang(id);
      if (!G) delete s.told[id];
      else if (t.found !== undefined && day > t.found) {
        // some of them got away, and the city has seen enough of them to pay for it; and they have had time to think about who it was
        s.due[t.side] = (s.due[t.side] ?? 0) + round(t.coin / 2);
        delete s.told[id];
        trade.shift(G);
        if (hash(G.since, day, 3004) < 0.6) s.grudge[id] = 'told';
      } else if (day - t.day > 9) delete s.told[id];
    }
    for (const id of Object.keys(s.grudge)) {
      const G = trade.gang(id);
      if (!G) delete s.grudge[id];
      else if (!this.cap && hash(G.since, day, 3005) < 0.3) this.#waylay(G);
    }
    for (const k of ['seen', 'owes', 'trust', 'read']) for (const id of Object.keys(s[k])) if (!trade.gang(id)) delete s[k][id]; // prettier-ignore
  }
  update(dt, { playing = true } = {}) {
    const { g, trade } = this,
      { st } = g;
    if (!trade || !playing) return;
    if (this.cap && !st.out) this.#lead(dt, st);
    if ((this.wait -= dt) > 0) return;
    this.wait = 1;
    const day = floor(g.date());
    if (this.last !== undefined && this.last !== null && day > this.last) this.#dawn(day);
    this.last = day;
    // a fire that one has seen with one's own eyes
    const G = this.#camp(st, 70);
    if (G) this.s.seen[G.id] = { x: G.x, z: G.z, day: g.date() };
  }
}
