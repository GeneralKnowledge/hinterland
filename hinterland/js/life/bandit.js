// A bandit's life: one of a real band (base/trade.js, s.gangs), with a boss, a fire and very little to eat. Which cart to go for is chosen among
// those that really are on the road; the band goes and lies there, with or without one, and it may go wrong. Whoever they rob sends somebody.
import { hash } from 'base/random.js';
import { dress } from '../wares.js';
import { D, wind } from '../asking.js';
import { WORTH } from 'base/purses.js';
const LOAD = { food: 'food', wood: 'wood', iron: 'iron', wares: 'city goods', wool: 'wool' },
  THERE = 0.35, // what one gets of it for having been there, and for having stayed at the fire
  AWAY = 0.1,
  BOSS = 0.45,
  NEAR = 130,
  HEARD = 900; // as far as a whistle goes, or a fight
const HURRY = 58; // metres in a step: about twice a walk, so that nobody has to stroll behind them for a quarter of an hour
const rand = (k, n = 1) => hash(k, n, 1561),
  people = n => (n === 1 ? 'one person' : `${n} people`),
  cap = s => s[0].toUpperCase() + s.slice(1);

// How much stronger the band is than those with a cart.
const odds = (trade, G, p) =>
  trade.might({ men: G.men, gang: G.id, side: 'gang' }) / (trade.might(p) || 0.01);
// The band with the best story round it: hungry, near a town, with a cart coming.
function best(trade) {
  const { s } = trade;
  let l = null;
  for (const G of s.gangs) {
    const party = s.parties.some(p => p.gang === G.id),
      town = trade.nearNode(G, n => n.kind === 'town' && s.nodes[n.id].folk > 5);
    if (party || G.held || G.men.length < 4 || !town || D(town, G) > 1500) continue;
    const N = s.nodes[town.id],
      carts = trade.passing(G, 1250, HURRY),
      heat = Math.max(...trade.sides.map(id => trade.heat(id, G.id))),
      v =
        Math.min(2, carts.length) +
        (carts.some(c => c.in < 24 && odds(trade, G, c.p) > 1.5) ? 2.5 : 0) +
        (carts.some(c => c.p.from === town.id) ? 1.5 : 0) +
        (N.trader ? 0.6 : 0) +
        N.hunger +
        (G.loot < 0 ? 0.8 : 0) +
        // somebody looking for them is a story; six at the camp on the first morning is a short one
        (heat > 1.8 ? -2.5 : 0.7 * Math.min(1, heat)) -
        (s.parties.some(p => p.after === G.id) ? 3 : 0) -
        0.12 * Math.abs(G.men.length - 6);
    if (!l || v > l.v) l = { v, G, town };
  }
  return l;
}

export class Bandit {
  static id = 'bandit';
  static title = 'A bandit';
  static about =
    'A fire well away from the road, a boss, and a cart that is due this morning. Somebody you know may be driving it.';
  static score() {
    return trade => best(trade)?.v ?? -1;
  }
  // A world that has lived for years may have no robbers left in it.
  static can(g) {
    return g.roads.trade.s.gangs.length > 0;
  }
  static begin(g) {
    const { trade } = g.roads,
      { G, town } = best(trade) ?? {
        G: trade.s.gangs[0],
        town: trade.nearNode(trade.s.gangs[0], n => n.kind === 'town'),
      };
    dress(g.st, 'cloak', 'green');
    return {
      kind: 'bandit',
      name: trade.name('life'),
      gang: G.id,
      town: town.id, // where one is from
      cousin: trade.s.nodes[town.id].trader?.name ?? null, // who drives its cart
      trust: 0,
      boss: false,
      out: null, // how it ended, if it has
      read: g.ledger.deeds({}, 1)[0]?.id ?? 0,
      men: G.men.map(m => m.n),
      day: Math.floor(g.date()),
      fed: 0,
      warned: [],
      got: 0,
    };
  }

  // Or let in by those who were there before (bounties.js), as the last of them.
  static joins(g, G) {
    const { trade } = g.roads,
      town = trade.nearNode(G, n => n.kind === 'town');
    return { kind: 'bandit', name: trade.name('life'), gang: G.id, town: town.id, cousin: null, trust: 0, boss: false, out: null, read: g.ledger.deeds({}, 1)[0]?.id ?? 0, men: G.men.map(m => m.n), day: Math.floor(g.date()), fed: 0, warned: [], got: 0 }; // prettier-ignore
  }

