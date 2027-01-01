// A merchant's life: one cart, somebody to pull it, and what one remembers of prices. The cart is a real one on real roads (Trade.cart), so gangs
// wait for it and armies stop it; what is bought and sold comes out of the towns' own stores and goes into them (goods.js). One knows only the prices
// one has seen, or been told by other drivers on the road, and they were true on the day.
import { cities } from '../cities.js';
import { hash } from 'base/random.js';
import { dress } from '../wares.js';
import { D, wind } from '../asking.js';
import { GOODS, NAMES, buying, selling, spare, count, named, word } from './goods.js';

const HOLDS = [24, 40],
  WAGE = 1, // a guard's, for a day
  HIRE = 3, // and to get up from the table in the first place
  CART = 18,
  BIGGER = 45;
const KINDS = Object.keys(GOODS),
  rand = (k, n = 1) => hash(k, n, 1571),
  n1 = (n, one, many = one + 's') => (n === 1 ? `one ${one}` : `${n} ${many}`),
  reach = n => (n.kind === 'town' ? (n.r ?? 100) : n.kind === 'city' ? 330 : 45);

// Gangs that live near the way from one place to another.
const between = (trade, a, b) =>
  trade.s.gangs
    .map(G => {
      const dx = b.x - a.x,
        dz = b.z - a.z,
        u = Math.max(0, Math.min(1, ((G.x - a.x) * dx + (G.z - a.z) * dz) / (dx * dx + dz * dz)));
      return { G, d: Math.hypot(G.x - a.x - dx * u, G.z - a.z - dz * u) };
    })
    .filter(e => e.d < 700)
    .sort((p, q) => p.d - q.d)
    .map(e => e.G);

// The town with the best story: it has made something, and there is a hungry one within a day's walk, with somebody in between.
function best(trade) {
  const { s, set } = trade,
    towns = set.nodes.filter(n => n.kind === 'town' && n.craft && s.nodes[n.id].folk > 8);
  let l = null;
  for (const a of towns) {
    const A = s.nodes[a.id],
      made = Math.min(12, spare(a, A, a.craft));
    if (made < 5) continue;
    for (const b of towns) {
      if (b === a || D(a, b) > 2300 || !trade.route(a.id, b.id)) continue;
      const B = s.nodes[b.id],
        gain = selling(b, B, a.craft, made) - buying(a, A, a.craft, made),
        gangs = between(trade, a, b),
        v =
          Math.min(2, Math.max(0, gain) / 6) +
          2.2 * B.hunger +
          (gangs.length ? 1.2 : 0) +
          (B.trader ? 0 : 0.7) +
          (s.war ? 0.4 : 0) -
          D(a, b) / 2300;
      if (!l || v > l.v) l = { v, a, b, G: gangs[0] };
    }
  }
  return l;
}

export class Merchant {
  static id = 'merchant';
  static title = 'A merchant';
  static about =
    'One cart, somebody to pull it, and a town two hills away that needs what this one has too much of. So does whoever lives between them.';
  static score() {
    return trade => best(trade)?.v ?? -1;
  }
  static begin(g) {
    const { trade } = g.roads,
      towns = trade.set.nodes.filter(n => n.kind === 'town'),
      { a, b, G } = best(trade) ?? { a: towns[0], b: towns[1] };
    dress(g.st, 'cloak', 'red');
    g.st.bag.coin += 26;
    // where the road to the other town leaves this one, clear of the houses
    const [[i, on]] = trade.route(a.id, b.id),
      w = trade.ways[i],
      at = [0, 10, 20, 30, 40, 50, 60]
        .map(m => trade.on(i, on ? m : w.long - m))
        .sort((p, q) => Math.abs(D(p, a) - 46) - Math.abs(D(q, a) - 46))[0],
      p = trade.cart(trade.s.nodes[a.id].side, at.x, at.z),
      s = {
        kind: 'merchant',
        name: trade.name('life'),
        town: a.id,
        first: b.id,
        gang: G?.name ?? null,
        cart: p.id,
        led: p.men[0].n, // who pulls it
        hold: 0,
        know: {},
        good: {}, // places that have reason to think well of one
        warned: [],
        men: p.men.map(m => m.n),
        day: Math.floor(g.date()),
        spent: 0,
        got: 0,
      };
    for (const n of [a, b, trade.node[trade.set.sides[trade.s.nodes[a.id].side].seat]])
      s.know[n.id] = {
        day: s.day - (n === a ? 0 : 1 + Math.floor(3 * rand(g.st.seed, 3))),
        ...seen(trade, n),
      };
    return s;
  }

