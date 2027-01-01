// A fisherman's life: a hut by a lake in the forest, a boat that is not paid for, somebody who mends the nets, and a town that eats what is caught.
// Nothing here is made up beside the world: whoever the boat is owed to is the one who really drives that town's cart (base/trade.js), and if they
// are killed on the road the debt goes to their kin. Fish that is sold goes into the town's store; fish that is sent to the city goes on the real cart.
import { hash } from 'base/random.js';
import { shares, WEALD } from '../lands.js';
import { loneNear } from '../lone.js';
import { D, wind } from '../asking.js';
import { dress } from '../wares.js';
import { Water } from './water.js';
import { KINDS, stocked, daily, full, count, feeds, named, worth, netted } from './fish.js';

const OWED = 36,
  DAYS = 6,
  EAT = 2, // what the two of them eat in a day
  BACK = 10; // what it costs besides to get the boat back
const KIN = [
  ['sister', -29],
  ['brother', -31],
  ['father', -61],
  ['mother', -58],
  ['wife', -34],
  ['husband', -37],
];
const n1 = (n, one, many = one + 's') => (n === 1 ? `one ${one}` : `${n} ${many}`),
  cap = s => s[0].toUpperCase() + s.slice(1),
  ago = d => (d < 1 ? 'today' : d < 2 ? 'yesterday' : `${Math.round(d)} days ago`);

// Where a fisherman can live and walk to a town with a basket: the nearest hut to any town, and that town.
export function place(set) {
  let best = null;
  for (const o of loneNear(-600, 3000, 5200)) {
    if (o.kind !== 'fish') continue;
    for (const n of set.nodes) {
      if (n.kind !== 'town' || shares(n.x, n.z)[WEALD] < 0.6) continue;
      const d = D(n, o);
      if (!best || d < best.d) best = { hut: o, town: n, d };
    }
  }
  return best;
}
// The driver of this town who was killed on the road last, if that was not long ago.
const slain = (book, town, since) => book.deeds({ kind: 'trader killed', to: town, since }, 1)[0];
const lairs = (trade, at, r = 1900) =>
  trade.s.gangs.filter(G => D(G, at) < r).sort((a, b) => D(a, at) - D(b, at));

export class Fisher {
  static id = 'fisher';
  static title = 'A fisherman';
  static about =
    'A hut by a forest lake, a boat that is not paid for yet, and a small town that would like something to eat.';
  // How good a story there is in a world, for this life.
  static score(set) {
    const { town } = place(set);
    return (trade, book) => {
      const N = trade.s.nodes[town.id],
        { day } = trade,
        near = lairs(trade, town);
      if (N.folk < 12) return -1;
      return (
        (slain(book, town.id, day - 24) ? 3 : 0) +
        Math.min(
          2,
          book.deeds({ kind: 'robbed', since: day - 15 }, 40).filter(e => e.node === town.id).length,
        ) +
        (near.length ? 1.6 * (1 - D(near[0], town) / 2400) : 0) +
        N.hunger +
        (trade.s.war ? 0.4 : 0)
      );
    };
  }
  static begin(g) {
    const { trade } = g.roads,
      { hut, town } = place(trade.set),
      N = trade.s.nodes[town.id],
      day = g.date(),
      k = g.st.seed % 9973,
      [is, born] = KIN[Math.floor(hash(k, 1, 1541) * KIN.length)],
      dead = slain(g.ledger, town.id, day - 24),
      heir = dead && (N.kin ?? [])[0];
    g.st.sword = 0; // one goes out with empty hands, and the axe stays within reach
    dress(g.st, 'cloak', 'wool');
    dress(g.st, 'head', 'straw');
    return {
      kind: 'fisher',
      name: trade.name('life'),
      hut: hut.id,
      town: town.id,
      mate: { name: trade.name('life'), is, born },
      boat: { x: null, z: null, yaw: 0 },
      lake: stocked(),
      fish: {},
      larder: 3,
      lean: 0,
      glut: 0,
      net: { state: 'home' },
      sent: null,
      owe: {
        left: OWED,
        due: Math.floor(day) + DAYS,
        to: heir?.name ?? N.trader?.name ?? trade.name('life'),
        ...(heir && { was: dead.name, is: heir.is }),
        seen: dead?.id ?? 0,
      },
      day: Math.floor(day),
      since: Math.floor(day),
      sold: 0,
      best: null,
    };
  }