  // Not chosen at the beginning, but come to: those at one fire who said yes, with whoever is playing as their boss (outcasts.js).
  static gathers(g, at, names) {
    const { trade } = g.roads,
      name = trade.name('life'),
      G = trade.joinUp(at, name, names),
      town = trade.nearNode(at, n => n.kind === 'town');
    return { kind: 'bandit', name, gang: G.id, town: town.id, cousin: null, trust: 1, boss: true, out: null, read: g.ledger.deeds({}, 1)[0]?.id ?? 0, men: [...names], day: Math.floor(g.date()), fed: 0, warned: [], got: 0 }; // prettier-ignore
  }

  constructor(g, s) {
    Object.assign(this, { g, s, wait: 0, quiet: 0, there: 0 });
    this.kind = 'bandit';
    this.from = g.roads.trade.node[s.town];
  }
  get name() {
    return this.s.name;
  }
  get side() {
    return null;
  }
  get trade() {
    return this.g.roads.trade;
  }
  get G() {
    return this.trade.gang(this.s.gang);
  }
  get home() {
    const { G } = this;
    return G ? { x: G.x, z: G.z } : { x: this.from.x, z: this.from.z };
  }
  // The band while it is away from its fire.
  get party() {
    return this.trade.s.parties.find(p => p.gang === this.s.gang);
  }
  pals(gang) {
    return !this.s.out && gang === this.s.gang;
  }
  start() {
    const { x, z } = this.home;
    return { x: x + 4.2, z: z + 1.5, yaw: Math.atan2(4.2, 1.5), pitch: 0 };
  }
  opening() {
    const { s, G, trade, from } = this,
      [c] = this.#carts(),
      N = trade.s.nodes[s.town],
      l = [
        `You are ${s.name}, from ${from.name}. ${
          N.hunger > 0.2
            ? 'There was nothing left to eat there, and one fewer at the table seemed the least you could do.'
            : 'There was a matter of a sack of grain, and whose it was. You were not there when they decided.'
        } Now you are one of ${G.name}: ${people(G.men.length)} and a fire.`,
        `${G.boss} says who does what. ${G.bold > 0.6 ? 'Mostly it is something loud.' : 'It is thought about first, which nobody here is used to.'}`,
        G.loot < 0
          ? 'Supper was a word people said to each other. If nothing comes in soon, some of them will not be here in the morning.'
          : 'There is something in the pot, for a day or two.',
      ];
    if (s.cousin)
      l.push(
        `The cart from ${from.name} is still driven by ${s.cousin}, your cousin. Nobody here knows that yet.`,
      );
    if (c)
      l.push(`There is a cart on the road this morning, ${this.#what(c)}. Talk to ${G.boss}, by the fire.`);
    const heat = Math.max(...trade.sides.map(id => trade.heat(id, G.id)));
    if (heat > 0.8) l.push('Somebody in the city has asked for you all by name. It is not an honour.');
    return l;
  }
  called(id) {
    return this.trade.node[id]?.name ?? 'nobody knows where';
  }
  #what({ p }) {
    const goods = Object.keys(LOAD).filter(k => p.load[k] >= 1),
      n = p.men.filter(m => m.hp > 0).length - 1;
    return `${p.homeward ? `going home to ${this.called(p.to)}` : `from ${this.called(p.from)} to ${this.called(p.to)}`}, with ${goods.map(k => LOAD[k]).join(' and ') || 'nothing much'} and ${n < 1 ? 'nobody to guard it' : n === 1 ? 'one guard' : `${n} guards`}`;
  }
  #carts() {
    const { G } = this;
    return G && !this.party ? this.trade.passing(G, 1250, HURRY).slice(0, 3) : [];
  }

  // ---------------------------------------------------------------- by the fire
  hands(st) {
    const { s, G } = this;
    if (s.out || !G || D(G, st) > 6.5) return [];
    return [
      {
        d: 0.6,
        label: this.party ? 'Look round the camp' : s.boss ? 'Say what is to be done' : `Talk to ${G.boss}`,
        act: () => this.g.errands.talk(() => this.#fire()),
      },
    ];
  }
  #fire() {
    const { s, G, trade, g } = this,
      { bag } = g.st,
      text = [],
      replies = [],
      day = Math.floor(g.date()),
      carts = this.#carts(),
      after = trade.s.parties.find(p => p.after === s.gang && !p.homeward);
    if (this.party)
      return {
        name: 'The camp',
        text: [
          'The fire is low, and everybody is out. They will be lying beside the road by now, or coming back.',
        ],
        replies: [],
      };
    text.push(
      s.boss
        ? `They look at you. ${G.men.length} of them.`
        : G.loot < -10
          ? '“Well? Has anybody got anything? No. Then we go and get something.”'
          : '“Sit down. You make the place look watched.”',
      G.loot < -10
        ? 'There is nothing in the pot but the spoon.'
        : G.loot < 4
          ? 'There is enough for tonight, if nobody has seconds.'
          : `There is enough for ${Math.max(1, Math.round(G.loot / (0.9 * G.men.length)))} days.`,
    );
    for (const c of carts) {
      const own = [c.p.from, c.p.to].includes(s.town) && c.p.men[0]?.n === s.cousin;
      if (own) text.push(`One of the carts on the road is ${s.cousin}'s.`);
      const o = odds(trade, G, c.p);
      if (o < 1.1)
        text.push(
          `The one ${c.p.homeward ? 'going home to' : 'for'} ${this.called(c.p.to)} has too many spears about it. Somebody would be left lying there, and it might be all of you.`,
        );
      replies.push([
        `The cart ${this.#what(c)}, on the road about ${Math.max(1, Math.round(c.d / 100)) * 100} metres ${wind(G, c)} of here`,
        () => {
          const p = trade.raid(G, c.i, c.m, HURRY);
          if (!p) return '“Not now.”';
          G.next = trade.day + 1.5;
          s.last = { day, cart: c.p.id, party: p.id };
          return `${s.boss ? 'They get up before you have finished.' : `“That one, then,” says ${G.boss}.`} They take what they fight with and go ${wind(G, c)}, at a trot. Go with them, and you will have a proper share. Stay, and you will have what is left.`;
        },
      ]);
    }
    if (!carts.length) text.push('No cart is on any road near here, not one that could still be caught.');
    if (!G.spares?.includes(s.town))
      replies.push([
        `Ask that the carts of ${this.from.name} be left alone`,
        () => {
          if (!s.boss && s.trust < 1)
            return `“Because you are from there?” ${G.boss} looks at you with interest. “Bring something in first. Then ask me for things.”`;
          G.spares = [...(G.spares ?? []), s.town];
          return `“${this.from.name}, then. Nobody touches it.” Somebody spits. It means less to eat, and everybody has understood that.`;
        },
      ]);
    if (bag.food > 0)
      replies.push([
        `Put your food in the pot: ${bag.food}`,
        () => {
          G.loot += 2.5 * bag.food;
          bag.food = 0;
          if (s.fed !== day) s.trust++;
          s.fed = day;
          return 'Nobody says thank you. Somebody moves over, so that you can sit nearer the fire.';
        },
      ]);
    if (after || trade.sides.some(id => trade.heat(id, s.gang) > 0.8))
      replies.push([
        'Say that the camp should be moved',
        () => {
          if (!s.boss && !after && s.trust < 2) return '“We have only just got the fire to draw.”';
          const was = { x: G.x, z: G.z };
          if (!trade.shift(G)) return 'There is nowhere else that anybody can think of.';
          const far = Math.round(D(was, G) / 100) * 100;
          return `It takes less time than you would think to stop living somewhere. The new fire will be ${far} metres ${wind(was, G)} of here.`;
        },
      ]);
    if (!s.boss && s.trust > 1)
      replies.push([`Say that you would do it better than ${G.boss}`, () => this.#stand()]);
    replies.push([
      'Leave them, for good',
      () => {
        this.#over(`You left ${G.name}, and they let you.`);
        return s.boss
          ? 'They are already looking at each other, to see who it will be.'
          : `“You were never here,” says ${G.boss}. It is meant as a present.`;
      },
    ]);
    return { name: s.boss ? 'By the fire' : G.boss, text, replies };
  }
  // Who would they rather follow? Those who were brought something to eat remember it.
  #stand() {
    const { s, G, trade, g } = this,
      was = G.boss,
      v = 0.2 + 0.13 * s.trust + (G.loot < 0 ? 0.25 : 0) - 0.35 * G.bold;
    if (rand(g.st.seed, Math.floor(g.date()) + s.trust) < v) {
      s.boss = true;
      G.men = G.men.filter(m => m.n !== was);
      s.men = G.men.map(m => m.n);
      G.boss = s.name;
      G.name = trade.s.names[G.id] = `${s.name}'s band`;
      return `Nobody says anything for a while. Then somebody gets up and stands beside you, and then the others do. ${was} takes a blanket, and walks off without looking back.`;
    }
    this.#over(`You told ${was} that you would do it better. The others did not think so.`);
    g.roads.world.wrong('gang', -0.5);
    return `${was} looks round the fire. Nobody gets up. “Go now,” says ${was}, “while I am still thinking about it.”`;
  }
  #over(how) {
    if (this.s.out) return;
    this.s.out = { how, day: Math.floor(this.g.date()) };
  }

  // ---------------------------------------------------------------- what goes on
  tell(line) {
    (this.s.news ??= []).push(line);
  }
  // Something that cannot wait for other news, with a sound that makes one look up from whatever one is doing.
  call(line, sound = 'whistle') {
    const { g } = this;
    this.s.news = [line, ...(this.s.news ?? [])];
    this.quiet = 0;
    g.sound[sound](sound === 'whistle' ? 1 : 0.8);
  }
  // The band goes out, lies down and falls upon somebody. Whoever is one of them is fetched, and told where, however busy they are.
  #raid() {
    const { s, g, G, party } = this,
      { st } = g;
    if (!party) return;
    const d = D(party, st),
      r = s.raid?.id === party.id ? s.raid : (s.raid = { id: party.id, said: 0 }),
      by = s.boss ? (s.men.find(n => n !== s.name) ?? G.boss) : G.boss,
      way = `${Math.max(1, Math.round(d / 100)) * 100} metres ${wind(st, party)} of you`;
    if (party.homeward) return;
    if (party.fight) {
      if (r.said >= 4) return;
      r.said = 4;
      if (d < NEAR) this.call('“Now!” They are up and running, all of them.', 'clang');
      else if (d < HEARD) this.call(`Shouting, and iron. The band has met somebody, ${way}.`, 'clang');
      else if (d < 2 * HEARD)
        this.call(`Crows go up over the road, all at once, ${way}. The band has met somebody.`);
    } else if (!r.said) {
      r.said = 1;
      if (s.last?.party === party.id) return; // it was talked about at the fire
      party.wait = Math.max(party.wait ?? 0, 2); // nobody sent them after a cart, so they can wait for one more
      if (d < HEARD)
        this.call(
          d < 40
            ? `${by} kicks earth over the fire. “Up. We are going to the road. You too.”`
            : `Somebody whistles at the camp, twice. The band is going out to the road, and ${by} is looking round for you. They are ${way}.`,
        );
    } else if (party.lying && r.said < 3) {
      r.said = 3;
      if (d > 60 && d < HEARD)
        this.call(`They are lying beside the road now, ${way}, and there is a gap where you should be.`);
    } else if (r.said < 2 && !(party.wait > 0) && !party.lying && d > 110 && D(party, G) > 60) {
      r.said = 2;
      if (d < HEARD) this.call(`They are going without you. They are ${way} already.`);
    }
  }
  update(dt, how) {
    const { s, g, trade } = this,
      { st } = g;
    if (this.party?.fight && D(this.party, st) < NEAR) this.there = 40; // seconds for which it still counts
    this.there = Math.max(0, this.there - dt);
    if ((this.wait -= dt) > 0) return;
    this.wait = 1;
    const { G, party } = this;
    if (!s.out && G && how.playing) this.#raid();
    if (!s.out && !G) {
      this.#over('The band is no more.');
      this.tell('There is nobody left of the band. The fire is still warm, and it is only a fire.');
    }
    const { people } = g.roads;
    if (
      !s.out &&
      people.list.some(o => {
        const f = o.net?.gang === s.gang && people.fray.get(o.id);
        return f && f.foe === 'you' && f.mode === 'fight';
      })
    ) {
      this.#over('You raised your hand against your own.');
      this.tell('Not one of them says your name. They had all learnt it.');
    }
    if (!s.out) {
      for (const e of g.ledger.deeds({ kind: 'robbed', by: s.gang }, 5).reverse()) {
        if (e.id <= s.read) continue;
        s.read = e.id;
        if (s.raid) s.raid.got = true;
        const load = party?.load ?? {},
          share = s.boss ? BOSS : this.there ? THERE : AWAY,
          all = Object.keys(WORTH).reduce((v, k) => v + 0.7 * WORTH[k] * (load[k] ?? 0), party?.coin ?? 0), // and what the cart was paid
          coin = Math.max(1, Math.round(all * share));
        if (party?.coin) party.coin *= 1 - share;
        st.bag.coin += coin;
        s.got += coin;
        if (this.there) s.trust++;
        const cousin = e.node === s.town;
        this.tell(
          this.there
            ? `It is over quickly. Your share is ${coin}.${cousin ? ` It was the cart from ${this.from.name}. You know the horse blanket.` : ''}`
            : `${s.raid?.said < 4 && D(e, st) < HEARD ? `Shouting, ${wind(st, e)} of here, and then none. ` : ''}The band has robbed a cart. ${coin} of it is yours, for keeping the fire.${cousin ? ` It was from ${this.from.name}.` : ''}`,
        );
        // whoever got away has seen who was there
        if (this.there && e.dead < 3 && trade.sides.includes(e.to)) {
          trade.want(e.to, 'you', 0.45, e.x, e.z);
          if (!s.known)
            this.tell('One of them got away, and looked back at you for longer than at the others.');
          s.known = true;
        }
        if (
          cousin &&
          s.cousin &&
          g.ledger.deeds({ kind: 'trader killed', to: s.town, since: e.day }, 1)[0]?.name === s.cousin
        ) {
          this.tell(`${s.cousin} is dead. You were children in the same yard.`);
          s.cousin = null;
        }
      }
      // whoever did not come back, once they are home again
      if (!party) {
        const r = s.raid;
        if (r && !r.home) {
          r.home = true;
          if (!r.got)
            this.tell(
              r.said === 4
                ? 'They are back at the fire, with nothing but bruises.'
                : 'They are back at the fire, and nothing came by.',
            );
        }
        const now = G.men.map(m => m.n),
          lost = s.men.filter(n => !now.includes(n));
        if (lost.length) {
          this.tell(`${lost.join(' and ')} did not come back.`);
          if (!s.boss && lost.includes(G.boss)) {
            s.boss = true;
            G.boss = s.name;
            G.name = trade.s.names[G.id] = `${s.name}'s band`;
            this.tell('Nobody says who is boss now. They have all sat down where they can see you.');
          }
        }
        s.men = now;
      }
      for (const p of trade.s.parties)
        if (
          p.after === s.gang &&
          !p.homeward &&
          !s.warned.includes(p.id) &&
          D(p, G) < (G.spares?.includes(s.town) ? 2600 : 900)
        ) {
          s.warned.push(p.id);
          this.tell(
            G.spares?.includes(s.town)
              ? `A child from ${this.from.name} has come running: ${p.men.length} from the city are on the way here, ${wind(G, p)} of the camp still.`
              : `Somebody has seen spears ${wind(G, p)} of here. ${p.men.length} of them, and they are not on the road.`,
          );
        }
      s.warned = s.warned.filter(id => trade.party(id));
    }
    if (how.playing && s.news?.length && --this.quiet <= 0) {
      g.hint(s.news.shift(), 8);
      this.quiet = 9;
    }
  }

  // ---------------------------------------------------------------- what others see and say of it
  says(p, n, net) {
    const { s, G } = this;
    if (net?.gang !== s.gang || !G) return null;
    if (s.out) return 'You had better not have come back.';
    const pick = l => l[Math.floor(rand(p.id, n) * l.length)];
    if (net.kind === 'gang' && !net.home)
      return pick(net.homeward ? ['Do not look back. It makes them come.', 'Heavier than it looked.'] : ['Quiet, now.', 'Get down behind something, when we are there.', 'If it is six guards, we never saw it.']); // prettier-ignore
    if (p.name === G.boss) return 'Come to the fire, if you have something to say.';
    return pick(
      G.loot < -10
        ? ['I had a dream about cheese.', 'One more night of this and I am going home. I say that every night.', 'There was a hedgehog. There is not now.']
        : ['I was a cooper. Nobody asks for barrels out here.', 'It is not for ever. I have been saying so for four years.', s.boss ? 'What are we doing tomorrow? No, do not tell me.' : `${G.boss} is all right. I have had worse, with a roof.`, `You are from ${this.from.name}? I took a goat there once. Good goat.`], // prettier-ignore
    );
  }
  notes() {
    const { s, G } = this;
    if (s.out || !G) return [`You were with a band, out by the roads. ${s.out?.how ?? ''}`.trim()];
    const l = [
      `You are ${s.name}, ${s.boss ? 'and the band is yours' : `one of ${G.name}`}. ${cap(people(G.men.length))}, ${G.loot < 0 ? 'and nothing in the pot' : 'and something in the pot'}.`,
      `Your shares come to ${s.got} in coin so far.`,
    ];
    if (this.party) l.push('They are out by the road.');
    if (s.cousin)
      l.push(
        `${s.cousin}, your cousin, drives the cart for ${this.from.name}.${G.spares?.includes(s.town) ? ' It is to be left alone.' : ''}`,
      );
    return l;
  }
  marks() {
    const { G, s } = this;
    return G && !s.out
      ? [
          {
            x: G.x,
            z: G.z,
            name: 'The camp',
            mark: 'ruin',
            note: cap(`${people(G.men.length)} and a fire`),
            m: 60,
            dot: 60,
          },
        ]
      : [];
  }
}