  constructor(g, s) {
    Object.assign(this, { g, s, wait: 0, quiet: 0 });
    this.kind = 'merchant';
    this.from = g.roads.trade.node[s.town];
  }
  get name() {
    return this.s.name;
  }
  get side() {
    return this.trade.s.nodes[this.s.town].side;
  }
  get trade() {
    return this.g.roads.trade;
  }
  get home() {
    return { x: this.from.x, z: this.from.z };
  }
  // The cart, as long as nobody has taken it.
  get cart() {
    const p = this.s.cart && this.trade.party(this.s.cart);
    return p?.kind === 'cart' ? p : null;
  }
  get hold() {
    return HOLDS[this.s.hold];
  }
  start() {
    const { x, z } = this.cart ?? this.home;
    const a = Math.atan2(x - this.from.x, z - this.from.z) + 0.5; // on the town's side of it, looking out along the road
    return { x: x - Math.sin(a) * 4, z: z - Math.cos(a) * 4, yaw: a + Math.PI, pitch: 0 };
  }
  opening() {
    const { s, trade, from } = this,
      b = trade.node[s.first],
      B = trade.s.nodes[b.id];
    return [
      `You are ${s.name}, of ${from.name}. As of last week you are also a merchant: that is, you have a cart, and it is paid for.`,
      `${s.led} pulls it. You offered to take turns. It was the wrong thing to say.`,
      `${from.name} has more ${NAMES[from.craft]} than it can use. ${b.name}, ${wind(from, b)} of here, has none${B.hunger > 0.25 ? ', and is short of bread as well' : ''}. It has been like that for years, and somebody always meant to do something about it.`,
      ...(s.gang
        ? [
            `${s.gang} live somewhere along the way. They have never needed a merchant. They have often needed a cart.`,
          ]
        : []),
      `You have ${this.g.st.bag.coin} in coin. The cart stands beside you, and it is empty.`,
    ];
  }