  constructor(g, s) {
    Object.assign(this, { g, s, wait: 0, quiet: 0 });
    const { set } = g.roads.trade;
    this.kind = 'fisher';
    this.hut = loneNear(-600, 3000, 5200).find(o => o.id === s.hut);
    this.town = set.nodes.find(n => n.id === s.town);
    this.home = { x: this.hut.x, z: this.hut.z };
    this.water = new Water(g, {
      s,
      y: this.hut.level,
      at: () => this.hut.lake,
      say: (line, n) => g.hint(line, n),
      caught: kind => this.#caught(kind),
      blocked: (x, z) => this.#stage(x, z),
    });
  }
  get name() {
    return this.s.name;
  }
  get side() {
    return this.N.side;
  }
  get trade() {
    return this.g.roads.trade;
  }
  get N() {
    return this.trade.s.nodes[this.s.town];
  }
  get e() {
    return this.g.edge.lone.get(this.s.hut); // the hut as it stands, while anybody is near enough
  }
  get aboard() {
    return this.water.aboard;
  }
  get chair() {
    return this.water.chair;
  }
  end() {
    if (this.aboard) this.water.leave();
    this.water.show(false);
  }
  // Is a landing stage there?
  #stage(x, z) {
    for (const e of this.g.edge.lone.values()) {
      if (e.o.kind !== 'fish' || Math.abs(e.o.x - x) > 34 || Math.abs(e.o.z - z) > 34) continue;
      const [u, v] = e.from(x, z);
      if (Math.abs(u - e.end.x) < 1.25 && v > e.end.z - 0.5) return true;
    }
    return false;
  }
  start() {
    const { e } = this;
    if (!e)
      return {
        x: this.hut.x - Math.sin(this.hut.yaw) * 4,
        z: this.hut.z - Math.cos(this.hut.yaw) * 4,
        yaw: this.hut.yaw,
        pitch: 0,
      };
    const [x, z] = e.to(e.end.door[0] + 0.2, e.end.door[1] - 2.6);
    return { x, z, yaw: this.hut.yaw, pitch: 0 };
  }
  // What one knows on the first morning, all of it so.
  opening() {
    const { s, town, N, trade, g } = this,
      { owe, mate } = s,
      day = g.date(),
      G = lairs(trade, town)[0],
      robbed = g.ledger.deeds({ kind: 'robbed', since: day - 15 }, 40).filter(q => q.node === s.town),
      l = [
        `You are ${s.name}. You fish this lake, as your people did, and your ${mate.is} ${mate.name} mends what the fish tear.`,
        owe.was
          ? `The boat was bought from ${owe.was} of ${town.name}, who drove the cart there and was killed on the road. There is still ${owe.left} in coin to pay, and now it is owed to ${owe.was}'s ${owe.is} ${owe.to}, who has a burial to pay for and six days' patience.`
          : `The boat is not yours yet. ${owe.to}, who drives the cart for ${town.name}, let you have it for ${owe.left} in coin, and wants it within six days.`,
        `${town.name} is ${wind(this.hut, town)} of here, a few minutes on foot. ${N.hunger > 0.15 ? 'They are short of food there, and will pay well.' : `There are ${Math.round(N.folk)} people there, and they are tired of barley.`}`,
      ];
    if (G)
      l.push(
        `${robbed.length ? `The cart has been robbed ${robbed.length > 1 ? `${robbed.length} times` : 'once'} in two weeks. ` : ''}${G.name} live in the wood ${wind(town, G)} of ${town.name}. Everybody knows it, and nobody goes to look.`,
      );
    l.push(
      'It is early. They bite best before the sun is high, and you can see where they are by the rings on the water.',
    );
    return l;
  }

  // ---------------------------------------------------------------- what one does
  #caught(kind) {
    const { s } = this,
      K = KINDS[kind];
    s.fish[kind] = (s.fish[kind] ?? 0) + 1;
    s.lake[kind] = Math.max(0, s.lake[kind] - 1);
    if (!s.best || K.coin > KINDS[s.best].coin) s.best = kind;
    this.g.hint(
      kind === 'pike'
        ? 'A pike, as long as your arm. Mind the teeth.'
        : `${cap(K.one)}. That makes ${n1(count(s.fish), 'fish', 'fish')}.`,
      3,
    );
  }
  // The big button: the line, while one is in the boat or has one out. Gives back nothing when it is for something else.
  strike() {
    const { water } = this;
    if (!this.aboard && !water.line) return false;
    water.pull();
    return true;
  }
  get word() {
    return this.aboard || this.water.line ? this.water.word : null;
  }
  // Which button is offered, where one stands: [{ d, label, act }]
  hands(st) {
    const { s, e, water } = this,
      l = [],
      { boat, net } = s,
      day = this.g.date();
    if (water.line) return l;
    if (this.aboard) {
      const [ex, ez] = e ? e.to(e.end.x, e.end.z + 0.9) : [1e9, 0],
        by = e && Math.hypot(ex - boat.x, ez - boat.z) < 4.2,
        floats = net.state === 'down' ? Math.hypot(net.x - st.x, net.z - st.z) : 1e9;
      if (floats < 5) l.push({ d: 0.1, label: 'Lift the net', act: () => this.#lift(day) });
      else if (by)
        l.push({
          d: 0.2,
          label: 'Step ashore',
          act: () => water.leave({ x: ex, z: ez, y: this.hut.y + e.end.y }),
        });
      else {
        const p = water.ashore();
        if (p) l.push({ d: 0.3, label: 'Step ashore', act: () => water.leave(p) });
        else if (net.state === 'home')
          l.push({
            d: 0.4,
            label: 'Set the net',
            act: () => {
              Object.assign(net, { state: 'down', x: st.x, z: st.z, day });
              water.ring(st.x, st.z, 2.5);
              this.g.hint('The net goes down. Tomorrow there will be something in it, or a hole.', 5);
            },
          });
      }
      return l;
    }
    if (boat && boat.x !== null && Math.hypot(boat.x - st.x, boat.z - st.z) < 3.4)
      l.push({ d: 0.3, label: 'Get in the boat', act: () => water.board() });
    if (e) {
      const [ex, ez] = e.to(e.end.x, e.end.z + 0.5),
        d = Math.hypot(ex - st.x, ez - st.z);
      if (d < 2 && !boat) l.push({ d: 0.35, label: 'Cast a line', act: () => water.cast() });
      const [rx, rz] = e.to(...e.end.rack);
      if (count(s.fish) && Math.hypot(rx - st.x, rz - st.z) < 2.6)
        l.push({ d: 0.4, label: 'Leave fish for the house', act: () => this.#keep() });
    }
    if (e && day % 1 > 0.5) {
      const [x, z] = e.to(...e.end.door);
      if (Math.hypot(x - st.x, z - st.z) < 1.8)
        l.push({ d: 0.5, label: 'Go in and sleep', act: () => (this.g.wants.eats(0.5), this.g.sleep(true)) });
    }
    const at = this.store();
    if (at && D(at, st) < at.r)
      l.push({
        d: 1.2,
        label: count(s.fish) ? 'Sell your fish' : `Talk to ${s.owe.to}`,
        act: () => this.g.errands.talk(() => this.#counter()),
      });
    return l;
  }
  // Where the town keeps its food, and buys: by the store, or in its middle when it can't be seen yet.
  store() {
    const { town, g } = this,
      h = g.woods.villages.find(q => Math.hypot(q.x - town.x, q.z - town.z) < 30);
    return h?.store ? { x: h.x + h.store.x, z: h.z + h.store.z, r: 9 } : { x: town.x, z: town.z, r: 14 };
  }
  #lift(day) {
    const { s, water } = this,
      { net } = s,
      { got, torn } = netted(net.x, net.z, day - net.day, water.shoal, s.lake, Math.random);
    for (const k in got) s.fish[k] = (s.fish[k] ?? 0) + got[k];
    water.ring(net.x, net.z, 2.5);
    this.g.sound.slap(0.3);
    s.net = torn ? { state: 'torn', day } : { state: 'home' };
    this.g.hint(
      count(got)
        ? `${cap(named(got))}.${torn ? ` The pike has gone through the net like a door. ${s.mate.name} will have something to say.` : ''}`
        : 'Weed, and one boot. It has not been down long.',
      6,
    );
  }
  // The small ones first: the good ones are for selling.
  #keep() {
    const { s } = this;
    let n = 0;
    for (const k of Object.keys(KINDS))
      while (s.fish[k] && s.larder < 8) {
        s.fish[k]--;
        s.larder += KINDS[k].food;
        n++;
      }
    s.lean = 0;
    this.g.hint(
      n
        ? `You hang up ${n1(n, 'fish', 'fish')}. That is enough for ${n1(Math.floor(s.larder / EAT), 'day')}.`
        : 'The rack is full. The rest would only spoil.',
      5,
    );
  }

  // ---- across the counter
  #counter() {
    const { s, N, town, trade, g } = this,
      { bag } = g.st,
      { owe } = s,
      all = worth(s.fish, N.hunger, s.glut),
      text = [],
      replies = [],
      left = owe.due - Math.floor(g.date());
    if (s.told) {
      text.push(s.told);
      s.told = null;
    }
    text.push(
      count(s.fish)
        ? `${cap(named(s.fish))}. ${N.hunger > 0.2 ? 'We would take the bones, just now.' : s.glut > 24 ? 'There has been a good deal of fish this week.' : 'That will do nicely.'} I can give you ${all} for the lot.`
        : 'Nothing today? Then you are only here to be looked at.',
    );
    if (owe.left > 0)
      text.push(
        owe.taken
          ? `The boat is behind the store, and dry. ${owe.left + BACK} in coin and it is wet again.`
          : `And there is the boat. ${owe.left} to go, and ${left > 1 ? `${left} days` : left === 1 ? 'until tomorrow' : 'today is the day'}.`,
      );
    text.push(`You have ${bag.coin} in coin.`);
    if (count(s.fish)) {
      replies.push([`Sell all of it for ${all}`, () => this.#sell(all)]);
      const far = Math.round(worth(s.fish, 0.3, 0) * 1.7),
        city = trade.node[trade.set.sides[N.side].seat].name;
      if (!s.sent && far > all)
        replies.push([
          `Send it salted to ${city} with the cart, for ${far} when the cart is back`,
          () => {
            s.sent = { n: count(s.fish), coin: far, day: g.date(), cart: null, city };
            s.fish = {};
            return `Then it goes with the next cart. If the cart does not come back, neither does your money. We are agreed on that?`;
          },
        ]);
    }
    if (owe.left > 0) {
      const n = Math.min(bag.coin, owe.left + (owe.taken ? BACK : 0));
      if (owe.taken ? n >= owe.left + BACK : n > 0)
        replies.push([`Pay ${n} for the boat`, () => this.#pay(n)]);
    }
    replies.push(['Ask what is new', () => g.roads.news(Math.floor(Math.random() * 7))]);
    return {
      name: owe.is ? `${owe.to}, ${owe.was}'s ${owe.is}` : `${owe.to}, who drives the cart`,
      text,
      replies,
    };
  }
  #sell(coin) {
    const { s, N, g } = this,
      food = feeds(s.fish);
    g.st.bag.coin += coin;
    // it really goes into their store, and is eaten
    N.stock.food += food * 0.5;
    N.hunger = Math.max(0, N.hunger - 0.01 * food);
    s.glut += coin;
    s.sold += count(s.fish);
    s.fish = {};
    return N.hunger > 0.2
      ? 'There is a pot on already. You will not have to carry any home.'
      : `${coin}. Count it, if you like. I would.`;
  }
  #pay(n) {
    const { s, g, town } = this,
      { owe } = s;
    g.st.bag.coin -= n;
    if (owe.taken) {
      owe.left = 0;
      owe.taken = false;
      s.boat = this.#moor();
      return 'Take the other end, then. It is heavier than it looks.';
    }
    owe.left -= n;
    if (owe.left > 0) return `${owe.left} to go. I have written it down, and so should you.`;
    g.ledger.note('paid', Math.floor(g.date()), town.x, town.z, {
      by: 'you',
      to: s.town,
      name: owe.to,
      what: 'a boat',
      w: 2,
    });
    return owe.was
      ? `That is all of it. ${owe.was} said you would. I did not think so, and I am glad I kept quiet about it.`
      : 'That is all of it. The boat is yours, and so is the leak.';
  }
  #moor() {
    const { e, hut } = this;
    if (!e) return { x: null, z: null, yaw: 0 };
    const [x, z] = e.to(e.end.x + 1.55, e.end.z + 1.6);
    return { x, z, yaw: hut.yaw };
  }

  // ---------------------------------------------------------------- what goes on without one
  #morning() {
    const { s, g } = this,
      day = Math.floor(g.date()),
      { owe } = s;
    while (s.day < day) {
      s.day++;
      daily(s.lake, 1);
      s.glut *= 0.66;
      if (s.larder >= EAT) {
        s.larder -= EAT;
        s.lean = 0;
      } else {
        s.larder = 0;
        s.lean++;
      }
      if (s.net.state === 'torn' && s.day > s.net.day + 1) s.net = { state: 'home' };
    }
    // whoever is owed may have died on the road since
    const dead = g.ledger.deeds({ kind: 'trader killed', to: s.town }, 1)[0];
    if (owe.left > 0 && dead && dead.id > owe.seen) {
      owe.seen = dead.id;
      const heir = (this.N.kin ?? []).find(q => q.name !== owe.to);
      if (dead.name === owe.to && heir) {
        Object.assign(owe, { was: dead.name, to: heir.name, is: heir.is });
        this.tell(
          `${dead.name} is dead. The cart was found on its side. The boat is owed to the ${heir.is}, ${heir.name}, now.`,
        );
      } else if (dead.name !== owe.to)
        this.tell(`${dead.name}, who drove for ${this.town.name}, has been killed on the road.`);
    }
    if (
      owe.left > 0 &&
      !owe.taken &&
      day > owe.due &&
      !this.aboard &&
      Math.hypot(g.st.x - (s.boat?.x ?? 1e9), g.st.z - (s.boat?.z ?? 1e9)) > 5
    ) {
      owe.taken = true;
      s.boat = null;
      g.ledger.note('claimed', day, this.hut.x, this.hut.z, { by: s.town, to: 'you', what: 'boat', w: 2 });
      // the market place hears of it, and those who lend there remember
      const lender = g.village?.who({ trade: 'merchant', at: s.town });
      if (lender) g.village.tell(lender.id, 'broke', { what: 'coin', n: owe.left });
      this.tell(`${owe.to} came with a handcart and two others, and took the boat. The day was past.`);
    }
    this.#cart();
  }
  // Fish on the way to the city: it goes where the cart goes, and what becomes of the cart becomes of it.
  #cart() {
    const { s, trade, g } = this,
      c = s.sent;
    if (!c) return;
    const p = c.cart ? trade.party(c.cart) : null;
    if (!c.cart) {
      const next = trade.s.parties.find(
        q => q.kind === 'cart' && q.from === s.town && !q.homeward && q.to === trade.set.sides[q.side]?.seat,
      );
      if (next) c.cart = next.id;
      return;
    }
    if (
      g.ledger
        .deeds({ kind: 'robbed', since: Math.floor(c.day) }, 40)
        .some(q => q.node === s.town || (q.by === 'you' && q.to === this.side && !p))
    ) {
      s.sent = null;
      this.tell(
        `The cart for ${c.city} was robbed on the road. Your ${c.n} fish were on it, or what they were sold for.`,
      );
    } else if (!p) {
      s.sent = null;
      g.st.bag.coin += c.coin;
      this.tell(`The cart is back from ${c.city}. ${c.coin} in coin, for the fish.`);
    }
  }
  // Something one hears when there is somebody to say it: at home, or in the town.
  tell(line) {
    (this.s.news ??= []).push(line);
  }
  #hear() {
    const { s, g } = this,
      { st } = g;
    if (!s.news?.length || (this.quiet -= 1) > 0) return;
    const home = D(this.home, st) < 45;
    if (!home && D(this.town, st) > 70) return;
    const line = s.news.shift();
    g.hint(home ? `${s.mate.name} has heard: “${line}”` : `“${line}”`, 9);
    this.quiet = 9;
  }
  update(dt, how) {
    const { s, g, water, e } = this,
      { st } = g,
      far = Math.hypot(st.x - this.hut.lake.x, st.z - this.hut.lake.z);
    if (s.boat && s.boat.x === null && e) s.boat = this.#moor();
    if (this.aboard && (!s.boat || Math.hypot(st.x - s.boat.x, st.z - s.boat.z) > 2.5 || st.out))
      water.leave();
    if (water.line && !this.aboard && Math.hypot(st.x - water.line.x, st.z - water.line.z) > 11) water.reel();
    water.show(far < 420);
    if (far < 420) water.update(dt, how);
    if ((this.wait -= dt) > 0) return;
    this.wait = 1;
    this.#morning();
    if (how.playing) this.#hear();
  }

  // ---------------------------------------------------------------- what others see and say of it
  // Whose house is whose, for loners.js: who lives in this hut besides oneself. i: 0 whoever rows, 1 whoever stays.
  lives(id, i) {
    return id !== this.s.hut ? undefined : i ? this.s.mate : null;
  }
  boatAt(id) {
    if (id !== this.s.hut) return undefined;
    const { boat } = this.s;
    return boat && boat.x !== null ? { ...boat, out: false, bare: true } : null;
  }
  says(p, n) {
    const { s } = this,
      day = Math.floor(this.g.date()),
      left = s.owe.due - day,
      l = [];
    if (p.seat === s.hut + '/1') {
      if (s.owe.taken)
        l.push('They tied it to a cart like a calf. You can fish from the boards, until we have the money.');
      if (s.lean > 1)
        l.push(
          `There has been nothing on the rack for ${s.lean} days. I am not complaining. I am telling you.`,
        );
      else if (s.larder < EAT) l.push('Leave something on the rack today, will you? The small ones will do.');
      if (s.net.state === 'torn')
        l.push('What did you catch in this, a cow? Tomorrow. It will be done tomorrow.');
      if (s.owe.left > 0 && !s.owe.taken)
        l.push(
          left > 1
            ? `${s.owe.left} still, for the boat. ${left} days.`
            : `${s.owe.to} will come for the boat, you know. ${left > 0 ? 'Tomorrow.' : 'Today, if it is not paid.'}`,
        );
      if (full(s.lake) < 0.45)
        l.push(
          'There are fewer rings on the water than there were. Give it a rest, or they will not come back.',
        );
      if (s.sent) l.push(`${s.sent.n} fish on a cart, on that road. I would have eaten them.`);
      if (s.net.state === 'home') l.push('The net is mended. Set it in the evening, out where they jump.');
      l.push(
        'Out before light, again. I saw the boat from here, so I did not worry.',
        'I mend, and the fish tear. That is the arrangement.',
      );
      return l[n % Math.min(l.length, 4)];
    }
    if (p.job === 'fisher' && n % 2 === 0 && p.seat && D(this.g.st, this.hut) < 260)
      return full(s.lake) < 0.45
        ? 'You are taking too many. It is one lake, and there are two of us.'
        : [
            'They are where the rings are. My father charged for telling people that.',
            `${s.name}. Still afloat, then.`,
          ][(n >> 1) % 2];
    return null;
  }
  // For whoever asks for fish by the road (js/needs.js): how many there are, and n of them given away, the small ones first.
  fishes() {
    return count(this.s.fish);
  }
  spend(n) {
    const { fish } = this.s;
    for (const k of Object.keys(KINDS)) {
      const m = Math.min(n, fish[k] ?? 0);
      if (!m) continue;
      n -= m;
      if (!(fish[k] -= m)) delete fish[k];
    }
  }
  loads() {
    const { fish } = this.s;
    return count(fish) ? [named(fish)] : [];
  }
  notes() {
    const { s, town } = this,
      { owe } = s,
      left = owe.due - Math.floor(this.g.date()),
      l = [`You are ${s.name}, and you fish. ${s.mate.name}, your ${s.mate.is}, mends the nets.`];
    if (owe.left > 0)
      l.push(
        owe.taken
          ? `${owe.to} has taken the boat. ${owe.left + BACK} in coin would bring it back.`
          : `You owe ${owe.to} of ${town.name} ${owe.left} in coin for the boat, ${left > 0 ? `within ${n1(left, 'day')}` : 'today'}.`,
      );
    else l.push('The boat is yours.');
    if (s.net.state === 'down') l.push(`Your net has been down since ${ago(this.g.date() - s.net.day)}.`);
    if (s.sent)
      l.push(
        `${s.sent.n} of your fish ${s.sent.cart ? 'are on the way to' : 'are waiting for the next cart to'} ${s.sent.city}.`,
      );
    return l;
  }
  marks() {
    return [
      {
        x: this.hut.x,
        z: this.hut.z,
        name: 'Your hut',
        mark: 'ruin',
        note: `${this.s.mate.name} is there`,
        m: 60,
        dot: 60,
      },
    ];
  }
}