  // ---------------------------------------------------------------- at the cart
  // The town, farm or city the cart stands at.
  #here(at = this.cart) {
    if (!at) return null;
    const { trade } = this;
    let l = null;
    for (const n of trade.set.nodes) {
      const d = D(n, at);
      if (d < reach(n) && trade.s.nodes[n.id].folk > 1 && (!l || d < l.d)) l = { n, d };
    }
    return l?.n ?? null;
  }
  hands(st) {
    const { cart, g } = this;
    if (cart)
      return D(cart, st) < 6.5 && !cart.fight
        ? [
            {
              d: 0.5,
              label: this.#here() ? 'Buy and sell' : 'Your cart',
              act: () => g.errands.talk(() => this.#counter()),
            },
          ]
        : [];
    const n = this.#here(st);
    return n && n.kind !== 'farm' && D(n, st) < (n.kind === 'city' ? 330 : 40)
      ? [{ d: 4, label: 'Ask about a cart', act: () => g.errands.talk(() => this.#another(n)) }]
      : [];
  }
  #counter() {
    const { cart, trade, g, s } = this,
      { bag } = g.st,
      n = this.#here(),
      replies = [];
    if (!cart) return { name: 'The road', text: ['The cart is gone.'], replies };
    const status = () =>
        `On the cart: ${named(cart.load)}. There is room for ${this.hold - count(cart.load)} more. You have ${bag.coin} in coin.`,
      say = (...l) => [...l, status()];
    if (!n)
      return {
        name: 'Your cart',
        text: [status(), `${s.led} is sitting on the shaft, and looking at the road.`],
        replies: [],
      };
    const N = trade.s.nodes[n.id];
    s.know[n.id] = { day: Math.floor(g.date()), ...seen(trade, n) };
    if (g.roads.opinion(N.side) < -0.45)
      return {
        name: n.name,
        text: ['Nobody comes out to look at what you have. Nobody goes in, either. They stand there.'],
        replies,
      };
    for (const k of KINDS) {
      const have = Math.floor(cart.load[k] ?? 0);
      if (!have) continue;
      const coin = selling(n, N, k, have);
      replies.push([
        `Sell ${have} of ${NAMES[k]} for ${coin}`,
        () => {
          this.#sold(n, N, k, have, coin);
          return say(
            k === 'food' && N.hunger > 0.3
              ? 'It is off the cart before you have finished counting. Nobody argues about the price, and nobody looks at you either.'
              : `${coin}, then. They would have paid it for less, or less for it. You will never know.`,
          );
        },
      ]);
      if (k === 'food' && N.hunger > 0.3)
        replies.push([
          `Let them have the food for ${Math.floor(coin / 3)}`,
          () => {
            this.#sold(n, N, k, have, Math.floor(coin / 3));
            s.good[n.id] = (s.good[n.id] ?? 0) + 1;
            g.roads.world.wrong(N.side, 0.06);
            return say('Somebody asks for your name, and says it over to the others. It will be known here.');
          },
        ]);
    }
    for (const k of KINDS) {
      const room = this.hold - count(cart.load);
      let much = Math.min(room, spare(n, N, k), 16);
      while (much > 0 && buying(n, N, k, much) > bag.coin) much--;
      if (much < 1) continue;
      const coin = buying(n, N, k, much);
      replies.push([
        `Buy ${much} of ${NAMES[k]} for ${coin}: ${word(n, N, k)} here`,
        () => {
          bag.coin -= coin;
          s.spent += coin;
          N.stock[k] -= much;
          cart.load[k] = (cart.load[k] ?? 0) + much;
          return say(`${s.led} puts the heavy things over the axle, and then moves all of it again.`);
        },
      ]);
    }
    if (n.kind !== 'farm') {
      const guards = cart.men.length - 1;
      if (guards < 5 && bag.coin >= HIRE)
        replies.push([
          `Take on a guard: ${HIRE} now, and ${WAGE} a day`,
          () => {
            bag.coin -= HIRE;
            const m = trade.join(cart);
            s.men.push(m.n);
            return say(`${m.n} will come. ${m.n} has a sword, and has been told which end.`);
          },
        ]);
      if (guards > 0)
        replies.push([
          'Pay off a guard',
          () => {
            const m = cart.men.pop();
            cart.count = cart.men.length;
            s.men = cart.men.map(q => q.n);
            return say(`${m.n} shakes your hand, and is in the inn before you have let go of it.`);
          },
        ]);
      if (!s.hold && bag.coin >= BIGGER)
        replies.push([
          `Have the cart made bigger, for ${BIGGER}`,
          () => {
            bag.coin -= BIGGER;
            s.hold = 1;
            return say(
              `It holds nearly twice as much. ${s.led} walks round it, and says nothing for some time.`,
            );
          },
        ]);
    }
    replies.push(['Ask what is new', () => g.roads.news(Math.floor(Math.random() * 7))]);
    const dear = KINDS.filter(k => ['dear', 'very dear'].includes(word(n, N, k)));
    return {
      name: n.name,
      text: [
        N.hunger > 0.5
          ? 'People come out when they hear a cart. They look at it, and not at you.'
          : dear.length
            ? `They are short of ${dear.map(k => NAMES[k]).join(' and ')} here.`
            : 'They have what they need here, and say so.',
        status(),
      ],
      replies,
    };
  }
  #sold(n, N, k, much, coin) {
    const { cart, g, s } = this;
    g.st.bag.coin += coin;
    s.got += coin;
    cart.load[k] -= much;
    N.stock[k] += much;
    if (k === 'food') N.hunger = Math.max(0, N.hunger - 0.015 * much);
  }
  // Without a cart one is somebody who talks about carts.
  #another(n) {
    const { s, g, trade } = this,
      { bag } = g.st,
      take = (coin, answer) => () => {
        bag.coin -= coin;
        const p = trade.cart(trade.s.nodes[n.id].side, g.st.x + 3, g.st.z + 2);
        Object.assign(s, { cart: p.id, led: p.men[0].n, men: p.men.map(m => m.n), hold: 0 });
        return `${answer} ${s.led} comes with it, to pull.`;
      };
    if (this.cart) return { name: n.name, text: ['It stands outside. Look after this one.'], replies: [] };
    return {
      name: n.name,
      text: [
        '“A cart? There is one behind the barn. It has all its wheels, but not from the same cart.”',
        `You have ${bag.coin} in coin.`,
      ],
      replies:
        bag.coin >= CART
          ? [[`Buy it, for ${CART}`, take(CART, 'You count it out.')]]
          : (s.good[n.id] ?? 0) > 0
            ? [
                [
                  'Say that you have nothing',
                  take(0, '“You let us have bread when you could have had our shirts. Take it.”'),
                ],
              ]
            : [
                [
                  'Offer to pay for it later',
                  () => `“Later is a long way from here.” It is ${CART}, and it stays behind the barn.`,
                ],
              ],
    };
  }

  // ---------------------------------------------------------------- on the road
  tell(line) {
    (this.s.news ??= []).push(line);
  }
  // It comes along behind, as fast as anybody can pull it, and waits outside a city's gate.
  #lead() {
    const { cart: p, g } = this,
      { st } = g;
    if (!p || p.fight || st.out) return;
    const city = this.trade.set.nodes.find(n => n.kind === 'city' && D(n, st) < 262);
    let { x, z } = st;
    if (city) {
      const far = ([u, v]) => Math.hypot(city.x + u - p.x, city.z + v - p.z),
        [u, v] = cities[city.id].gates.map(g => g.at(24, 5)).reduce((a, b) => (far(b) < far(a) ? b : a));
      x = city.x + u;
      z = city.z + v;
    }
    const far = Math.hypot(x - p.x, z - p.z),
      gap = city ? 0 : 6;
    p.px = p.x;
    p.pz = p.z;
    if (far > gap + 3) {
      const k = far > 60 ? (far - gap) / far : Math.min((far - gap) / far, 5 / far);
      p.x += (x - p.x) * k;
      p.z += (z - p.z) * k;
      p.yaw = Math.atan2(p.x - x, p.z - z);
    }
    if (!city && far <= 60) [p.px, p.pz] = [p.x, p.z];
    Object.assign(p, { goal: [p.x, p.z], legs: null, wait: 1e9 });
  }
  update(dt, how) {
    const { s, g, trade } = this,
      { st } = g;
    if ((this.wait -= dt) > 0) return;
    this.wait = 1;
    const day = Math.floor(g.date()),
      p = s.cart ? trade.party(s.cart) : null;
    if (s.cart && p?.kind !== 'cart') this.#lost(p);
    this.#lead();
    const { cart } = this;
    if (cart && !cart.fight) {
      const now = cart.men.map(m => m.n),
        gone = s.men.filter(n => !now.includes(n));
      if (gone.length) {
        this.tell(`${gone.join(' and ')} will not be coming any further.`);
        if (gone.includes(s.led)) [s.led] = now;
      }
      s.men = now;
      for (; s.day < day; s.day++) {
        const guards = cart.men.length - 1;
        for (let i = 0; i < guards; i++) {
          if (st.bag.coin >= WAGE) st.bag.coin -= WAGE;
          else {
            const m = cart.men.pop();
            this.tell(`${m.n} has not been paid, and has gone home. It was put quite politely.`);
          }
        }
        cart.count = cart.men.length;
        s.men = cart.men.map(m => m.n);
      }
    }
    s.day = day;
    // one sees what a place is short of by walking through it, and the drivers one meets have been somewhere
    const here = this.#here(st);
    if (here) s.know[here.id] = { day, ...seen(trade, here) };
    for (const o of trade.s.parties) {
      if (o.kind !== 'cart' || o.own || o.fight || D(o, st) > 14 || !trade.node[o.from]) continue;
      const at = trade.node[o.homeward ? o.to : o.from],
        was = s.know[at.id];
      if (was?.day >= day - 1) continue;
      s.know[at.id] = { day: day - 1, ...seen(trade, at), by: o.men[0].n };
      const k =
        KINDS.find(k => s.know[at.id][k] === 'very dear') ?? KINDS.find(k => s.know[at.id][k] === 'dear');
      this.tell(
        k
          ? `${o.men[0].n} has come from ${at.name}, and says that ${NAMES[k]} is ${s.know[at.id][k]} there.`
          : `${o.men[0].n} has come from ${at.name}. There is nothing they need there, except a new song.`,
      );
    }
    // a place that has been fed looks out for whoever did it
    if (cart)
      for (const o of trade.s.parties) {
        if (o.kind !== 'gang' || o.homeward || !o.goal === !o.lying || s.warned.includes(o.id)) continue;
        const at = o.lying ? o : { x: o.goal[0], z: o.goal[1] },
          friend = trade.set.nodes.find(n => s.good[n.id] && D(n, at) < 1100);
        if (!friend || D(at, st) > 900) continue;
        s.warned.push(o.id);
        this.tell(
          `Somebody from ${friend.name} has run after you. There are ${o.men.length} people lying beside the road, ${wind(st, at)} of here.`,
        );
      }
    s.warned = s.warned.filter(id => trade.party(id));
    if (how.playing && s.news?.length && --this.quiet <= 0) {
      g.hint(s.news.shift(), 8);
      this.quiet = 9;
    }
  }
  #lost(p) {
    const { s, trade, g } = this,
      [e] = g.ledger.deeds({ kind: 'robbed', since: s.day - 2 }, 1),
      G = trade.gang(e?.by);
    if (p) p.wait = 0; // they run for the nearest house
    s.cart = null;
    s.men = [];
    this.tell(
      p?.men.some(m => m.n === s.led && m.hp > 0)
        ? `The cart is gone, and what was on it. ${s.led} got away, by letting go of it.`
        : `The cart is gone, and what was on it. ${s.led} did not get up.`,
    );
    if (G)
      this.tell(
        `It was ${G.name}. They live ${wind(g.st, G)} of here, and what they took will be lying round their fire.`,
      );
  }

  // ---------------------------------------------------------------- what others see and say of it
  says(p, n, net) {
    const { s } = this;
    if (!net?.own) return null;
    const l =
      p.name === s.led
        ? ['Walk in front, if you want to talk. I have no breath for shouting.', 'It pulls to the left. So do I, by now.', 'I had a brother who went to sea. He says it is like this, but wet.', 'If anybody comes out of the trees, I was never your friend.']
        : ['Quiet road. I do not like that in a road.', 'I was going to be a potter.', 'Is there supper in this, or only wages?', 'If there are more than four of them, we should talk about it.']; // prettier-ignore
    return l[Math.floor(rand(p.id, n) * l.length)];
  }
  loads() {
    const { cart } = this;
    return cart && count(cart.load) ? [`${named(cart.load)} on the cart`] : [];
  }
  notes() {
    const { s, trade, cart } = this,
      day = Math.floor(this.g.date()),
      l = [
        `You are ${s.name}, a merchant from ${this.from.name}. ${cart ? `Your cart carries ${named(cart.load)}, with ${cart.men.length > 1 ? n1(cart.men.length - 1, 'guard') : 'nobody to guard it'}.` : 'You have no cart. They can be had in any town.'}`,
        `You have paid out ${s.spent} for goods, and taken ${s.got}.`,
      ];
    for (const id of Object.keys(s.know)
      .sort((a, b) => s.know[b].day - s.know[a].day)
      .slice(0, 8)) {
      const K = s.know[id],
        old = day - K.day,
        say = w =>
          KINDS.filter(k => w.includes(K[k]))
            .map(k => NAMES[k])
            .join(', ');
      const cheap = say(['cheap']),
        dear = say(['dear', 'very dear']);
      l.push(
        `${trade.node[id].name}, ${old < 1 ? 'today' : old < 2 ? 'yesterday' : `${old} days ago`}${K.by ? `, from ${K.by}` : ''}: ${[cheap && `${cheap} cheap`, dear && `${dear} dear`].filter(Boolean).join('; ') || 'nothing out of the ordinary'}.`,
      );
    }
    return l;
  }
  marks() {
    const { cart } = this;
    return cart
      ? [{ x: cart.x, z: cart.z, name: 'Your cart', mark: 'ruin', note: named(cart.load), m: 60, dot: 60 }]
      : [];
  }
}
// What one can see of a place's prices by standing in it.
function seen(trade, n) {
  return Object.fromEntries(KINDS.map(k => [k, word(n, trade.s.nodes[n.id], k)]));
}
