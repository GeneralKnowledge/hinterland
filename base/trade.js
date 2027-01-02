// Trade over a whole map, and everything that hangs on it: farms send food to towns, towns send what they make to a city, cities trade with
// each other, all of it on real roads with real carts. Gangs live off the carts. Those who lost them send somebody after whoever did it,
// and more, and better armed, each time that fails. Cities have a ruler, a commander, an armoury and so many men, and may come to blows.
// Nothing here is a story. There are only these rules, the same for a gang and for whoever is playing ('you'); what comes of them is
// whatever comes of them. It knows nothing of drawing, needs nobody watching, and everything it remembers is plain data in `s`.
//
// set: { sides: { id: { name, seat: a node } }, nodes: [{ id, name, kind: 'farm'|'town'|'city', x, z, side, craft: 'wood'|'iron', to: the node it sells to; for a farm also
//     folk: how many live there at first, room: how many can, hands: how many it takes for a whole harvest,
//     (a side may have a dye and a sign for its banner, as a people in world.js has)
//     plots: how many houses a town has room for, out: how many more could stand at its edge, own: true where somebody else counts the people, and writes them into its book }],
//   roads: [{ a, b, way: [[x, z], ...], king }] a and b nodes or crossings, lairs: [[x, z], ...] where a gang could hide, solid: [[x, z, r], ...] what is walked round,
//   names: [first parts, last parts], jobs: true if people of the towns should see to their own troubles (jobs.js),
//   glades: [[x, z], ...] and sky where people may go to live in the wild (bands.js),
//   works: true if the cities have a tavern, a smithy and a stable that are run (workshops.js);
//   pedlars: true if people live on the road and go from village to village (pedlars.js),
//   birds: true if each city has a loft of messenger birds (pigeons.js); tales: true if what happened is told from place to place, and changes (tales.js);
//   gatefolk: true if those who live before the gates of a city are somebody (gatefolk.js),
//   crossings: where a house beside the road could live, as inns.js has it,
//   ports: [{ node, boats, ... }] the towns that live off the sea, as ports.js has it; such a node has no craft }
import { Roadword } from './roadword.js';
import { easiest } from './easiest.js';
import { Lies } from './lies.js';
import { Horses } from './horses.js';
import { stray, stroll } from './winding.js';
import { aside, paces } from './partings.js';
import { YEAR } from './world.js';
import { crop } from './climate.js';
import { draw } from './random.js';
import { Jobs } from './jobs.js';
import { Kitchens } from './kitchens.js';
import { Memory } from './memory.js';
import { Bands } from './bands.js';
import { KINDS as MUSTER, Musters } from './musters.js';
import { Residents } from './residents.js';
import { Purses } from './purses.js';
import { GateFolk } from './gatefolk.js';
import { Carried } from './carried.js';
import { Cases } from './cases.js';
import { Troubles } from './troubles.js';
import { Needs } from './needs.js';
import { Happens, THINGS } from './happens.js';
import { Works } from './workshops.js';
import { Loft, along as takeBird, home as bringBirds, letGo } from './pigeons.js';
import { Inns } from './inns.js';
import { Pedlars } from './pedlars.js';
import { Ports } from './ports.js';
import { HomeAgain } from './homeagain.js';
import { Annals } from './annals.js';
import { Evidence } from './evidence.js';
import { Kept } from './kept.js';
import { Driven } from './driven.js';
import { Collectors } from './collectors.js';
import { Sworn } from './sworn.js';
import { Brought } from './brought.js';
import { Belongs } from './belongs.js';
import { Conquest } from './conquest.js';
import { Owns } from './owns.js';
import { Sickness } from './sickness.js';
import { Tales } from './tales.js';
import { Follows } from './follows.js';
import { Honours } from './honours.js';
import { Sieges } from './sieges.js';
import { Champions } from './champions.js';
import { Court, POSTS } from './court.js';
import { Borne, lies } from './borne.js';
import { Mail } from './mail.js';
import { because } from './ledger.js';
import { Again } from './again.js';
const STEPS = 96,
  PATH = 1.2, // on a road somebody with a goal gets on faster than through the wood
  WOOD = 0.8,
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const GOODS = ['food', 'wood', 'iron', 'wares', 'wool'];
export const RATION = 0.11; // what one person eats in a day, of what a cart carries
const SHEARS = 0.014, // of wool, a day of spring, for each of a town
  HOME = 6, // how many a house holds, when they lie close
  HUT = 4, // and a hut at the edge
  ALIKE = { wood: ['timber', 4], iron: ['tools', 1] }; // how base/world.js calls and counts what a town makes to sell
// What kind of fighter: how much they can take, how hard they hit, how much of a blow gets through, and what it costs the armoury to fit one out.
export const TIERS = [
  { hp: 0.6, hit: 0.1, soft: 1, arms: 0 },
  { hp: 0.95, hit: 0.2, soft: 1, arms: 0 },
  { hp: 1.25, hit: 0.27, soft: 0.95, arms: 0.5 },
  { hp: 1.3, hit: 0.28, soft: 0.8, arms: 1 },
  { hp: 1.6, hit: 0.34, soft: 0.55, arms: 2 },
];
// Who is sent after somebody, by how badly they are wanted.
export const RANKS = [
  { heat: 0.8, n: 1, tier: 2, name: 'a bounty hunter' },
  { heat: 2.2, n: 3, tier: 2, name: 'bounty hunters' },
  { heat: 4.5, n: 6, tier: 3, name: 'city guards', city: true },
  { heat: 8, n: 10, tier: 4, name: "the king's guards", city: true },
  { heat: 13, n: 20, tier: 4, name: 'half the garrison', city: true },
];
// What a city gives for somebody, in coin: nothing until it would send somebody of its own accord.
export const price = heat => (heat < RANKS[0].heat ? 0 : Math.round(6 + 5 * heat));
const ARMED = new Set(['patrol', 'hunters', 'host']),
  FIELD = new Set(['patrol', 'host', 'muster', 'levy']); // who may be fallen upon without a war

export class Trade {
  constructor(set, ledger, seed = 1, state = null, day = 0) {
    this.set = set;
    this.ledger = ledger;
    this.node = Object.fromEntries(set.nodes.map(n => [n.id, n]));
    this.ways = set.roads.map(r => {
      let l = 0;
      const d = [0];
      for (let i = 1; i < r.way.length; i++)
        d.push((l += Math.hypot(r.way[i][0] - r.way[i - 1][0], r.way[i][1] - r.way[i - 1][1])));
      return { ...r, d, long: l };
    });
    this.known = new Map();
    this.roadword = new Roadword(this);
    this.books = new Map();
    this.ends = {};
    this.ways.forEach((w, i) => {
      (this.ends[w.a] ??= []).push([i, w.b]);
      (this.ends[w.b] ??= []).push([i, w.a]);
    });
    this.you = null;
    this.near = () => false;
    this.sides = Object.keys(set.sides);
    this.purses = new Purses(this); // coin, and who has it
    this.residents = new Residents(this); // who really lives in a place, where a game knows it
    this.sickness = new Sickness(this);
    this.tales = new Tales(this); // what is told of a deed, place by place (set.tales)
    this.musters = new Musters(this); // how a city comes by an army, and how it is told what to do
    this.sieges = new Sieges(this); // an army before a city with a wall
    this.champions = new Champions(this); // two who settle it for all of them
    this.honours = new Honours(this); // who came back from it, and with what
    this.borne = new Borne(this); // whoever is hurt on the road, and who carries them
    if (set.mail) this.mail = new Mail(this); // what people write to those who have left (mail.js)
    this.follows = new Follows(this); // what the others make of what happens
    this.again = new Again(this); // places that empty, and who lives in them next (again.js)
    // How much of the wood round a town still stands, and of its game, 0 to 1. A game with trees and deer that can be gone says so itself.
    this.land = { woods: () => 1, game: () => 1 };
    if (set.needs) this.needs = new Needs(this);
    if (set.needs) this.happens = new Happens(this); // small things that come to one person (happens.js)
    if (set.jobs) this.jobs = new Jobs(this);
    if (set.pedlars) this.pedlars = new Pedlars(this); // those who live on the road
    if (set.glades) (this.bands = new Bands(this)).troubles = new Troubles(this);
    if (state) {
      this.s = state;
      state.seed ??= state.rnd; // a save from before chance had streams
      for (const p of state.parties) this.#join(p);
      for (const n of set.nodes) state.nodes[n.id] ??= this.#place(n);
      // a ware that came into the game after this one began
      for (const id in state.nodes) for (const k of GOODS) state.nodes[id].stock[k] ??= 0;
      if (state.net !== this.#net()) this.#relaid();
      this.purses.begin(); // for a place that is new
    } else this.#begin(seed, day);
    // the great houses of each side, who has which post, and who is really obeyed (court.js)
    this.courts = Object.fromEntries(this.sides.map(id => [id, new Court(this, id)]));
    this.conquest = new Conquest(this); // when those from the wood come for a crown (conquest.js)
    // the houses of work in the cities (workshops.js), by the city's node
    this.works = set.works
      ? Object.fromEntries(set.nodes.filter(n => n.kind === 'city').map(n => [n.id, new Works(this, n.id)]))
      : {};
    // the messenger birds of each side (pigeons.js)
    this.lofts = set.birds ? Object.fromEntries(this.sides.map(id => [id, new Loft(this, id)])) : {};
    // those who live before the gates of a city, by its node (gatefolk.js)
    this.gates = set.gatefolk
      ? Object.fromEntries(this.sides.map(id => [set.sides[id].seat, new GateFolk(this, set.sides[id].seat)]))
      : {};
    // what was done to whom in each city, and what its judge made of it, by its node (cases.js)
    this.cases = Object.fromEntries(this.sides.map(id => [set.sides[id].seat, new Cases(this, set.sides[id].seat, id)])); // prettier-ignore
    if (set.crossings) this.inns = new Inns(this); // the houses beside the road (inns.js)
    this.lies = new Lies(this); // what lies about and is worth picking up (lies.js)
    this.owns = new Owns(this); // whose a thing is, and what becomes of it when somebody else has it (owns.js)
    this.owns.add('made', {
      all: () =>
        Object.values(ledger?.s.made ?? {})
          .filter(o => o.owner && o.owner !== 'them' && !set.sides[o.owner])
          .map(o => [o.id, o.owner]),
      gives: (id, to) => ledger.s.made[id] && (ledger.s.made[id].owner = to),
      renamed: (a, b) => Object.values(ledger?.s.made ?? {}).forEach(o => o.owner === a && (o.owner = b)),
    }); // cabins and what else was built by hand (ledger.js) // prettier-ignore
    this.brought = new Brought(this); // who walks with whoever is playing, and has no other place (brought.js)
    this.belongs = new Belongs(this); // everybody who belongs to somebody, be it a great house or an order (belongs.js)
    this.sworn = new Sworn(this); // an order of some faith that keeps the roads, and coin (sworn.js)
    this.homeagain = new HomeAgain(this); // who comes home after years, and what those at home make of it (homeagain.js)
    this.owns.add('kept', (this.kept = new Kept(this, THINGS)).owned); // a few things that stay the same thing, whoever has them (kept.js)
    this.annals = new Annals(this); // the book of every place: its households, and what became of them (annals.js)
    this.evidence = new Evidence(this); // who is blamed for what another did, and whether it comes out (evidence.js)
    if (set.horses) this.owns.add('horse', (this.horses = new Horses(this)).owned); // wild herds, and everybody's horse (horses.js)
    this.owns.add('beast', (this.driven = new Driven(this)).owned); // what robbers have driven off a farm (driven.js)
    if (set.needs) this.owns.add('shelf', (this.collectors = new Collectors(this)).owned); // who keeps beetles and butterflies (collectors.js)
    if (set.needs) {
      this.carried = new Carried(this); // small goods that go from place to place (carried.js)
      this.kitchens = new Kitchens(this); // what is in the pot of every inn (kitchens.js)
      if (set.ports) this.owns.add('boat', (this.ports = new Ports(this)).owned); // the towns that live off the sea (ports.js)
    }
  }
  // Chance, a stream for each kind of thing (random.js).
  r(of) {
    return draw(this.s, of);
  }
  one(of, l) {
    return l[Math.floor(this.r(of) * l.length)];
  }
  get day() {
    return this.s.t / STEPS;
  }
  #place(n) {
    return {
      side: n.side,
      stock: {
        food: n.kind === 'city' ? 120 : n.kind === 'town' ? 30 : 8,
        wood: n.kind === 'city' ? 20 : 0,
        iron: n.kind === 'city' ? 20 : 0,
        wares: 0,
        wool: n.kind === 'city' ? 14 : 0,
      },
      hunger: 0,
      out: 0,
      missed: null,
      folk: n.kind === 'city' ? 1000 : n.kind === 'town' ? (n.folk ?? 38) : (n.folk ?? 8),
      ...(n.kind === 'town' && {
        houses: Math.min(n.plots ?? 9, Math.ceil((n.folk ?? 38) / 5)),
        burnt: 0,
        huts: 0,
        more: 0,
      }),
      ...(n.kind === 'city' && { edge: { folk: 0, huts: 0, since: null } }),
      loyal: 0.6,
      trader: null,
      wary: 0,
    };
  }
  // Has whoever keeps the book of this place said lately what lies there? Only with a number that it lay at: a day alone is no book.
  #kept(N) {
    return this.day - N.told < 2 && Number.isFinite(N.lay);
  }
  // Two books of one store, for a place whose people somebody else looks after (own): that one says, in meals, how much could be sold and for how many days
  // there is food (15 or more: enough). Says how many meals have come on carts up to this morning, or gone, since the last time: ask once a day. At which hour makes no difference.
  stores(id, { sale, days }) {
    const N = this.s.nodes[id],
      K = N.stock,
      known = this.#kept(N),
      came = known ? (N.came ?? 0) / RATION : 0,
      lies = days < 15 ? days / 2 : Math.min(58, 8 + (sale + came) * RATION);
    // what has come or gone since this morning is told tomorrow
    K.food = Math.max(0, lies + (known ? K.food - N.lay : 0));
    N.lay = lies;
    N.came = 0;
    N.told = Math.floor(this.day);
    return came;
  }
  // The book of a town, as the country round it reads it and writes in it (share() in world.js): the same numbers, in what a household counts in.
  book(id) {
    const n = this.node[id],
      N = this.s.nodes[id],
      old = this.books.get(id);
    if (n?.kind !== 'town') return null;
    if (old?.of === N) return old.book;
    const stock = {},
      book = { stock, foe: side => side !== N.side && this.atWar(side, N.side) },
      link = (o, k, from, name, by = 1) =>
        Object.defineProperty(o, k, {
          enumerable: true,
          get: () => from[name] / by,
          set: v => void (from[name] = Math.max(0, v * by)),
        }),
      [like, many] = ALIKE[n.craft] ?? [];
    for (const k of ['folk', 'hunger', 'houses', 'burnt', 'huts', 'more', 'coin']) link(book, k, N, k);
    // k people have gone to live there, where nobody did. here, from: what this place and theirs are called in their own country (world.js)
    book.found = (k, here, from) => this.again.found(n, N, k, from && n.id.slice(0, -here.length) + from);
    Object.defineProperty(book, 'again', { enumerable: true, get: () => N.again });
    Object.defineProperty(book, 'side', { enumerable: true, get: () => N.side });
    Object.defineProperty(book, 'crown', { enumerable: true, get: () => this.set.sides[N.side] });
    if (!n.own) {
      link(stock, 'grain', N.stock, 'food', RATION);
      if (like) link(stock, like, N.stock, n.craft, 1 / many);
    }
    this.books.set(id, { of: N, book });
    return book;
  }
  #begin(seed, day) {
    const s = (this.s = {
      seed,
      luck: {},
      t: Math.floor(day * STEPS),
      next: 1,
      nodes: {},
      sides: {},
      parties: [],
      gangs: [],
      fights: [],
      scenes: [],
      wanted: {},
      war: null,
      busy: {},
      tally: { carts: 0, sold: 0, lost: 0 },
      dead: 0,
    });
    s.net = this.#net();
    for (const n of this.set.nodes) s.nodes[n.id] = this.#place(n);
    for (const id of this.sides) {
      s.sides[id] = { men: 80, arms: 110, fear: 0.1, uproar: 0, weary: 0, regard: {}, last: {} };
      for (const o of this.sides) if (o !== id) s.sides[id].regard[o] = -0.1;
      s.wanted[id] = {};
      this.#crown(id, 'ruler');
      this.#crown(id, 'commander');
      const { edge } = s.nodes[this.set.sides[id].seat]; // some have lived before its gates for years already
      edge.folk = 40 + 110 * this.r('outside');
      edge.huts = edge.folk / 4.5;
      edge.since = Math.floor(this.day - 96 * (1 + 8 * this.r('outside')));
    }
    for (const n of this.set.nodes) if (n.out > 0 && !n.own) this.#past(n, s.nodes[n.id]);
    if (this.set.again) this.again.past();
    this.purses.begin();
    for (let i = 0; i < 3; i++) this.#gather();
  }
  // A world does not begin on the day somebody walks into it. Where a town has room at its edge, people may have come in the years before: so many years ago the
  // first of them, a hut or two for each good year since, and whichever stood long enough is a house by now.
  #past(n, N) {
    const r = () => this.r('past'),
      years = 9 * r() ** 2 - 1; // to about half of them nobody came at all, to a few they have come for years
    if (years <= 0) return;
    let came = 0;
    for (let y = 0; y < years && came < n.out; y++) if (r() < 0.6) came += 1 + (r() < 0.3);
    came = Math.min(came, n.out);
    if (!came) return;
    const recent = Math.min(came, 1 + Math.floor(3 * r()));
    N.huts = years < 2 ? came : recent * (r() < 0.75);
    N.more = came - N.huts;
    N.houses = N.more ? (n.plots ?? 9) + N.more : N.houses; // nobody builds at the edge while there is room within
    N.folk = Math.max(N.folk, N.houses * 5) + N.huts * HUT;
    if (N.huts) N.since = Math.floor(this.day - 192 * r());
  }
  // Whoever drives for a place is somebody, with people at home. When they are killed it is one of those who may go after whoever did it, and nobody drives until there is another.
  #trader(id, heir, i = this.s.next++) {
    const N = this.s.nodes[id],
      b = this.name();
    return (N.trader = {
      i,
      name: heir ?? this.name(),
      kin: [
        {
          i: this.s.next++,
          name: b,
          is: this.one('people', ['brother', 'sister', 'son', 'daughter', 'father', 'mother']),
          bold: this.r('people'),
        },
        ...(this.r('people') < 0.6
          ? [
              {
                i: this.s.next++,
                name: this.name(),
                is: this.one('people', ['son', 'daughter', 'cousin']),
                bold: this.r('people'),
              },
            ]
          : []),
      ],
      trips: 0,
      brave: 0.3 + 0.7 * this.r('people'),
      since: this.day,
    });
  }
  // of: whoever makes somebody up for a purpose of their own, such as a mission, has a stream of their own too.
  // not: names it should not be mistaken for.
  name(of = 'names', not = []) {
    let n;
    for (let i = 0; i < 9; i++) {
      n = this.one(of, this.set.names[0]) + this.one(of, this.set.names[1]);
      if (!not.some(o => o && o.slice(0, 3) === n.slice(0, 3))) break;
    }
    return n;
  }
  #crown(id, what) {
    const S = this.s.sides[id],
      p = {
        name: this.name(),
        age: 28 + 30 * this.r('rulers'),
        bold: this.r('rulers'),
        just: this.r('rulers'),
        greed: this.r('rulers'),
        skill: this.r('rulers'),
        since: this.day,
      };
    S[what] = p;
    return p;
  }
  court(id) {
    return this.courts[id];
  }
  #man(tier, o = {}) {
    return { i: this.s.next++, n: this.name(), tier, hp: TIERS[tier].hp, ...o };
  }
  note(kind, at, o) {
    return this.ledger?.note(kind, Math.floor(this.day), at.x, at.z, o);
  }

  // ---------------------------------------------------------------- roads
  route(a, b) {
    const key = a + '>' + b,
      was = this.known.get(key);
    if (was !== undefined) return was;
    const found = easiest(
        a,
        (n, go) => {
          for (const [i, o] of this.ends[n] ?? [])
            go(o, this.ways[i].long * (1 + 1.6 * this.roadword.bad(a, i)), i); // as they think of it where they set out
        },
        { to: b },
      ),
      l = a === b ? null : (found.steps(b)?.map(({ by: i, n }) => [i, this.ways[i].b === n ? 1 : 0]) ?? null);
    this.known.set(key, l);
    return l;
  }
  // Something bad has happened on that road, and whoever hears of it would rather go round (roadword.js). e: what it was; p: the cart, if anybody of it got away.
  #risky(i, at, e, p = null) {
    this.roadword.happened(i, at, e, p); // and clears what is known of the ways, or a world that was put away and taken up again would go other ways than one that was not
  }
  // The roads as they are, in a word; and what to do with a save from when they went somewhere else.
  #net() {
    return this.ways.map(w => Math.round(w.long)).join(' ');
  }
  #relaid() {
    const { s } = this;
    s.net = this.#net();
    s.busy = {};
    for (const N of Object.values(s.nodes)) delete N.bad;
    for (const p of s.parties) {
      p.on = p.via = p.way = null;
      if (!p.legs) continue;
      // over the fields to where they were going
      const to =
        (p.leg < p.legs.length && this.node[p.to]) || this.node[p.from] || this.nearNode(p, () => true);
      p.legs = null;
      p.goal ??= [to.x, to.z];
    }
  }
  on(i, m) {
    const w = this.ways[i];
    m = clamp(m, 0, w.long);
    let k = 1;
    while (k < w.d.length - 1 && w.d[k] < m) k++;
    const u = (m - w.d[k - 1]) / (w.d[k] - w.d[k - 1] || 1),
      A = w.way[k - 1],
      B = w.way[k];
    return { x: A[0] + (B[0] - A[0]) * u, z: A[1] + (B[1] - A[1]) * u };
  }
  // The nearest bit of road: { i, m: how far along it, d: how far off }
  nearest(x, z) {
    let best = { d: 1e9 };
    this.ways.forEach((w, i) => {
      for (let k = 1; k < w.way.length; k++) {
        const A = w.way[k - 1],
          B = w.way[k],
          dx = B[0] - A[0],
          dz = B[1] - A[1],
          u = clamp(((x - A[0]) * dx + (z - A[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1),
          d = Math.hypot(x - A[0] - dx * u, z - A[1] - dz * u);
        if (d < best.d) best = { i, m: w.d[k - 1] + u * (w.d[k] - w.d[k - 1]), d };
      }
    });
    return best;
  }
  nearNode(at, test = () => true) {
    let b = null,
      e = 1e9;
    for (const n of this.set.nodes) {
      const d = D(n, at);
      if (d < e && test(n)) {
        e = d;
        b = n;
      }
    }
    return b;
  }

  // ---------------------------------------------------------------- whoever is out
  #send(kind, side, from, o = {}) {
    const n = typeof from === 'string' ? this.node[from] : from,
      p = {
        id: this.s.next++,
        kind,
        side,
        x: n.x,
        z: n.z,
        px: n.x,
        pz: n.z,
        from: n.id,
        men: [],
        load: {},
        wait: 0,
        ...o,
      };
    if (p.to && !p.goal) {
      const l = this.route(p.from, p.to);
      if (!l) return null;
      p.legs = l;
      p.leg = 0;
      p.gone = 0;
    }
    p.count = p.men.length;
    this.sickness.sets(p);
    this.tales.sets(p);
    this.lies.fits(p, TIERS);
    this.s.parties.push(p);
    if (kind === 'cart' && p.to) this.mail?.sets(p, p.from, p.to);
    if (kind === 'cart') this.roadword.sets(p);
    return p;
  }
  // For jobs.js: somebody sets out, or is done with it.
  out(...o) {
    return this.#send(...o);
  }
  // What happened to whom (memory.js), for everybody here who is somebody.
  get lives() {
    this.s.lives ??= {};
    if (this.minds?.s !== this.s.lives) {
      this.minds = new Memory(this.s.lives, () => this.day);
      this.minds.luck = id => this.s.happens?.luck[id] ?? 0; // whoever carries something that brings it (happens.js)
    }
    return this.minds;
  }
  man(tier, o) {
    return this.#man(tier, o);
  }
  drop(p) {
    this.#end(p);
  }
  #end(p) {
    if (p.with) this.sworn.parts(p);
    if (p.horse) this.horses?.ended(p);
    this.lies[p.men.some(m => m.hp > 0) ? 'home' : 'fell'](p);
    this.purses.home(p, this.s.nodes[p.to] ? p.to : p.from); // whoever is left of them sees to it
    this.s.parties = this.s.parties.filter(o => o !== p);
  }
  // Those who have not come back: each of them was somebody's (residents.js).
  #fallen(p) {
    const n = p.count - this.alive(p).filter(m => !m.of).length; // of: somebody from the wild who came along (folkways.js)
    if (n > 0 && this.node[p.from]?.kind === 'city') this.dies(p.from, n, 'war');
  }
  // For borne.js: a driver has died on the road, after all.
  mourns(...o) {
    this.#mourn(...o);
  }
  // One with arms in their hands who lives somewhere under their own name (mind) is dead there too.
  falls(m) {
    if (m.sworn) return this.sworn.falls(m);
    if (m.mind !== undefined) this.residents.person(m.mind)?.dies('robbers');
  }
  // So many of a place are dead. Where it is known who lives there they are some of those, with a family that buries them.
  dies(id, k, how) {
    const N = this.s.nodes[id];
    if (!N || this.residents.own(id)) return; // there they see to it themselves
    N.how = how;
    for (let i = 0; i < k; i++) {
      const p = i < 25 && this.residents.any(id, this.r('deaths'), how); // of more than that nobody knows the names
      if (p) p.dies(how);
      else N.folk = Math.max(0, N.folk - 1);
    }
  }
  // The names, in the book of what happened to whom, of a few who live there; also where the place keeps its own people, as far as it lets
  // anybody see them (residents.js `any`).
  some(id, k) {
    const l = new Set();
    for (let i = 0; i < k; i++) {
      const p = this.residents.any(id, this.r('some'));
      if (p) l.add(p.id);
    }
    return [...l];
  }
  // How much of the life in its streets has stopped, 0 to 1: they mourn, they lie ill, they are afraid.
  quiet(id) {
    const { hush } = this.s.nodes[id] ?? {};
    return hush && hush.from <= this.day && hush.day > this.day ? hush.k : 0;
  }
  // How well the land round a place is worked: by those who live on its farms, as far as they are well and not at war. What hunters and fishermen bring is a fifth of it.
  #fields(n) {
    const { s } = this,
      l =
        (this.farmsOf ??= new Map()).get(n.id) ??
        this.set.nodes.filter(q => q.kind === 'farm' && q.to === n.id);
    this.farmsOf.set(n.id, l);
    let hands = 1;
    if (l.length) hands = l.reduce((v, q) => v + Math.min(1, s.nodes[q.id].folk / (0.6 * (q.hands ?? 8))) * this.sickness.hands(q.id), 0) / l.length; // prettier-ignore
    const levy = s.war?.of.includes(s.nodes[n.id].side) ? 0.94 : 1;
    return (0.35 + 0.45 * hands * levy + 0.2 * this.land.game(n)) * this.sickness.hands(n.id);
  }
  // What a winter's day burns, for each of them. Most of it is gathered in the wood they live by; the rest has to come from the store.
  #warm(n, N, season) {
    if (season !== 3) return void (N.cold &&= N.cold > 0.02 ? N.cold * 0.7 : 0);
    const need = 0.0035 * N.folk,
      own = need * Math.min(1, (n.kind === 'city' ? 0.75 : 0.95) * this.land.woods(n) + 0.05),
      got = Math.min(N.stock.wood ?? 0, need - own);
    if (N.stock.wood) N.stock.wood -= got;
    const was = N.cold ?? 0,
      lacks = 1 - (own + got) / Math.max(1e-6, need);
    N.cold = clamp(was + 0.12 * (lacks - was), 0, 1);
    if (was < 0.25 && N.cold >= 0.25) this.note('cold', n, { to: n.id, w: 2 });
    if (N.cold > 0.15 && this.r('cold') < 0.01 * N.cold * Math.sqrt(N.folk)) this.dies(n.id, 1, 'cold');
  }
  party(id) {
    return this.s.parties.find(p => p.id === id);
  }
  alive(p) {
    return p.men.filter(m => m.hp > 0);
  }
  skill(p) {
    if (p.horde) return this.conquest.skill(p);
    const S = this.s.sides[p.side];
    return (
      (p.sworn || p.with ? this.sworn.team(p) : 1) *
      (S
        ? (S.commander ? 0.78 + 0.45 * S.commander.skill : 0.65) *
          (1 - 0.35 * S.uproar) *
          this.honours.skill(p) *
          (1 + 0.08 * (this.courts?.[p.side]?.ways.drill ?? 0))
        : 1)
    );
  }
  might(p) {
    let v = 0;
    for (const m of p.men)
      if (m.hp > 0 && m.down === undefined) v += (m.hp * TIERS[m.tier].hit) / TIERS[m.tier].soft;
    return v * 8 * this.skill(p);
  }
  hidden(p) {
    return p.kind === 'gang' && p.lying && !p.fight;
  }
  back(p) {
    if (p.horde && this.conquest.onward(p)) return;
    if (p.gang) {
      const g = this.gang(p.gang);
      if (g) {
        p.goal = [g.x, g.z];
        p.legs = null;
        p.lying = false;
        p.wait = 0; // they have what they lay there for
        p.homeward = true;
        return;
      }
    }
    if (p.men.some(m => m.of) && p.men.some(m => !m.of)) this.bands.folkways.freed(p);
    p.homeward = true;
    p.after = null;
    const home = this.node[p.from] ?? this.nearNode(p, n => this.s.nodes[n.id].side === p.side);
    if (p.legs && p.leg >= p.legs.length && p.at) {
      const l = this.route(p.at, home.id);
      if (l) {
        p.legs = l;
        p.leg = 0;
        p.gone = 0;
        p.goal = null;
        p.to = home.id;
        return;
      }
    }
    p.legs = null;
    p.goal = [home.x, home.z];
    p.to = home.id;
  }
  #walk(p, far) {
    p.px = p.x;
    p.pz = p.z;
    p.on = p.via = null;
    if (p.legs && !p.goal) {
      const L = p.legs[p.leg];
      if (!L) return this.#arrive(p);
      const w = this.ways[L[0]];
      const was = p.gone;
      p.gone = this.onward(p, L, was, far);
      const q = this.#going(p, L[0], L[1] ? p.gone : w.long - p.gone);
      p.on = [L[0], ...[was, p.gone].map(m => (L[1] ? m : w.long - m))]; // the piece of road they are on now, for where()
      p.x = q.x;
      p.z = q.z;
      if (p.kind === 'cart') this.#ford(L, w, p, far);
      if (p.gone >= w.long) {
        p.gone = 0;
        p.leg++;
        p.at = L[1] ? w.b : w.a;
        this.s.busy[L[0]] = (this.s.busy[L[0]] ?? 0) + (p.kind === 'cart' ? 1 : 0);
        if (p.leg >= p.legs.length) this.#arrive(p);
        else {
          this.inns?.pass(p, p.at);
          this.borne.pass(p, p.at);
        }
      }
      return;
    }
    if (!p.goal) return;
    if (this.#lead(p, far)) return;
    let dx = p.goal[0] - p.x,
      dz = p.goal[1] - p.z;
    const d = Math.hypot(dx, dz);
    if (d <= far) {
      p.x = p.goal[0];
      p.z = p.goal[1];
      return this.#arrive(p);
    }
    const a = Math.atan2(dz, dx) + stray(p.id, this.s.t, d, far);
    dx = Math.cos(a);
    dz = Math.sin(a);
    let x = p.x + dx * far,
      z = p.z + dz * far;
    for (const [a, b, r] of this.set.solid) {
      const u = x - a,
        v = z - b,
        e = Math.hypot(u, v);
      if (e < r && Math.hypot(p.goal[0] - a, p.goal[1] - b) > r) {
        const s = u * dz - v * dx > 0 ? 1 : -1,
          t = Math.atan2(v, u) + (s * far) / r; // on round the side they are already on
        x = a + Math.cos(t) * (r + 0.5);
        z = b + Math.sin(t) * (r + 0.5);
      }
    }
    p.x = x;
    p.z = z;
  }

  // To a goal by a way that whoever knows the country would take: set.lead(this, [x, z], [x, z]) says which, as [[x, z, 1 on a road]...]. It is looked for
  // when somebody is near enough to see them go, and kept to until they want to be somewhere else. p.via: the piece of it they are on now, for where().
  #lead(p, far) {
    if (!this.set.lead) return false;
    if (p.way && (D2(p.way.at(-1), p.goal) > 1 || off(p) > 2)) p.way = null;
    if (!p.way) {
      if (!this.near?.(p.x, p.z) || D2(p.goal, [p.x, p.z]) < 12) return false;
      p.way = this.set.lead(this, [p.x, p.z], p.goal).map(([x, z, on]) => [dm(x), dm(z), on]);
      p.far = 0;
    }
    const w = p.way;
    let m = 0,
      left = far;
    const was = p.far;
    for (let i = 1; i < w.length && left > 0; i++) {
      const l = D2(w[i - 1], w[i]);
      if (p.far < m + l) {
        const v = w[i][2] ? PATH : WOOD,
          go = Math.min(m + l - p.far, left * v);
        p.far += go;
        left -= go / v;
      }
      m += l;
    }
    if (m - p.far < 0.01) p.far = m;
    p.via = [was, p.far];
    const q = along(w, p.far);
    p.x = q.x;
    p.z = q.z;
    if (p.far >= m) {
      [p.x, p.z] = p.goal;
      this.#arrive(p);
    }
    return true;
  }

  // Water across a road (set.fords: [{ x, z }]). Without a bridge a cart is unloaded, carried through and loaded again, and some of the grain gets wet.
  #ford(L, w, p, far) {
    this.fords ??= (this.set.fords ?? []).map(f => ({ ...f, ...this.nearest(f.x, f.z) }));
    for (const f of this.fords) {
      if (f.i !== L[0] || f.d > 30) continue; // the water is on some other road
      const m = L[1] ? f.m : w.long - f.m;
      if (m > p.gone || m <= p.gone - far) continue;
      if (this.bridged?.(f, p)) continue;
      p.wait = 10;
      if (p.load.food) p.load.food *= 0.9;
    }
  }

  // ---------------------------------------------------------------- time
  advance(day, most = 1e9) {
    const to = Math.floor(day * STEPS);
    let n = 0;
    if (this.running) return false; // somebody who is asked something in the middle of a step asks back
    this.running = true;
    try {
      while (this.s.t < to && n < most) {
        this.#step();
        n++;
      }
      if (n && this.set.again) this.again.sends();
    } finally {
      this.running = false;
    }
    return this.s.t >= to;
  }
  // Where carts and feet part (base/partings.js): set.cuts are short ways for whoever is on foot, set.loops longer ones for carts, each { way } that begins
  // and ends on a road. Those of a road which somebody like p takes, as [{ from, to, way }].
  #own(p, i) {
    this.apart ??= ['cuts', 'loops'].map(k => {
      const by = {};
      for (const { way } of this.set[k] ?? []) {
        const [a, b] = [way[0], way.at(-1)].map(q => this.nearest(...q));
        if (a.i !== b.i || a.d > 2 || b.d > 2) continue; // a farm stands between
        (by[a.i] ??= []).push(a.m < b.m ? { from: a.m, to: b.m, way } : { from: b.m, to: a.m, way: [...way].reverse() }); // prettier-ignore
      }
      return by;
    });
    return p.kind === 'walker'
      ? this.apart[0][i]
      : p.kind === 'cart' || p.wagon
        ? this.apart[1][i]
        : undefined;
  }
  // How far somebody like p has come along a road ([which, whether from its a to its b]) who was `was` along it and goes `far` metres more, some of them perhaps on a way of their own.
  onward(p, [i, on], was, far) {
    const own = this.#own(p, i),
      { long } = this.ways[i];
    return !own ? was + far : on ? paces(own, was, far) : long - paces(own, long - was, -far);
  }
  // Where somebody is who has come m along a road.
  #going(p, i, m) {
    const own = this.#own(p, i);
    return (own && aside(own, m)) || this.on(i, m);
  }
  // How far between the last step and this one a moment is, for whoever draws it.
  part(day) {
    return clamp(day * STEPS - this.s.t, 0, 1);
  }
  where(p, day) {
    const u = this.part(day),
      X = p.x - p.px,
      Z = p.z - p.pz;
    if (Math.hypot(X, Z) < 0.5) return { x: p.px + X * u, z: p.pz + Z * u, yaw: p.yaw ?? 0, still: true };
    let q;
    if (p.on) {
      // along the road with all its bends, as long as that is where they are going
      const [i, a, b] = p.on,
        near = (m, x, z) => {
          const o = this.#going(p, i, m);
          return Math.hypot(o.x - x, o.z - z) < 1;
        };
      if (this.ways[i] && near(a, p.px, p.pz) && near(b, p.x, p.z)) {
        const m = a + (b - a) * u,
          e = 2 * Math.sign(b - a),
          at = m => this.#going(p, i, m),
          c = at(m - e),
          d = at(m + e);
        q = { ...at(m), dx: d.x - c.x, dz: d.z - c.z };
      }
    }
    if (p.via && p.way) {
      const m = p.via[0] + (p.via[1] - p.via[0]) * u,
        c = along(p.way, m - 1.5),
        d = along(p.way, m + 1.5);
      q = { ...along(p.way, m), dx: d.x - c.x, dz: d.z - c.z };
    }
    q ??= stroll(p.px, p.pz, p.x, p.z, u, p.id + this.s.t, 3);
    return { x: q.x, z: q.z, yaw: (p.yaw = Math.atan2(-q.dx, -q.dz)), still: false };
  }
  light() {
    const h = this.day % 1;
    return h > 0.005 && h < 0.66;
  }
  #step() {
    const { s } = this;
    s.t++;
    const light = this.light();
    for (const p of [...s.parties]) {
      if (!s.parties.includes(p)) continue;
      if (p.men.some(lies)) this.borne.worsens(p);
      if (p.fight) {
        p.px = p.x;
        p.pz = p.z;
        continue;
      }
      if (!p.men.some(m => m.hp > 0)) {
        this.#end(p);
        continue;
      }
      if (p.kind === 'left') {
        this.borne.lies(p);
        continue;
      }
      // they stop before the wall, and do not walk up to it in the order they came along the road
      if (p.horde && this.sieges.before(p)) this.conquest.storms(p);
      else this.#mind(p, light);
    }
    for (const f of [...s.fights])
      if (!this.near(f.x, f.z)) {
        for (let i = 0; i < 60 && s.fights.includes(f); i++) this.round(f);
      }
    this.#meet();
    this.lies.step();
    this.musters.step();
    this.horses?.step();
    this.ports?.step();
    this.carried?.step();
    for (const id in this.works) this.works[id].step();
    this.inns?.step();
    for (const id in this.lofts) this.lofts[id].step();
    if (s.t % STEPS === 0) this.#dawn();
  }
  #mind(p, light) {
    const slow =
      p.pace && (!p.homeward || p.horse)
        ? p.pace
        : p.kind === 'cart'
          ? 24
          : p.kind === 'host'
            ? 25
            : p.kind === 'flight' || p.kind === 'rider'
              ? 60
              : 29;
    if (p.down) {
      p.px = p.x;
      p.pz = p.z;
      if (this.day > p.down) this.jobs.up(p);
      return;
    } // down: beaten, and sitting by the road
    if (p.held || p.stop > this.day) {
      p.px = p.x;
      p.pz = p.z;
      return;
    } // held: somebody near is dealing with them, and the game says where they are. stop: they are being talked to
    // an army that has slept somewhere has a camp to take down before it goes on
    if (light && p.camp && p.kind === 'host') {
      p.wait = 3 + Math.round(p.men.length / 6);
      p.camp = false;
    }
    if (p.wait > 0) {
      p.wait--;
      p.px = p.x;
      p.pz = p.z;
      if (p.lying && p.wait <= 0) this.back(p);
      return;
    }
    if (p.kind === 'hunters' || p.kind === 'gang' || p.kind === 'flight' || light || p.dark) {
      if (p.after) this.#track(p);
      if (p.kind === 'host') this.forages(p);
      const you =
        p.after === 'you' && this.you && !p.homeward && Math.hypot(this.you.x - p.x, this.you.z - p.z) < 170;
      this.#walk(p, you ? 62 : this.borne.pace(p, slow));
    } else {
      p.px = p.x;
      p.pz = p.z;
    }
    p.camp = !light && !p.dark && !['hunters', 'gang', 'flight'].includes(p.kind);
  }
  // What stands in the way of somebody coming to live on land that lies empty, in a word each; none: it is only a matter of time. Null where somebody lives there.
  untaken(n) {
    const N = this.s.nodes[n.id],
      T = this.s.nodes[n.to];
    if (!N || N.folk >= 2) return null;
    return [
      !(this.day - N.left > 30) && 'too soon',
      !(T.folk > 30) && 'too few in the town',
      this.node[n.to].own && 'the town keeps its own people',
      !(T.hunger < 0.1) && 'hunger in the town',
      !((this.s.sides[N.side]?.fear ?? 0) < 0.35) && 'fear in the land',
    ].filter(Boolean);
  }
  // An army eats what it walks past. What it cannot carry it may burn, and whoever lived there goes to the nearest town, which has to feed them.
  forages(p) {
    const { s } = this;
    for (const n of this.set.nodes) {
      const N = s.nodes[n.id];
      if (n.kind !== 'farm' || N.folk < 2 || !this.musters.believes(p, N.side) || D(n, p) > 420) continue;
      if (this.day - (N.foraged ?? -99) < 4) continue;
      N.foraged = this.day;
      const n0 = N.stock.food;
      p.load.food = Math.min(60, (p.load.food ?? 0) + n0);
      N.stock.food = 0;
      const burns = this.r('forage') < 0.3 + 0.4 * (s.sides[p.side].commander?.bold ?? 0.5),
        warns = burns && N.yours && !(this.day - N.warned < 96); // where somebody who plays lives they say it once before they do it, in a year
      if (warns) N.warned = this.day;
      if (burns && !warns) {
        const T = s.nodes[n.to];
        this.onBurnt?.(n); // for a game that knows who was still inside
        // however close they have to lie there
        const own = this.node[n.to].own;
        if (!this.residents.flee(n.id, own ? null : n.to, 'raid') && !own) T.folk += N.folk;
        N.moved = (N.moved ?? 0) + N.folk; // gone, and not dead (follows.js counts those)
        N.folk = 0;
        N.left = N.burnt = this.day;
        // what they were marching for is said beside `why`: other rules follow `why`, and nothing is to go otherwise for its being written down
        this.note('burnt', n, { by: p.side, to: n.id, node: n.to, march: because(p.why), w: 2 });
        this.regard(N.side, p.side, -0.08);
      } else
        this.note('foraged', n, {
          by: p.side,
          to: n.id,
          node: n.to,
          n: Math.round(n0),
          march: because(p.why),
          w: 0,
        });
      const T = s.nodes[n.to];
      T.stock.food *= 0.6; // nobody dares to bring anything in while they are about
    }
  }
  // After somebody: to where they were last seen, and from there wherever they are to be found, if they are near enough to be found.
  #track(p) {
    const { s } = this,
      W = s.wanted[p.side]?.[p.after];
    if (p.tip && (Math.hypot(p.tip[0] - p.x, p.tip[1] - p.z) < 45 || !W)) return this.#finds(p);
    if (!W || this.day - p.since > 4) return this.back(p);
    if (p.tip) return; // on the way there
    const at = this.whereis(p.after),
      near = at && Math.hypot(at.x - p.x, at.z - p.z) < 260 + 25 * W.heat;
    if (near) {
      W.last = [at.x, at.z];
      p.goal = [at.x, at.z];
      p.legs = null;
      return;
    }
    if (!p.goal || Math.hypot(p.goal[0] - p.x, p.goal[1] - p.z) < 30) {
      if (p.looked > 5) return this.back(p);
      p.looked = (p.looked ?? 0) + 1;
      const a = this.r('feuds') * 6.283,
        l = 100 + 220 * this.r('feuds');
      p.goal = [W.last[0] + Math.sin(a) * l, W.last[1] + Math.cos(a) * l];
      p.legs = null;
    }
  }
  // A gang that is out is the gang itself: the same people, in one list. A save writes that list down twice, so it is made one again here.
  #join(p) {
    const g = p.gang && this.gang(p.gang);
    if (!g) return;
    const same = p.men.length === g.men.length && p.men.every((m, i) => m.i === g.men[i].i);
    p.men = same ? g.men : p.men.map(m => g.men.find(o => o.i === m.i) ?? m);
  }
  whereis(who) {
    if (who === 'you') return this.you;
    const g = this.gang(who);
    if (!g) return null;
    return s_party(this.s, g) ?? g;
  }
  gang(id) {
    return this.s.gangs.find(g => g.id === id) ?? this.bands?.raiders(id);
  }

  // ---------------------------------------------------------------- arriving
  // Sworn brothers hear and tell what anybody does who comes by.
  #visits(p) {
    const n = this.node[p.to];
    if (!n) return false;
    if (!p.turned) {
      this.sickness.meets(p, n.id);
      this.tales.meets(p, n.id);
      this.roadword.arrives(p, n.id);
    }
    return this.sworn.arrives(p);
  }
  #arrive(p) {
    const { s } = this;
    if (this.borne.arrives(p)) return;
    if (p.job && this.jobs?.arrive(p)) return;
    if (p.sworn && this.#visits(p)) return;
    if (MUSTER.has(p.kind) && this.musters.arrives(p)) return;
    if (p.rover && this.pedlars?.arrive(p)) return;
    if (p.rescue && !p.turned && this.bands?.arrives(p)) return; // they came to free a farm, and the gate was open (bands.js)
    if (p.after && !p.homeward) {
      p.goal = null;
      return;
    }
    if (p.against && !p.homeward && this.conquest.met(p)) return;
    if (p.horde) return this.conquest.storms(p);
    if (p.wild && !p.homeward) return this.bands.raids(p);
    if (p.kind === 'gang') {
      const g = this.gang(p.gang);
      if (p.homeward || !g) {
        if (g) {
          for (const k of GOODS) g.loot += p.load[k] ?? 0;
          g.coin = (g.coin ?? 0) + (p.coin ?? 0);
          p.coin = 0;
          g.men = this.alive(p);
          if (p.wild) g.came = true;
          g.hoard ??= {};
          for (const k of GOODS) g.hoard[k] = (g.hoard[k] ?? 0) + (p.load[k] ?? 0);
        }
        return this.#end(p);
      }
      p.lying = true;
      p.goal = null;
      p.wait = 60 + Math.floor(70 * this.r('gangs'));
      return;
    }
    const n = this.node[p.to],
      N = s.nodes[p.to];
    if (n) this.sickness.meets(p, n.id);
    if (n) this.tales.meets(p, n.id);
    if (n && p.kind === 'cart') this.mail?.arrives(p, n.id);
    if (n && (p.kind === 'cart' || p.word)) this.roadword.arrives(p, n.id);
    if (p.homeward && p.took) this.musters.home(p, p.to);
    if (p.homeward || p.kind === 'flight') {
      bringBirds(p, N, this.lofts);
      const S = s.sides[p.side];
      if (p.maimed && !p.beast) {
        // nobody of them will hold a spear or a plough again: they are home, and somebody has to feed them
        if (N) N.folk += this.alive(p).length;
        this.#fallen(p);
        this.note('came home maimed', n ?? p, {
          by: p.maimed,
          to: p.to,
          side: p.side,
          n: this.alive(p).length,
          why: because(p.why),
          w: 3,
        });
      } else if (S && ARMED.has(p.ran ?? p.kind) && !p.feud && !p.militia) {
        S.men += this.alive(p).length;
        for (const m of this.alive(p)) S.arms += TIERS[m.tier].arms;
        this.#fallen(p);
      }
      if (p.news) for (const c of p.news) this.#told(c);
      if (N) for (const k of GOODS) N.stock[k] += p.load[k] ?? 0; // what a cart could not sell, or what guards have won back
      if (N) this.carried?.home(p, p.to);
      if (N && p.kind === 'cart') this.sworn.shown(p, p.to);
      if (s.nodes[p.from] && p.kind === 'cart') s.nodes[p.from].out = 0;
      return this.#end(p);
    }
    if (p.kind === 'cart' && N && !this.sieges.lets(p, n.id)) return this.back(p);
    if (p.kind === 'cart' && N) {
      let got = 0;
      const fed = p.load.food ?? 0,
        brought = { ...p.load };
      for (const k of GOODS) {
        N.stock[k] += p.load[k] ?? 0;
        got += p.load[k] ?? 0;
        p.load[k] = 0;
      }
      N.missed = null;
      if (p.relief) delete N.promised; // what was promised has come, however hungry they still are (letters.js)
      if (N.side !== p.side)
        for (const [a, b] of [
          [N.side, p.side],
          [p.side, N.side],
        ])
          this.regard(a, b, 0.006);
      if (p.news) {
        for (const c of p.news) this.#told(c);
        p.news = null;
      }
      if (n.kind === 'city' && this.courts[N.side]) N.stock.food -= Math.min(N.stock.food, this.courts[N.side].toll(fed, s.nodes[p.from])); // prettier-ignore
      p.load.wares = Math.min(N.stock.wares, got * 0.3);
      N.stock.wares -= p.load.wares;
      this.purses.sold(p, brought, p.load.wares);
      const small = this.carried?.sells(p, n.id);
      this.ports?.of(p.from)?.sold(p, n.id, small);
      this.carried?.packs(p, n.id, p.from, false);
      p.wait = 5;
      const L = this.lofts[p.side];
      if (L?.node === n.id) L.basket(p);
      s.tally.sold++;
      const T = s.nodes[p.from]?.trader;
      if (T) T.trips++;
      this.onSold?.(p, n, got);
      this.mail?.sets(p, n.id, p.from);
      this.sworn.letter(p, n.id, p.from);
      this.back(p);
      if (p.homeward && p.legs) this.sworn.joins(p, n.id, this.roadword.fears(n.id, p.legs).said);
      return;
    }
    if (p.kind === 'patrol') {
      if (p.scene) {
        p.wait = 10;
        p.scene = false;
        p.homeward = false;
        p.goal = null;
        p.legs = null;
        p.to = p.from;
        p.turned = true;
        return this.back(p);
      }
      p.turned ? this.#end(p) : ((p.turned = true), (p.wait = 6), this.back(p));
      return;
    }
    if (p.kind === 'host') return this.#assault(p);
    this.back(p);
  }

  // ---------------------------------------------------------------- who meets whom
  #meet() {
    const { s } = this,
      l = s.parties;
    for (let i = 0; i < l.length; i++)
      for (let j = i + 1; j < l.length; j++) {
        const a = l[i],
          b = l[j];
        if (
          a.kind === 'left' ||
          b.kind === 'left' ||
          a.fight ||
          b.fight ||
          a.inn ||
          b.inn ||
          (a.side === b.side && !a.gang && !b.gang)
        )
          continue;
        const d = D(a, b);
        if (d > 95) continue;
        if (a.gang) this.#ambush(a, b, d);
        else if (b.gang) this.#ambush(b, a, d);
        else this.#eye(a, b, d);
      }
    if (s.scenes.length)
      for (const p of l)
        if (ARMED.has(p.kind) && !p.fight)
          for (const c of s.scenes) if (c.side === p.side && !c.seen && D(p, c) < 80) this.#look(p, c);
  }
  #ambush(g, o, d) {
    if (o.gang) return;
    if (g.wild) return this.bands.charges(g, o, d);
    const lying = this.hidden(g),
      us = this.might(g),
      them = this.might(o);
    if (o.kind === 'flight' || o.kind === 'helpers' || o.down) return;
    if (d < (lying ? 30 : 60) && this.sworn.dares(o, them, us)) return this.fight(o, g);
    if (
      o.kind === 'walker' &&
      !o.horse &&
      !GOODS.some(k => o.load[k] > 1) &&
      (this.gang(g.gang)?.loot ?? 0) > -6
    )
      return; // one person with nothing in their hands is not worth getting up for, unless one is hungry oneself
    if (ARMED.has(o.kind)) {
      const wanted = o.after === g.gang || (this.s.wanted[o.side]?.[g.gang]?.heat ?? 0) > 0.3;
      if (d < (o.after === g.gang ? 60 : lying ? 24 : 55) && wanted) return this.fight(o, g);
      if (!lying && us > them * 1.6 && d < 45) this.fight(g, o);
      return;
    }
    if (this.gang(g.gang)?.spares?.includes(o.homeward ? o.to : o.from)) return; // somebody asked them not to
    if (o.rover) {
      if (d < 42 && (lying || !g.homeward) && !o.stripped) this.#strip(g, o);
      return;
    }
    if (d < 42 && (lying || !g.homeward) && us > them * 0.75 && !(o.horse && this.horses?.away(o)))
      this.fight(g, o);
  }
  // Somebody alone who has a pack and no weapon puts it down and lives.
  #strip(g, o) {
    o.stripped = true;
    this.purses.won(g, o);
    this.mail?.lost(o.id, g.gang);
    for (const k of GOODS) {
      g.load[k] = (g.load[k] ?? 0) + (o.load[k] ?? 0);
      o.load[k] = 0;
    }
    const e = this.note('stripped', o, {
        by: g.gang,
        name: o.men[0]?.n,
        soul: o.men[0]?.mind ?? o.men[0]?.i,
        w: 1,
      }),
      q = this.nearest(o.x, o.z);
    this.carried?.lost(o, e, g);
    if (q.d < 80) this.#risky(q.i, o, e, o);
    // they lived, and tell it where they come next, as anybody robbed does; some would sooner forget the shirt
    if (this.r('follows') < 0.6) this.crime(o.side, g.gang, o.x, o.z, 0.3, o, e);
  }
  // Two companies of different cities, each with its own opinion of the other.
  #eye(a, b, d) {
    if (d > 60 && a.kind !== 'muster' && b.kind !== 'muster') return;
    const { s } = this,
      war = this.musters.believes(a, b.side) || this.musters.believes(b, a.side);
    if (a.truce?.to === b.id && this.day < a.truce.until) return;
    if (!s.sides[a.side] || !s.sides[b.side]) return;
    if (war && (ARMED.has(a.kind) || ARMED.has(b.kind))) {
      const [x, y] = ARMED.has(a.kind) ? [a, b] : [b, a];
      if (this.might(x) > this.might(y) * 0.6) return this.fight(x, y);
      return;
    }
    if (!war && FIELD.has(a.kind) && FIELD.has(b.kind)) this.#dislikes(a, b);
  }
  // No war, and no order from anybody; only that they cannot stand each other, and that one of them is stronger just now. Peasants in a clearing with nothing in
  // their hands are what such people are tempted by. Each two think about it once.
  #dislikes(a, b) {
    if (a.eyed?.includes(b.id) || a.homeward !== b.homeward && (a.kind === 'levy' || b.kind === 'levy')) return;
    (a.eyed ??= []).push(b.id);
    if (a.eyed.length > 6) a.eyed.shift();
    // once it has come to blows, both keep out of each other's way for a while
    if (this.day < (this.s.parted ?? 0)) return;
    const x = this.might(a),
      y = this.might(b);
    for (const [p, o, k] of [[a, b, x / (y || 0.1)], [b, a, y / (x || 0.1)]]) {
      const S = this.s.sides[p.side],
        g = -(S.regard[o.side] ?? 0) - 0.2; // how much of it is more than what neighbours always have against each other
      if (g <= 0 || k < 1.15 || !ARMED.has(p.kind) || p.homeward) continue;
      const bold = p.men.find(m => m.boss)?.bold ?? this.courts[p.side]?.will('guard')?.bold ?? 0.5;
      if (this.r('dislike') > g * (1.2 + 2 * bold) * Math.min(2, k / 1.3)) continue;
      const old = this.ledger?.deeds({ kind: ['accused', 'slain', 'fight', 'went over', 'taken', 'sacked', 'fell upon'], since: this.day - 200 }, 200).find(e => [e.from ?? e.by, e.to].sort().join() === [p.side, o.side].sort().join()), // prettier-ignore
        e = this.note('fell upon', o, { by: p.side, to: o.side, n: o.men.length, what: o.kind, why: because(old?.id, o.why), w: 2 }); // prettier-ignore
      p.blames = e?.id;
      this.s.parted = this.day + 14 + 10 * this.r('dislike');
      return this.fight(p, o);
    }
  } // prettier-ignore
  // At a place where one's own people were killed and nobody knows who did it: whoever else is standing about there with a weapon had better have an answer.
  #look(p, c) {
    const { s } = this,
      S = s.sides[p.side],
      bold = this.courts[p.side]?.will()?.bold ?? 0.5;
    for (const o of s.parties) {
      if (o.side === p.side || (!ARMED.has(o.kind) && !o.gang) || o.fight || this.hidden(o) || D(o, p) > 110)
        continue;
      c.seen = true;
      if (o.gang) {
        this.#told({ side: p.side, by: o.gang, x: c.x, z: c.z, w: c.w });
        return this.fight(p, o);
      }
      this.regard(p.side, o.side, -0.16 * c.w);
      const e = this.note('accused', c, { by: p.side, to: o.side, why: because(c.e), w: 2 });
      if (this.r('rulers') < 0.35 + 0.4 * bold - 0.8 * (S.regard[o.side] ?? 0)) {
        p.blames = e?.id; // the fight that follows is over this, and nothing else (#over)
        this.fight(p, o);
      }
      return;
    }
    const y = this.you;
    if (y && y.armed !== false && Math.hypot(y.x - p.x, y.z - p.z) < 70 && this.near(p.x, p.z)) {
      c.seen = true;
      this.#told({ side: p.side, by: 'you', x: c.x, z: c.z, w: c.w });
      this.onBlamed?.(p, c);
      return;
    }
    if (this.day - c.day > 6) c.seen = true;
  }

  // ---------------------------------------------------------------- fights
  fight(a, b) {
    const f = {
      id: this.s.next++,
      a: a.id,
      b: b.id,
      x: (a.x + b.x) / 2,
      z: (a.z + b.z) / 2,
      day: this.day,
      n: [this.borne.able(a).length, this.borne.able(b).length],
    };
    a.fight = b.fight = f.id;
    a.lying = b.lying = false;
    a.camp = b.camp = false;
    this.s.fights.push(f);
    this.champions.meets(f, a, b);
    this.onFight?.(f, a, b);
    return f;
  }
  // One exchange of blows. A game that shows a fight calls this every second or two; otherwise it is all over at once.
  round(f) {
    const a = this.party(f.a),
      b = this.party(f.b);
    if (!a || !b) return this.#over(f, a ?? b, null);
    if (f.duel) return this.champions.round(f);
    const hit = (us, them, k) => {
      const foes = this.borne.able(them);
      for (const m of this.borne.able(us)) {
        if (!foes.length) return;
        if (this.r('fights') > 0.42) continue;
        const o = foes[Math.floor(this.r('fights') * foes.length)];
        this.wound(them, o, TIERS[m.tier].hit * (0.6 + 0.9 * this.r('fights')) * k * TIERS[o.tier].soft);
        if (o.hp <= 0 || o.down !== undefined) foes.splice(foes.indexOf(o), 1);
      }
    };
    hit(a, b, this.skill(a));
    hit(b, a, this.skill(b));
    const x = this.might(a),
      y = this.might(b),
      A = this.borne.able(a).length,
      B = this.borne.able(b).length;
    if (!A || !B) return this.#over(f, A ? a : b, A ? b : a, !A && !B);
    if (a.beat || b.beat) return this.#over(f, a.beat ? b : a, a.beat ? a : b);
    if (B / f.n[1] < 0.4 && y < x * 0.6 && (!b.wild || b.horde) && !this.sworn.stands(b, y, x))
      return this.#over(f, a, b);
    if (A / f.n[0] < 0.4 && x < y * 0.6 && (!a.wild || a.horde) && !this.sworn.stands(a, x, y))
      return this.#over(f, b, a);
  }
  wound(p, m, n) {
    m.hp -= n;
    if (p.job && m.hp <= 0 && p.foe !== 'you' && this.r('fights') < 0.65) {
      m.hp = 0.12;
      p.beat = true;
      return false;
    } // they wanted what was carried, not whoever carried it
    if (m.hp > 0 || this.borne.falls(p, m)) return false;
    m.hp = 0;
    this.s.dead++;
    this.falls(m);
    this.onDeath?.(p, m);
    return true;
  }
  // Somebody has seen with their own eyes how it went (a game that shows a storm with real people in it): who won.
  settles(f, won) {
    const a = this.party(f.a),
      b = this.party(f.b);
    if (this.s.fights.includes(f) && a && b) this.#over(f, won, won === a ? b : a);
  }
  // Dead on the spot, whoever did it.
  slays(p, m) {
    if (m.dead) return;
    m.dead = true;
    m.hp = 0;
    this.s.dead++;
    this.falls(m);
    this.onDeath?.(p, m);
  }
  // It has been settled by two of them (champions.js), and the others go as they came: nobody has lost what they carry. stake: 'war', 'gate' or 'day'.
  parted(f, won, lost, e, stake) {
    const { s } = this;
    s.fights = s.fights.filter(o => o !== f);
    won.fight = lost.fight = null;
    for (const p of [won, lost]) {
      delete p.blames;
      p.men = p.men.filter(m => m.hp > 0);
      (p.eyed ??= []).push((p === won ? lost : won).id);
      p.truce = { to: (p === won ? lost : won).id, until: this.day + 4 }; // they let each other go
    }
    s.parted = Math.max(s.parted ?? 0, this.day + 10);
    const node = won.siege ?? lost.siege;
    // home, all of them, and with their heads down
    lost.after = lost.legs = null;
    lost.siege = null;
    if (lost.gang) this.back(lost);
    else {
      const h =
        this.nearNode(lost, q => s.nodes[q.id].side === lost.side && q.id !== node) ?? this.node[lost.from];
      lost.goal = [h.x, h.z];
      lost.to = h.id;
      lost.homeward = true;
    }
    this.conquest?.fought?.(won, lost, e);
    if (won.siege) this.#taken(won, e);
    else if (stake === 'war' && this.atWar(won.side, lost.side)) {
      this.back(won);
      this.#peace(won.side, e, won);
    } else if (won.gang) {
      won.held = false;
      this.back(won);
    } else if (won.after) won.goal = null;
  }
  #over(f, won, lost, both) {
    const { s } = this;
    s.fights = s.fights.filter(o => o !== f);
    if (won) won.fight = null;
    if (!lost) return;
    lost.fight = null;
    this.honours.over(won, lost, f); // before those who lie there are taken out of it
    const names = [...lost.men, ...won.men].filter(m => !(m.hp > 0) && m.n).map(m => m.n), // prettier-ignore
      sworn = [lost, won].filter(p => p.feud && p.men.some(m => m.n === p.feud.name && !(m.hp > 0))); // whoever swore it, and fell
    const n = lost.men.length - this.alive(lost).length, // dead; whoever only lies there is another matter (borne.js)
      down = this.borne.parts(lost, both ? null : won),
      left = this.borne.able(lost),
      S = s.sides[lost.side],
      W = s.sides[won.side];
    lost.men = left;
    if (lost.horse) lost.fellTo = { by: won.gang ?? won.side, lies: down?.men.some(m => m.hp > 0) };
    const fell = won.men.length - this.alive(won).length;
    won.men = this.alive(won);
    // off the wall everybody is as easy to kill as anybody
    for (const p of [won, lost]) if (p.wall) { for (const m of p.men) m.hp = Math.min(m.hp, TIERS[m.tier].hp); delete p.wall; } // prettier-ignore
    if (S) {
      S.fear = Math.min(1, S.fear + 0.12);
      S.weary += 0.011 * n;
    }
    if (W) W.weary += 0.011 * fell;
    const at = { x: f.x, z: f.z },
      who = p => p.gang ?? p.side;
    const e = lost.job
      ? null
      : this.note(lost.kind === 'cart' ? 'robbed' : 'fight', at, {
          by: who(won),
          to: who(lost),
          why: because(won.blames, lost.blames, won.why, lost.why), // what each side was there for
          dead: n + fell,
          fell: n, // of them on the side that lost
          ...this.driven.sent(won, lost), // the neighbours of a farmer, and not their city
          names: names.length ? names.slice(0, 3) : undefined, // whoever buries them asks
          w: n + fell > 7 ? 2 : 1,
          goods: lost.kind === 'cart' ? Object.keys(lost.load).filter(k => lost.load[k] > 1) : undefined,
          node: lost.kind === 'cart' ? (lost.homeward ? lost.to : lost.from) : undefined,
        });
    if (lost.fellTo) lost.fellTo.e = e?.id;
    delete won.blames;
    delete lost.blames;
    // whoever lies there now lies there because of this, wherever they are carried (borne.js)
    if (e) for (const m of [...won.men, ...(down?.men ?? [])]) if (lies(m) && m.hp > 0) m.why ??= e.id;
    this.onOver?.(f, won, lost, e);
    for (const p of sworn) this.#falls(p, who(p === won ? lost : won), at, e);
    this.sworn.fought(won, lost, e);
    if (won.gang || W || won.sworn) {
      for (const k of GOODS) {
        won.load[k] = (won.load[k] ?? 0) + (lost.load[k] ?? 0);
        lost.load[k] = 0;
      }
      this.purses.won(won, lost);
    }
    this.lies.over(f, won, lost, TIERS);
    if (lost.kind === 'cart') {
      this.carried?.lost(lost, e, won.gang ? won : null);
      s.tally.lost++;
      this.mail?.lost(lost.id, won.gang ?? null);
      const q = this.nearest(f.x, f.z);
      if (q.d < 80) this.#risky(q.i, f, e, this.alive(lost).length ? lost : null);
    }
    if (lost.kind === 'cart' && lost.from && s.nodes[lost.from]) {
      this.#mourn(lost, who(won), at, left.length > 0, e, down);
      s.nodes[lost.from].out = 0;
      s.nodes[lost.from].missed = { day: this.day, x: f.x, z: f.z, by: who(won), food: true, e: e?.id };
      const N = s.nodes[lost.to];
      if (N) N.missed = { day: this.day, x: f.x, z: f.z, by: who(won), e: e?.id };
    }
    if (S && lost.side !== won.side)
      this.crime(
        lost.side,
        won.gang ?? won.side,
        f.x,
        f.z,
        lost.kind === 'cart' ? 1 : lost.job ? 0.5 : 0.35 * n,
        left.length ? lost : down,
        e,
      );
    if (won.beast && lost.gang) this.driven.fought(won, lost.gang, true, e);
    if (lost.beast && won.gang) this.driven.fought(lost, won.gang, false, e);
    if ((W || won.sworn) && won.side !== lost.side && lost.gang) {
      const g = this.gang(lost.gang);
      if (g && !left.length && !lost.wild) this.#broken(g, won.side, e);
      else if (W && won.after === lost.gang && s.wanted[won.side][lost.gang])
        s.wanted[won.side][lost.gang].heat *= 0.6; // it may have been forgotten while they fought
    }
    if (W && S && won.side !== lost.side)
      for (const [x, y] of [
        [lost.side, won.side],
        [won.side, lost.side],
      ])
        this.regard(x, y, -0.05 * (n + fell));
    if (W && lost.gang && won.kind === 'cart')
      (won.news ??= []).push({ side: won.side, by: lost.gang, x: f.x, z: f.z, w: 0.4 });
    const job = lost.job && this.jobs?.of(lost.id);
    lost.beat = false;
    if (job && !left.length) this.jobs.dead(job, who(won));
    if (left.length) {
      if (lost.horse) this.horses?.robbed(lost, won.gang ?? won.side);
      if (lost.gang || lost.sworn) this.back(lost);
      else if (job) this.jobs.hurt(lost, who(won));
      else {
        const h = this.nearNode(lost, q => s.nodes[q.id].side === lost.side);
        if (lost.kind === 'cart' || lost.kind === 'patrol') this.#run(lost);
        lost.after = null;
        lost.legs = null;
        lost.goal = [h.x, h.z];
        lost.to = h.id;
        lost.homeward = true;
      }
    } else {
      this.musters.lost(lost);
      this.#end(lost);
    }
    if (both) {
      this.musters.lost(won);
      this.borne.parts(won, null);
      this.#end(won);
    } else if (won.gang) {
      won.held = false;
      this.back(won);
      this.borne.sees(won);
    } else if (this.borne.sees(won) && !(won.kind === 'host' && won.siege)) {
      /* first those who lie there */
    } else if (won.beast) won.tip ? (won.goal = [...won.tip]) : this.back(won);
    else if (won.after) won.goal = null;
    else if (won.kind === 'host' && won.siege) this.#taken(won);
    else if (won.goal && !won.legs) {
      /* goes on across country */
    }
    this.conquest.fought(won, lost, e);
    this.sieges.fought(won, lost);
  }
  // They run for it. `ran`: what they were, so that soldiers are soldiers again when they get home.
  #run(p) {
    p.ran ??= p.kind;
    p.kind = 'flight';
  }
  // A driver who did not come home: somebody there may not leave it at that, if anybody knows who it was.
  #mourn(p, by, at, known, e, down) {
    const { s } = this,
      N = s.nodes[p.from],
      T = N?.trader;
    if (!T || [...p.men, ...(down?.men ?? [])].some(m => m.n === T.name && m.hp > 0)) return;
    // nor while they lie hurt in a bed somewhere and another drove: of that, only the bed can tell
    if (this.ledger?.get(e?.id)?.kind !== 'died of wounds' && this.borne.misses(T.name)) return;
    N.folk = Math.max(1, N.folk - 1);
    N.trader = null;
    N.lost = { name: T.name, day: this.day, by: known ? by : null };
    // whoever died of it in a bed is in the book already: one death is one deed
    const was = this.ledger?.get(e?.id),
      bed = was?.kind === 'died of wounds' ? was : null,
      k =
        bed ??
        this.note('trader killed', at, {
          by,
          to: p.from,
          name: T.name,
          soul: T.i,
          why: because(e?.id),
          trips: T.trips,
          w: 2,
        }),
      a = T.kin.find(k => k.bold > 0.45);
    if (k) N.lost.e = k.id; // whatever the place does about it names it
    N.kin = T.kin;
    if (known && a)
      (s.feuds ??= []).push({
        node: p.from,
        side: N.side,
        by,
        i: a.i,
        name: a.name,
        is: a.is,
        of: T.name,
        at: [at.x, at.z],
        from: this.day + 1 + 2 * this.r('feuds'),
        why: k?.id,
      });
  }
  #avenge() {
    // two or three of them, badly armed and with nothing to lose
    const { s } = this;
    for (const f of [...(s.feuds ?? [])]) {
      if (f.from > this.day) continue;
      s.feuds.splice(s.feuds.indexOf(f), 1);
      if (f.by !== 'you' && !this.gang(f.by)) continue;
      const n = this.node[f.node];
      this.want(f.side, f.by, 0.3, ...f.at, f.why);
      const p = this.#send('hunters', f.side, n, {
        after: f.by,
        goal: [...f.at],
        since: this.day,
        rank: 0,
        feud: { i: f.i, name: f.name, is: f.is, of: f.of },
        men: [
          this.#man(2, { n: f.name, ...(f.i && { i: f.i }) }),
          ...Array.from({ length: Math.floor(3 * this.r('feuds')) }, () => this.#man(1)),
        ],
      });
      if (p) p.why = this.note('sworn', n, { by: f.node, to: f.by, name: f.name, soul: f.i, is: f.is, of: f.of, why: because(f.why), w: 2 })?.id; // prettier-ignore
    }
  }
  // Whoever swore it has fallen. The next bold one of the dead driver's kin may swear in turn, for that: each of them once at most, for the dead swear
  // nothing more and the kin are few.
  #falls(p, by, at, e) {
    const { s } = this,
      F = p.feud,
      N = s.nodes[p.from],
      o = this.note('fell avenging', at, { by, to: p.from, name: F.name, soul: F.i, is: F.is, of: F.of, why: because(e?.id ?? p.why), w: 2 }); // prettier-ignore
    if (!N?.kin?.some(k => k.name === F.name)) return;
    N.kin = N.kin.filter(k => k.name !== F.name);
    const a = N.kin.find(k => k.bold > 0.45);
    if (a && (by === 'you' || this.gang(by)) && this.r('feuds') < 0.5)
      (s.feuds ??= []).push({ node: p.from, side: N.side, by, i: a.i, name: a.name, is: a.is, of: F.of, at: [at.x, at.z], from: this.day + 2 + 3 * this.r('feuds'), why: o?.id }); // prettier-ignore
  }
  // Somebody did something to one side's people. teller: a party that lived to tell of it; without one, nobody knows who it was, only where.
  crime(side, by, x, z, w, teller, e) {
    const { s } = this,
      S = s.sides[side];
    if (!S || w <= 0) return;
    S.fear = Math.min(1, S.fear + 0.1 * w);
    const c = { side, by, x, z, w, day: this.day, e: e?.id };
    if (teller && letGo(teller, c, this.lofts)) return;
    if (teller) (teller.news ??= []).push(c);
    else {
      s.scenes.push({ side, x, z, w, day: this.day, e: e?.id });
      if (s.scenes.length > 24) s.scenes.shift();
    }
  }
  told(c) {
    this.#told(c);
  }
  #told(c) {
    if (this.sides.includes(c.by)) {
      if (c.by !== c.side) this.regard(c.side, c.by, -0.12 * c.w);
      return;
    }
    this.want(c.side, c.by, c.w, c.x, c.z, c.e);
  }
  // e: the number of what they did in the ledger, if it is there.
  // Whether whoever is playing rules there. Nobody is sent after their own ruler.
  yours(side) {
    return !!this.s.sides[side]?.ruler?.you;
  }
  want(side, by, w, x, z, e) {
    const L = this.s.wanted[side];
    if (!L || (by === 'you' && this.yours(side))) return;
    const W = (L[by] ??= { heat: 0, last: [x, z], since: this.day }),
      was = price(W.heat);
    W.heat = Math.min(24, W.heat + w);
    W.last = [x, z];
    if (e) W.e = e; // the last thing they are wanted for: whoever is sent goes for that
    if (!was && price(W.heat) && this.gang(by)) this.note('price set', this.node[this.set.sides[side].seat], { by: side, to: by, name: this.gang(by).boss, soul: this.gang(by).men.find(m => m.n === this.gang(by).boss)?.i, n: price(W.heat), why: because(W.e), w: 1 }); // prettier-ignore
    this.onWanted?.(side, by, W, w, e);
  }
  regard(a, b, by) {
    const F = this.s.sides[a]?.regard;
    if (F && b in F) F[b] = clamp(F[b] + by, -1, 1);
  }
  atWar(a, b) {
    const w = this.s.war;
    return !!w && w.of.includes(a) && w.of.includes(b) && a !== b;
  }
  rank(heat) {
    let r = -1;
    for (let i = 0; i < RANKS.length; i++) if (heat >= RANKS[i].heat) r = i;
    return r;
  }

  // ---------------------------------------------------------------- gangs
  #gather(near) {
    // people with nothing to lose, and somewhere to hide
    const { s, set } = this,
      free = set.lairs.filter(l => !this.sworn?.serfs.near(...l, 450) && s.gangs.every(g => Math.hypot(g.x - l[0], g.z - l[1]) > 500)); // prettier-ignore
    if (!free.length) return;
    const l = near
        ? free.sort(
            (a, b) => Math.hypot(a[0] - near.x, a[1] - near.z) - Math.hypot(b[0] - near.x, b[1] - near.z),
          )[Math.floor(this.r('gangs') * 3) % free.length]
        : this.one('gangs', free),
      boss = this.#man(2, { boss: true }),
      n = 3 + Math.floor(this.r('gangs') * 3),
      g = {
        id: 'g' + s.next++,
        name: `${boss.n}'s band`,
        boss: boss.n,
        x: l[0],
        z: l[1],
        men: [boss, ...Array.from({ length: n }, () => this.#man(1))],
        loot: 0,
        hoard: {},
        bold: this.r('gangs'),
        since: this.day,
        next: this.day + 1 + 2 * this.r('gangs'),
      };
    s.gangs.push(g);
    (s.names ??= {})[g.id] = g.name;
    // why: what this gang came of, for whatever it does that nobody gave it a reason for (driven.js)
    g.why = this.note('gathered', g, { by: g.id, name: g.name, why: because(near && s.nodes[near.id].hungry), w: 1 })?.id; // prettier-ignore
    return g;
  }
  // People who are there already make a band of their own, at a place of their own. names: who, but for the boss, who is nobody trade knows.
  joinUp(at, boss, names) {
    const { s } = this,
      g = {
        ...{ id: 'g' + s.next++, name: `${boss}'s band`, boss, x: at.x, z: at.z },
        men: names.map(n => ({ ...this.#man(1), n })),
        ...{ loot: 4, hoard: {}, bold: 0.5, since: this.day, next: this.day + 1 },
      };
    s.gangs.push(g);
    (s.names ??= {})[g.id] = g.name;
    g.why = this.note('gathered', g, { by: g.id, name: g.name, w: 1 })?.id;
    return g;
  }
  // ---- a price on somebody. What every city gives for a gang now: [{ side, coin }]. Nobody can give more than there is.
  prices(id) {
    const l = [];
    for (const side of this.sides) {
      const coin = Math.min(price(this.s.wanted[side][id]?.heat ?? 0), Math.floor(this.purses.of(this.set.sides[side].seat) / 4)); // prettier-ignore
      if (coin > 0) l.push({ side, coin });
    }
    return l;
  }
  // Somebody has said where a gang has its fire. A city sends enough people for it, and they go there and nowhere else. Gives back who went, or null.
  tip(side, id, { x, z }) {
    const W = this.s.wanted[side]?.[id],
      g = this.gang(id);
    if (!W || !g) return null;
    const { seat } = this.set.sides[side],
      p = this.fitOut(side, Math.max(4, Math.min(12, g.men.length + 3)), 3, 'hunters', this.node[seat], { after: id, goal: [x, z], since: this.day + 3, rank: 1, tip: [x, z] }); // prettier-ignore
    W.last = [x, z];
    if (!p) return null;
    W.next = this.day + 3;
    p.why = this.note('sent', this.node[seat], { by: side, to: id, rank: 1, why: because(W.e), w: 1 })?.id;
    return p;
  }
  // They stand where they were told that the fire is: somebody is there, or the ashes are cold. onFound(p, g, whether they were there).
  #finds(p) {
    const g = this.gang(p.after),
      [x, z] = p.tip,
      out = g && s_party(this.s, g),
      there = !!g && !out && Math.hypot(g.x - x, g.z - z) < 80;
    delete p.tip;
    // people of a farm who want nothing but what was theirs (driven.js)
    if (p.beast && this.driven.finds(p, g, there, out && Math.hypot(g.x - x, g.z - z) < 80))
      return this.back(p);
    this.onFound?.(p, g, there);
    if (!there) return this.back(p);
    const q = this.#send('gang', 'gang', { id: null, x: g.x, z: g.z }, { gang: g.id, men: g.men, homeward: true, goal: [g.x, g.z] }); // prettier-ignore
    q.from = null;
    this.fight(p, q);
  }
  // Somebody is taken away from a gang alive. The next one is boss, if anybody is left who wants to be led; if not, there is no gang any more, and it is null.
  loses(g, m, by) {
    g.men = g.men.filter(o => o !== m && o.i !== m.i);
    const p = s_party(this.s, g);
    if (p) p.men = g.men;
    if (this.alive(g).length < 2) {
      if (p) this.#end(p);
      this.#broken(g, by);
      return null;
    }
    if (m.n === g.boss) {
      const next = this.alive(g).reduce((a, b) => (b.tier > a.tier ? b : a));
      next.boss = true;
      g.boss = next.n;
      g.name = (this.s.names ??= {})[g.id] = `${next.n}'s band`;
    }
    return g;
  }
  // And comes back to it, one way or another.
  rejoins(g, m) {
    if (!this.gang(g.id) || g.men.some(o => o.i === m.i)) return false;
    m.hp = Math.max(1, m.hp);
    g.men.unshift(m);
    if (m.boss) {
      for (const o of g.men) if (o !== m) delete o.boss;
      g.boss = m.n;
      g.name = this.s.names[g.id] = `${m.n}'s band`;
    }
    return true;
  }
  // e: the fight it ended in, if it was one
  #broken(g, by, e) {
    const { s } = this,
      paid = this.prices(g.id);
    s.gangs = s.gangs.filter(o => o !== g);
    if (g.coin)
      this.purses.put(this.sides.includes(by) ? this.set.sides[by].seat : this.nearNode(g).id, g.coin); // found, or spent by whoever got away
    for (const id of this.sides) delete s.wanted[id][g.id];
    const o = this.note('broken', g, {
      by,
      to: g.id,
      name: g.name,
      why: because(e?.id),
      folk: e?.folk,
      w: 2,
    });
    this.homeagain.scatters(g, o);
    if (this.sides.includes(by)) this.#recover(g, by, o);
    else if (this.sworn.of(by)) this.sworn.broke(by, paid);
    this.onBroken?.(g, by, paid);
  }
  // What guards find in a camp: half goes to whoever was robbed last, and half to the city that sent them.
  #recover(g, by, e) {
    const M = this.ledger?.deeds({ kind: 'robbed', by: g.id }, 1)[0],
      from = this.node[M?.node],
      n = from?.kind === 'farm' ? this.node[from.to] : from;
    if (!n || !g.hoard) return;
    let k = 0;
    for (const w of GOODS) {
      const v = (g.hoard[w] ?? 0) / 2;
      this.s.nodes[n.id].stock[w] += v;
      this.s.nodes[this.set.sides[by].seat].stock[w] += v;
      k += v;
    }
    if (k > 1) this.note('goods returned', n, { by, to: n.id, what: 'goods', half: true, why: because(e?.id), w: 1 }); // prettier-ignore
  }
  #prowl(g) {
    // out to a piece of road where carts go by, not too far from home, with some cover beside it
    const { s } = this;
    if (g.tip && !s_party(s, g) && g.men.length > 1) {
      // somebody has told them of a cart (letters.js)
      const c = this.passing(g, 2000).find(
        c => c.p.to === g.tip.to && (c.p.relief || (g.tip.food && c.p.load.food > 8)),
      );
      if (c && this.raid(g, c.i, c.m)) {
        const L = this.lofts[c.p.side];
        if (L) L.post.s.smell = Math.min(1, L.post.s.smell + 0.2); // how did they know?
        return void delete g.tip;
      }
      if (this.day > g.tip.until) delete g.tip;
    }
    if (s_party(s, g) || g.men.length < 2 || g.next > this.day) return;
    if (g.held) return;
    let best = null,
      e = 0;
    for (let k = 0; k < 14; k++) {
      const i = Math.floor(this.r('gangs') * this.ways.length),
        w = this.ways[i],
        m = this.r('gangs') * w.long,
        q = this.on(i, m),
        d = Math.hypot(q.x - g.x, q.z - g.z),
        n = this.nearNode(q);
      if (d > 1300 || (n && D(n, q) < (n.kind === 'city' ? 420 : 170))) continue;
      const v = ((0.3 + (s.busy[i] ?? 0)) * (0.5 + this.r('gangs'))) / (300 + d);
      if (v > e) {
        e = v;
        best = [i, m, q];
      }
    }
    if (!best) return;
    this.raid(g, best[0], best[1]);
  }
  // A gang goes out to lie in wait beside road i, m metres along it. pace: metres in a step, where they are in a hurry.
  raid(g, i, m, pace) {
    if (s_party(this.s, g)) return null;
    const q = this.on(i, m),
      a = this.on(i, m + 2),
      dx = a.x - q.x,
      dz = a.z - q.z,
      l = Math.hypot(dx, dz) || 1,
      side = this.r('gangs') < 0.5 ? 1 : -1;
    g.next = this.day + 0.7 + 1.6 * this.r('gangs') * (1.3 - g.bold);
    const p = this.#send(
      'gang',
      'gang',
      { id: null, x: g.x, z: g.z },
      {
        gang: g.id,
        men: g.men,
        ...(pace && { pace }),
        goal: [q.x - (dz / l) * 13 * side, q.z + (dx / l) * 13 * side],
        road: [q.x, q.z],
      },
    );
    if (p) p.from = null;
    return p;
  }
  // The carts on the road now that a gang could be waiting for, if it left at once: [{ p, i, m, x, z, d: how far from its camp, in: steps until then }]
  passing(g, far = 1250, pace = 29) {
    const l = [];
    for (const p of this.s.parties) {
      if (p.kind !== 'cart' || p.fight || !p.legs || p.goal) continue;
      let gone = 0,
        best = null;
      for (let k = p.leg; k < p.legs.length; k++) {
        const [i, on] = p.legs[k],
          w = this.ways[i],
          from = k === p.leg ? p.gone : 0;
        for (let u = from + 40; u < w.long; u += 50) {
          const m = on ? u : w.long - u,
            q = this.on(i, m),
            d = D(q, g),
            wait = (gone + u - from) / 24 + p.wait,
            there = ((this.set.lead ? 1.3 : 1) * d) / pace, // steps: through the wood nobody goes as fast as on a road, nor straight
            n = this.nearNode(q);
          if (d > far || wait < there + 3 || wait > there + 50) continue;
          if (n && D(n, q) < (n.kind === 'city' ? 420 : 170)) continue;
          if (!best || wait < best.in) best = { p, i, m, ...q, d, in: wait };
        }
        gone += w.long - from;
      }
      if (best) l.push(best);
    }
    return l.sort((a, b) => a.in - b.in);
  }
  // A gang packs up and makes its fire somewhere else. False if there is nowhere, or they are out.
  shift(g) {
    if (s_party(this.s, g)) return false;
    const l = this.set.lairs
      .filter(
        ([x, z]) =>
          Math.hypot(x - g.x, z - g.z) > 400 &&
          !this.sworn?.serfs.near(x, z, 450) &&
          this.s.gangs.every(o => o === g || Math.hypot(o.x - x, o.z - z) > 500),
      )
      .sort((a, b) => Math.hypot(a[0] - g.x, a[1] - g.z) - Math.hypot(b[0] - g.x, b[1] - g.z))[0];
    if (!l) return false;
    [g.x, g.z] = l;
    return true;
  }

  // ---------------------------------------------------------------- once a day
  #dawn() {
    const { s } = this,
      d = Math.floor(this.day),
      season = Math.floor((d % YEAR) / (YEAR / 4));
    this.onDawn?.(d);
    this.sieges.dawn();
    this.follows.dawn();
    this.sickness.dawn(season);
    this.tales.dawn();
    const first = s.sky === undefined;
    s.sky = crop(d, s.seed); // what the fields give, under the one sky of the land (climate.js)
    if (d % YEAR === YEAR / 2 || first) {
      if (s.sky < 0.7) this.note('bad harvest', this.node[this.set.sides[this.sides[0]].seat], { w: 2 });
    }
    this.ports?.dawn();
    for (const n of this.set.nodes) this.#live(n, season);
    this.purses.dawn();
    this.lies.dawn();
    for (const id in this.gates) this.gates[id].dawn();
    for (const id in this.lofts) this.lofts[id].dawn();
    this.mail?.dawn();
    for (const g of [...s.gangs]) {
      const share = 0.9 * g.men.length;
      g.loot -= share;
      if (g.hoard)
        for (const k of GOODS)
          if (g.hoard[k] > 0)
            g.hoard[k] = Math.max(0, k === 'food' ? g.hoard[k] - share * 0.5 : g.hoard[k] * 0.985 - 0.08);
      /* eaten, burnt, or bartered away a piece at a time */ if (g.loot > 22 && g.men.length < 14) {
        g.loot -= 14;
        g.men.push(this.#man(this.r('gangs') < 0.25 ? 2 : 1));
      } else if (g.loot < -26) {
        g.loot = -8;
        if (g.men.length > 2 && !s_party(s, g)) g.men.pop();
        else if (!s_party(s, g) && this.r('gangs') < 0.3) {
          this.#broken(g, null);
          continue;
        }
      }
      for (const m of g.men) {
        m.hp = Math.min(TIERS[m.tier].hp, m.hp + 0.25);
        if (!s_party(s, g) && m.hp > 0.5) delete m.down; // on their feet again
      }
      this.#prowl(g);
    }
    let hunger = 0;
    for (const id in s.nodes) hunger += s.nodes[id].hunger;
    if (
      s.gangs.length < 7 &&
      this.r('gangs') < 0.035 + 0.05 * hunger + (s.gangs.length < 2 ? 0.1 : 0) + (s.war ? 0.05 : 0)
    ) {
      const sad = this.set.nodes.filter(n => s.nodes[n.id].hunger > 0.3);
      this.#gather(sad.length ? this.one('gangs', sad) : undefined);
    }
    for (const id of this.sides) this.#govern(id);
    if (this.set.leaks) for (const id of this.sides) this.#leak(id);
    this.borne.dawn();
    this.inns?.dawn(season);
    this.jobs?.dawn();
    this.pedlars?.dawn();
    this.horses?.dawn();
    this.needs?.dawn();
    this.driven.dawn();
    this.homeagain.dawn();
    this.evidence.dawn();
    this.kept.dawn();
    this.owns.dawn();
    this.collectors?.dawn();
    this.sworn.dawn();
    this.brought.dawn(Math.floor(this.day));
    this.carried?.dawn();
    this.kitchens?.dawn();
    this.happens?.dawn();
    this.honours.dawn();
    this.#avenge();
    this.#war();
    this.bands?.dawn();
    this.conquest.dawn();
    this.roadword.dawn();
    this.known.clear();
    s.scenes = s.scenes.filter(c => this.day - c.day < 8);
    for (const i in s.busy) s.busy[i] *= 0.97;
  }
  #live(n, season) {
    const { s } = this,
      N = s.nodes[n.id],
      K = N.stock;
    if (!N) return;
    if (n.own && this.#kept(N)) {
      N.came = (N.came ?? 0) + K.food - N.lay; // stores()
      N.lay = K.food;
    }
    if (N.out && !s.parties.some(p => p.id === N.out)) N.out = 0;
    const side = s.sides[N.side],
      safe = 1 + Math.round(2.4 * (side?.fear ?? 0) + this.r('places') * 0.6),
      cart = (to, load, guards = safe) => {
        if (!N.trader) {
          if (this.day - (N.lost?.day ?? -9) < 6 || N.folk < 3) return;
          const heir = N.kin?.length && this.r('places') < 0.5 ? N.kin[0] : null;
          this.#trader(n.id, heir?.name, heir?.i);
          if (heir) this.note('took the cart', n, { by: n.id, name: heir.name, soul: heir.i, is: heir.is, of: N.lost?.name, why: because(N.lost?.e), w: 1 }); // prettier-ignore
        }
        if (N.wary > this.day || this.borne.misses(N.trader.name)) return;
        // nobody goes where everybody lies ill, unless they are starving there or at home
        if (
          this.sickness.of(to) > 0.12 + 0.2 * N.trader.brave &&
          s.nodes[to].hunger < 0.3 &&
          N.hunger < 0.3
        ) {
          N.wary = this.day + 4;
          if (!(this.day - N.kept < 24))
            this.note('kept away', n, { by: n.id, to, name: N.trader.name, soul: N.trader.i, why: because(this.sickness.s[to]?.e), w: 0 }); // prettier-ignore
          N.kept = Math.floor(this.day);
          return;
        }
        const way = this.route(n.id, to),
          { said, own: alone } = way ? this.roadword.fears(n.id, way, N.trader) : { said: 0, own: 0 },
          own = alone * this.sworn.eases(n.id, said), // with sworn brothers beside the cart one dares more
          most = 0.55 + N.trader.brave,
          // what they say about it once, and then not again every week
          says = kind => {
            if (N.said?.[0] === kind && N.said[1] === N.trader.name && this.day - N.said[2] < 48) return;
            N.said = [kind, N.trader.name, Math.floor(this.day)];
            this.note(kind, n, { by: n.id, to, name: N.trader.name, soul: N.trader.i, trips: N.trader.trips, why: because(...way.map(l => this.roadword.why(n.id, l[0]))), w: 1 }); // prettier-ignore
          };
        if (own > most && s.nodes[n.id].hunger < 0.6) {
          N.wary = this.day + 7;
          says('road given up');
          return;
        }
        if (said > most && own <= most) says('drove all the same');
        s.tally.carts++;
        const p = this.#send('cart', N.side, n.id, {
          to,
          men: [
            this.#man(0, { n: N.trader.name, ...(N.trader.i && { i: N.trader.i }) }),
            ...Array.from({ length: guards }, () => this.#man(1)),
          ],
          load,
        });
        if (!p) return;
        for (const k in load) K[k] -= load[k];
        this.purses.sets(p);
        takeBird(p, N, this.lofts);
        if (!n.port) this.carried?.packs(p, n.id, to);
        this.sworn.joins(p, n.id, said);
        N.out = p.id;
        return p;
      };
    if (n.kind === 'farm') {
      const T0 = s.nodes[n.to];
      if (N.folk < 2 && !N.yours) {
        if (N.folk > 0) {
          N.folk = 0;
          N.left = this.day;
          K.food = 0;
          this.note('left empty', n, { to: n.id, w: 2 });
        }
        if (!this.untaken(n).length && this.r('places') < 0.04) {
          N.folk = 4;
          T0.folk -= 4;
          T0.moved = (T0.moved ?? 0) + 4;
          N.side = T0.side;
          this.note('settled', n, { by: n.to, to: n.id, w: 2 });
        }
        return;
      }
      K.food = Math.min(
        60 * Math.max(0.5, n.size ?? 1),
        K.food +
          [4, 5.4, 7.2, 2][season] *
            (n.size ?? 1) *
            s.sky *
            Math.min(1.5, Math.max(0, N.folk - (N.slack ?? 0)) / (n.hands ?? 8)) * // slack: those of them whose work a game counts itself
            this.sickness.hands(n.id),
      );
      N.folk += K.food > 4 && N.folk < (n.room ?? 13) ? 0.012 : 0;
      // A full town, and room on the land: a family leaves the one for the other.
      if (
        n.room &&
        !this.node[n.to].own &&
        N.folk < n.room - 3 &&
        K.food > 4 &&
        T0.folk > 36 &&
        T0.hunger < 0.1 &&
        (side?.fear ?? 0) < 0.4 &&
        this.r('homesteads') < 0.025
      ) {
        N.folk += 3;
        T0.folk -= 3;
        T0.moved = (T0.moved ?? 0) + 3;
      }
      if (N.missed && this.day - N.missed.day < 1.5) N.folk -= 1.6 * this.r('places');
      N.side = s.nodes[n.to].side;
      if (K.food > 14 && !N.out) cart(n.to, { food: Math.min(24, K.food - 2) });
      return;
    }
    if (n.kind === 'town') {
      // where everybody is known by name (own), somebody else counts them every day, and a handful still live there and trade; it is empty when it is empty, and said once
      if (n.own && N.folk > 0) N.left = null;
      if (this.again.keeps(n)) {
        if (this.again.bare(N)) return this.again.waits(n, N);
        if (this.again.dwindles(n, N)) return;
        this.again.fills(n, N);
      } else if (N.folk < (n.own ? 1 : 6)) {
        if (n.own) {
          if (N.left != null) return;
          N.left = this.day;
          this.note('left empty', n, { to: n.id, w: 3 });
        } else if (N.folk > 0) {
          N.folk = 0;
          N.left = this.day;
          this.note('left empty', n, { to: n.id, w: 3 });
        } else if (
          this.day - N.left > 40 &&
          s.nodes[this.set.sides[N.side].seat].hunger < 0.1 &&
          this.r('places') < 0.03
        ) {
          N.folk = 14;
          N.burnt = Math.max(0, N.burnt - Math.max(0, 3 - N.houses)); // on the ashes, where there are any
          N.houses = Math.max(3, N.houses);
          N.hunger = 0;
          N.loyal = 0.7;
          K.food = 25;
          this.note('settled', n, { by: N.side, to: n.id, w: 3 });
        }
        return;
      }
      const told = n.own && this.#kept(N), // somebody else keeps the book of who lives and eats there, and what is left (stores)
        eat = N.folk * RATION,
        room = N.houses * HOME + N.huts * HUT,
        gone =
          (N.hunger > 0.6 ? 0.12 : N.hunger > 0.2 ? 0.02 : 0) +
          (N.folk > room + 3 ? 0.15 : 0) +
          (this.purses.ease(n) < 0.25 ? 0.03 : 0); // no bread, no roof for all of them, or nobody who can pay for work
      if (!n.own) {
        N.folk = Math.max(
          0,
          N.folk - gone + (N.hunger <= 0.2 && K.food > 20 && N.folk < room + 2 ? 0.05 : 0),
        );
        if (gone) this.#seek(n, N, gone * 0.7); // the rest are dead
      } else if (!told) N.folk += (n.folk - N.folk) * 0.01; // nobody has looked for a while: they manage
      this.#roofs(n, N);
      this.#huts(n, N);
      if (!told) {
        K.food -= Math.max(0, K.food - 60) * 0.03; // what no barn holds the mice have
        K.food -= Math.min(K.food, eat);
        K.food += [1.5, 2.2, 3, 0.6][season] * s.sky * this.#fields(n);
      }
      if (n.craft) K[n.craft] = Math.min(60, K[n.craft] + 0.085 * N.folk * (1 - 0.6 * N.hunger) * this.sickness.hands(n.id) * (n.craft === 'wood' ? this.land.woods(n) : 1)); // prettier-ignore
      // sheep are shorn in spring, and a town keeps what it wears itself
      K.wool = Math.min(30, (K.wool ?? 0) + (season ? 0 : SHEARS * N.folk));
      this.#warm(n, N, season);
      if (!told) N.hunger = clamp(N.hunger + (K.food < 1 ? 0.1 : K.food < 8 ? 0.02 : -0.12), 0, 1);
      for (const k of ['wood', 'iron', 'wares']) if (k !== n.craft) K[k] *= 0.94; // what comes from elsewhere is used up
      if (!N.out && K.food > 26) {
        const need = this.nearNode(
          n,
          q =>
            q !== n &&
            q.kind === 'town' &&
            s.nodes[q.id].side === N.side &&
            s.nodes[q.id].folk > 5 &&
            s.nodes[q.id].stock.food < 6 &&
            Math.hypot(q.x - n.x, q.z - n.z) < 1700 &&
            !s.parties.some(p => p.kind === 'cart' && p.to === q.id && p.load.food > 4),
        );
        if (need) cart(need.id, { food: 13 });
      }
      if (n.port) this.ports?.of(n.id)?.sends(cart);
      else if (!N.out && (K[n.craft] > 15 || K.food > 46))
        cart(this.set.sides[N.side].seat, {
          [n.craft]: Math.min(24, K[n.craft]),
          ...(K.food > 34 ? { food: Math.min(14, K.food - 30) } : {}),
          ...(K.wool > 1 ? { wool: Math.min(6, K.wool) } : {}),
        });
      if (N.guard) N.guard = Math.max(0, N.guard - 0.08);
      this.#loyal(n, N, side);
      this.lofts[N.side]?.asks(n, N);
      if (N.hunger > 0.5 && (!N.asked || this.day - N.asked > 20)) {
        N.asked = this.day;
        // whoever goes for bread, or into the wild, or makes a gang of it, goes because of this (N.hungry), as long as it lasts
        N.hungry = this.note('hungry', n, { by: N.missed?.by, to: n.id, why: because(N.missed?.e), w: 1 })?.id; // prettier-ignore
      } else if (N.hunger < 0.2) delete N.hungry;
      return;
    }
    const S = side;
    if (!S) return;
    const tax = 0.8 + 0.5 * (this.courts[N.side].will('coin')?.greed ?? 0.5);
    // what its brewer, its tavern and its smith were brought is part of what a city uses up, not more on top
    const W = this.works[n.id];
    // and a city that has plenty lives well: more beer, more pigs, more for the rats. So its store is what a winter takes and a little over, never the harvest of ten years
    const plenty = 1 + clamp((K.food - 600) / 300, 0, 3),
      need =
        Math.max(
          0,
          (11 * tax * plenty * (N.folk + N.edge.folk)) / 1000 - (W?.spent('food') ?? 0) - (N.baked ?? 0),
        ) + // the bakers have had theirs (counter.js)
        this.courts[N.side].soft.given;
    this.#warm(n, N, season);
    const local = [5, 7, 9, 3][season] * s.sky * this.#fields(n); // from the fields under the walls
    K.food += local - this.courts[N.side].keeps(local);
    const short = need > 1 ? 1 - K.food / need : 0; // how much of the day's bread was not there
    K.food -= Math.min(K.food, need);
    N.hunger = clamp(N.hunger + (short > 0.12 ? 0.08 * short : -0.1), 0, 1);
    const forged = W ? Math.max(W.spent('iron'), W.spent('wood')) : 0,
      smiths = N.smithed ?? 0, // what its smiths have had of it (counter.js): a part of the same work, and not more on top
      hewn = N.hewn ?? 0, // and its carpenters
      made = Math.min(K.wood, K.iron, Math.max(0.3, 2.4 - forged - Math.max(smiths, hewn)));
    K.wood -= made;
    K.iron -= made;
    S.arms = Math.min(170, S.arms + (made + 0.6 * smiths) * 0.9);
    N.smithed &&= 0;
    N.hewn &&= 0;
    K.wares = Math.min(80, K.wares + made + (N.baked === undefined ? 1 : 0)); // where nobody keeps the books of its weavers they weave all the same
    N.baked &&= 0;
    S.men = clamp(S.men + (N.hunger > 0.4 ? -0.8 : 0.5) * (S.men < 95 || N.hunger > 0.4 ? 1 : 0), 6, 120);
    if (!N.out)
      for (const o of this.sides)
        if (o !== N.side && !this.atWar(o, N.side) && (S.regard[o] ?? 0) > -0.5) {
          const k = K.wood > K.iron ? 'wood' : 'iron',
            seat = this.set.sides[o].seat,
            give =
              Math.min(26, K[k] - 6) -
              (K[k] > 15 ? this.sworn.swaps(n.id, seat, k, Math.min(26, K[k] - 6)) : 0);
          if (give > 9) cart(seat, { [k]: give }, safe + 1);
        }
    this.#outside(n, N, S);
    W?.dawn(season);
  }
  // Gives back where that is, or null where nobody takes them in.
  // Whoever leaves a place goes where there is bread and nobody turns them away: the next town of their own crown that has some, or else the gates of its city.
  seeks(...o) {
    return this.#seek(...o);
  }
  #seek(n, N, k) {
    const { nodes } = this.s,
      to =
        this.nearNode(
          n,
          q =>
            q !== n &&
            q.kind === 'town' &&
            !q.own &&
            !q.lone &&
            nodes[q.id].side === N.side &&
            nodes[q.id].folk > 5 &&
            nodes[q.id].hunger < 0.1 &&
            nodes[q.id].stock.food > 20 &&
            Math.hypot(q.x - n.x, q.z - n.z) < 2500,
        ) ?? this.node[this.set.sides[N.side].seat],
      T = nodes[to.id];
    if (to === n || T.hunger > 0.3) return null;
    if (T.edge) T.edge.folk += k;
    else T.folk += k;
    return to;
  }
  // A town that has no house for everybody has huts at its edge, one for each family that came to stay. A hut that has stood for a year or two, in a place
  // that can feed it, is built anew as a house, and from then on it is part of the town. So a town can become bigger than anybody had meant it to be.
  #huts(n, N) {
    const without = N.folk - N.houses * 5 - N.huts * HUT; // those who lie too close
    if (without > 0 && N.huts < (n.out ?? 0) - N.more && N.hunger < 0.5 && this.r('outside') < 0.12) {
      if (!N.huts++) {
        N.since = this.day;
        this.note('hut built', n, { to: n.id, w: 0 });
      }
    }
    if (!N.huts) return;
    if (without < -HUT - 1 && this.r('outside') < 0.05)
      N.huts--; // nobody needs it any more
    else if (
      this.day - N.since > 96 &&
      N.houses >= (n.plots ?? 9) + N.more &&
      N.hunger < 0.1 &&
      N.folk > N.houses * 5 &&
      this.r('outside') < 0.03
    ) {
      N.huts--;
      N.houses++;
      if (!N.more++) this.note('grew', n, { to: n.id, w: 1 });
    }
  }
  // Who lives outside a place, for whoever draws it or asks: { folk, huts, since: the day it began, or null }.
  outside(id) {
    const N = this.s.nodes[id];
    if (N.edge) return { folk: Math.round(N.edge.folk), huts: Math.round(N.edge.huts), since: N.edge.since };
    return {
      folk: Math.round(Math.min(N.folk, (N.huts ?? 0) * HUT)),
      huts: N.huts ?? 0,
      since: N.huts ? N.since : null,
    };
  }
  // Before the gates of a city: those who have no place in it. They come where there is bread and work, and go when there is none. They cost whoever rules
  // some peace and bring some coin, and what is done about them depends on who that is: driven off, let be, or taken in.
  #outside(n, N, S) {
    const E = N.edge,
      full = clamp((N.stock.food - 250) / 400, 0, 1);
    E.folk += N.hunger < 0.1 ? full * (0.12 + 0.004 * E.folk) : N.hunger > 0.3 ? -0.04 * E.folk : 0;
    E.huts += clamp(E.folk / 4.5 - E.huts, -0.5, 0.6);
    if (E.folk >= 12 && E.since === null) {
      E.since = this.day;
      this.note('gathered outside', n, { to: n.id, n: Math.round(E.folk), w: 1 });
    }
    if (E.folk < 4) E.since = null;
    if (E.since === null || E.folk < 50 || this.r('outside') > 0.02) return;
    const R = this.courts[N.side].will('coin');
    if (!R) return;
    const boss = this.courts[N.side].regent ?? S.ruler;
    const trouble = E.folk / 600 + 0.5 * S.fear + 0.5 * S.uproar + N.hunger,
      hard = 0.75 * (1 - R.just) + 0.35 * R.bold;
    if (trouble * hard > 0.35 + 0.3 * R.greed) {
      const k = E.folk * (0.6 + 0.35 * this.r('outside'));
      const many = E.folk;
      this.gates[n.id]?.torn(k / many);
      E.folk = many - k;
      E.huts *= 0.2;
      E.since = Math.floor(this.day); // whoever still stays begins again
      // half of them take to the wood (who they are is gatefolk.js's), and the others go to the towns
      const near = this.set.nodes.filter(q => q.kind === 'town' && !q.own && !q.lone && this.s.nodes[q.id].side === N.side && this.s.nodes[q.id].folk > 5); // prettier-ignore
      for (const q of near) this.s.nodes[q.id].folk += Math.min(6, k / 2 / near.length);
      S.uproar = Math.min(1, S.uproar + 0.15);
      this.note('torn down', n, { by: N.side, name: boss?.name, to: n.id, n: Math.round(k), w: 3 });
    } else if (
      E.folk > 120 &&
      this.day - E.since > 96 &&
      N.hunger < 0.1 &&
      0.5 * R.just + 0.4 * R.greed > 0.35
    ) {
      const k = E.folk * 0.5;
      E.folk -= k;
      E.huts *= 0.5;
      this.gates[n.id]?.taken(0.5);
      N.folk += k;
      this.note('joined the city', n, { by: N.side, name: boss?.name, to: n.id, n: Math.round(k), w: 2 });
    }
  }
  // Houses go up where people lie too close, on the ashes first. It takes hands, and timber: a town that fells its own is sooner done.
  #roofs(n, N) {
    if (N.again?.fell.length) return; // there are walls that only want mending (again.js)
    if (N.folk < N.houses * (N.burnt ? 4 : 5) || N.houses >= (n.plots ?? 9) + N.more || N.hunger > 0.3)
      return;
    const own = n.craft === 'wood',
      wood = own ? 7 : 0;
    if (N.stock.wood < wood || this.r('roofs') > (own ? 0.08 : 0.04)) return;
    N.stock.wood -= wood;
    N.houses++;
    if (N.burnt) N.burnt--;
    if (N.huts) N.huts--; // whoever had nothing better moves in
    this.note('house built', n, { to: n.id, w: 0 });
  }
  // A town gives its city something and wants something back: roads that can be used, and not to be bled white. One that gets neither looks round for another.
  #loyal(n, N, S) {
    const { s } = this,
      risk = S.fear,
      W = this.courts[N.side].will('coin'), // whoever really collects it
      want =
        0.75 +
        0.2 * (W?.just ?? 0.3) -
        0.5 * (W?.greed ?? 0.5) -
        0.35 * risk -
        0.6 * N.hunger -
        0.3 * S.uproar -
        (n.side !== N.side ? 0.45 : 0);
    /* a town that was another's does not forget it */ N.loyal += (want - N.loyal) * 0.02;
    if (N.loyal > 0.1 || this.r('places') > 0.05) return;
    const o = this.sides.find(
      o => o !== N.side && s.sides[o].fear < 0.6 && (s.sides[o].ruler?.greed ?? 1) < 0.75,
    );
    if (!o) return;
    const was = N.side;
    N.side = o;
    N.loyal = 0.7;
    this.regard(was, o, -0.35);
    this.note('went over', n, { by: n.id, to: o, from: was, name: S.ruler?.name, w: 3 });
    this.onTaken?.(n, o, was);
  }
  // What a city does about its roads, its enemies and itself.
  #govern(id) {
    const { s } = this,
      S = s.sides[id],
      seat = this.set.sides[id].seat,
      W = s.wanted[id],
      d = this.day;
    S.fear *= 0.95;
    S.uproar = Math.max(0, S.uproar - 0.05);
    // nobody gets over a war while it goes on, also on the days when nobody falls
    S.weary = Math.max(0, S.weary - (s.war?.of.includes(id) ? 0 : 0.012));
    const court = this.courts[id],
      p = S.ruler;
    // It brews for some days before anybody gets up: whoever is told of it in time, and does something about it, keeps the seat.
    // under those from the wood it is settled otherwise (conquest.js)
    if (p && !S.yoke && this.restless(id)) S.brews ??= d;
    else delete S.brews;
    if (
      S.brews !== undefined &&
      d - S.brews > (p.you ? 7 : 2) &&
      (!p.you || d - p.since > 10) &&
      this.r('rulers') < (p.you ? 0.08 : 0.02 * (1.2 - court.c.trust))
    )
      court.falls(court.holder('guard'));
    const R0 = court.will(),
      mood = R0 ? 0.12 * R0.just - 0.95 * R0.bold * (0.4 + 0.6 * R0.greed) : -0.1;
    for (const o in S.regard) S.regard[o] += (mood - S.regard[o]) * 0.012; // two rulers who are fair get on; two who are bold and greedy hardly can
    S.arms *= 0.994;
    // Whoever is gone is missed for three days, and by then it has been settled who comes next
    if (!S.ruler && d > (S.empty?.ruler ?? 0) + 3) court.choose();
    court.dawn();
    for (const by in W) {
      const w = W[by];
      w.heat *= w.heat > 6 ? 0.975 : 0.955;
      if (w.heat < 0.25 || (by !== 'you' && !this.gang(by))) {
        delete W[by];
        continue;
      }
      const r = this.rank(w.heat);
      if (r < 0 || s.parties.some(p => p.after === by && p.side === id) || d < (w.next ?? 0)) continue;
      const R = RANKS[r],
        node = R.city
          ? this.node[seat]
          : this.nearNode(
              { x: w.last[0], z: w.last[1] },
              n => s.nodes[n.id].side === id && n.kind !== 'farm',
            );
      const q = this.fitOut(id, R.n, R.tier, 'hunters', node, {
        after: by,
        goal: [...w.last],
        since: d,
        rank: r,
      });
      if (q) {
        w.next = d + 0.8;
        q.why = this.note('sent', node, { by: id, to: by, rank: r, why: because(w.e), w: r > 1 ? 2 : 1 })?.id;
        if (by !== 'you') this.lofts[id]?.post.thieves(this.nearNode({ x: w.last[0], z: w.last[1] }, n => n.kind === 'town' && s.nodes[n.id].side === id), by, q.why); // prettier-ignore
        this.onSent?.(id, by, r, node);
      }
    }
    if (S.uproar < 0.5) {
      const out = s.parties.filter(p => p.side === id && p.kind === 'patrol').length,
        want =
          (court.will('roads')?.just ?? 0.5) > 0.35 ? 1 + Math.round(S.fear * 1.6) : Math.round(S.fear * 1.5),
        c = s.scenes.find(c => c.side === id && !c.sent && d - c.day > 0.4);
      if (c) {
        c.sent = true;
        this.fitOut(id, 4, 3, 'patrol', this.node[seat], {
          goal: [c.x, c.z],
          scene: true,
          to: null,
          why: c.e,
        });
      } else if (out < want && this.r('rulers') < 0.6) {
        const l = this.set.nodes.filter(
            n =>
              n.id !== seat &&
              n.kind !== 'farm' &&
              (s.nodes[n.id].side === id || n.kind === 'city') &&
              !this.atWar(id, s.nodes[n.id].side) &&
              this.route(seat, n.id),
          ),
          to =
            this.r('rulers') < 0.45
              ? (l.find(n => n.kind === 'city') ?? this.one('rulers', l))
              : this.one('rulers', l);
        if (to) this.fitOut(id, 3 + Math.round(3 * S.fear), 3, 'patrol', this.node[seat], { to: to.id });
      }
    }
  }
  // Men and arms come out of what a city really has: with an empty armoury they go as they are, and there are fewer of them.
  fitOut(id, n, tier, kind, node, o) {
    const S = this.s.sides[id];
    n = Math.round(n * (1 - 0.5 * S.uproar));
    n = Math.max(1, Math.min(n, Math.floor(S.men - 5)));
    if (S.men < 8) return null;
    const need = TIERS[tier].arms;
    while (tier > 1 && S.arms < TIERS[tier].arms * n) tier--;
    const men = Array.from({ length: n }, () => this.#man(tier));
    if (n > 5) men[0].boss = true;
    const p = this.#send(kind, id, node, { men, ...o });
    if (!p) return null;
    this.honours.leads(p);
    S.men -= n;
    S.arms -= TIERS[tier].arms * n;
    p.short = TIERS[tier].arms < need;
    if (kind === 'patrol') this.lofts[id]?.rides(p);
    return p;
  }

  // ---------------------------------------------------------------- those who rule, and war
  // The ruler or the commander of a city is dead. Everybody runs in circles for a while, and then there is another, who may be better or worse.
  // Those with another post in the court are missed too, but nobody runs about (what: 'coin', 'grain' ..., court.js).
  fell(id, what, by) {
    const { s } = this,
      S = s.sides[id],
      court = this.courts[id];
    if (what === 'preacher') {
      const { dear } = court;
      return dear.lead && dear.dies(dear.lead, 'slain', by);
    }
    if (what === 'regent' || (what in POSTS && what !== 'guard')) {
      const p = what === 'regent' ? court.regent : court.holder(what);
      if (!p) return;
      court.dies(p, 'slain', by);
      return this.note('slain', this.node[this.set.sides[id].seat], { by, to: id, what: POSTS[what]?.title ?? what, name: p.name, soul: court.soul(p), w: 2 }); // prettier-ignore
    }
    if (what === 'giver' || what === 'mate') {
      // somebody without a post, whom the city knows all the same (softly.js)
      const p = court.soft[what];
      if (!p) return;
      court.dies(p, 'slain', by);
      return this.note('slain', this.node[this.set.sides[id].seat], { by, to: id, what: 'house', of: court.house(p)?.name, name: p.name, soul: court.soul(p), w: 2 }); // prettier-ignore
    }
    const was = S[what];
    if (!was) return;
    if (court.who(was.id)) court.dies(court.who(was.id), 'slain', by);
    S[what] = null;
    S.uproar = Math.min(1, S.uproar + (what === 'ruler' ? 1 : 0.6));
    (S.empty ??= {})[what] = this.day;
    S.fear = Math.min(1, S.fear + 0.3);
    this.note('slain', this.node[this.set.sides[id].seat], {
      by,
      to: id,
      what,
      name: was.name,
      soul: court.soul(was),
      w: 3,
    });
    if (this.sides.includes(by)) this.regard(id, by, -0.6);
    this.onSlain?.(id, what, was, by);
  }
  // A town that has had enough opens its gate to the other side, and nobody has to climb anything.
  open(id, side) {
    const N = this.s.nodes[id],
      was = N.side;
    if (was === side) return;
    N.side = side;
    N.loyal = 0.4;
    N.hunger = Math.max(0, N.hunger - 0.4);
    const S = this.s.nodes[this.set.sides[side].seat].stock,
      n = Math.min(15, S.food);
    S.food -= n;
    N.stock.food += n;
    this.note('opened its gate', this.node[id], { by: id, to: side, from: was, w: 3 });
    this.onTaken?.(this.node[id], side, was);
  }
  // Arms that leave by the back door (set.leaks). Whoever keeps the key has a reason: a town of theirs that no guard ever goes to, robbers who pay, or
  // the other city, which pays better. S.leak = { event, day, n, how: 'town'|'gang'|'foe', to } is where they really are, until somebody finds out;
  // from the third day on whoever has them uses them.
  #leak(id) {
    const { s } = this,
      S = s.sides[id],
      seat = this.node[this.set.sides[id].seat],
      l = S.leak;
    if (l) {
      if (!l.used && this.day - l.day > 3) this.#armed(l, 1);
      if (l.how === 'gang' && !this.gang(l.to)) {
        // whoever cleared that camp found them there
        S.arms = Math.min(170, S.arms + l.n);
        this.note('arms found', seat, { by: id, to: id, n: l.n, why: because(l.event), w: 1 });
        S.leak = null;
      } else if (this.day - l.day > 30) S.leak = null;
      return;
    }
    if (S.arms < 50 || this.day - (S.leaked ?? -40) < 45) return;
    if (this.r('armoury') > 0.012 + 0.03 * (this.courts[id].will('guard')?.greed ?? 0.5) + 0.03 * S.uproar)
      return;
    const towns = this.set.nodes.filter(n => {
        const N = s.nodes[n.id];
        return (
          n.kind === 'town' &&
          N.side === id &&
          N.folk > 7 &&
          !(N.guard > 3) &&
          N.lost &&
          this.day - N.lost.day < 25
        ); // robbed, and nobody came
      }),
      gangs = s.gangs.filter(g => g.men.length > 2 && D(g, seat) < 4200),
      foe = this.sides.find(o => o !== id),
      ways = [...(towns.length ? ['town'] : []), ...(gangs.length ? ['gang'] : []), ...(foe ? ['foe'] : [])],
      how = this.one('armoury', ways);
    if (!how) return;
    const to = { town: () => this.one('armoury', towns).id, gang: () => gangs.sort((a, b) => D(a, seat) - D(b, seat))[0].id, foe: () => foe }[how](), // prettier-ignore
      n = 22 + Math.floor(9 * this.r('armoury'));
    S.arms -= n;
    S.leaked = Math.floor(this.day);
    const e = this.note('arms missing', seat, { by: how, to: id, at: to, n, why: because(how === 'town' ? s.nodes[to].lost?.e : null), w: 1 }); // prettier-ignore
    S.leak = { event: e?.id, day: this.day, n, how, to };
  }
  // The arms of a leak are put to use, or (v = -1) taken away from whoever had them.
  #armed(l, v) {
    const { s } = this,
      g = l.how === 'gang' && this.gang(l.to),
      N = l.how === 'town' && s.nodes[l.to];
    l.used = v > 0;
    if (g)
      for (const m of g.men) {
        if (v > 0 && m.tier < 2) [m.was, m.tier] = [m.tier, 2];
        else if (v < 0 && m.was !== undefined) [m.tier, m.was] = [m.was, undefined];
        m.hp = Math.min(m.hp, TIERS[m.tier].hp);
      }
    if (N) N.guard = v > 0 ? Math.max(N.guard ?? 0, 6) : 0;
    if (l.how === 'foe') s.sides[l.to].arms = Math.max(0, Math.min(170, s.sides[l.to].arms + v * l.n));
  }
  // Somebody has them, and it is not whoever they were meant for. Gives back how many. home: they go straight back to where they belong.
  unleak(id, home, by) {
    const S = this.s.sides[id],
      l = S.leak;
    if (!l) return 0;
    if (l.used) this.#armed(l, -1);
    S.leak = null;
    if (home) this.rearm(id, l.n, by, l.event);
    return l.n;
  }
  rearm(id, n, by, why) {
    const S = this.s.sides[id];
    S.arms = Math.min(170, S.arms + n);
    this.note('arms back', this.node[this.set.sides[id].seat], { by, to: id, n, why: because(why), w: 2 });
  }
  // Arms are gone from an armoury, stolen or burnt.
  plunder(id, n, by, burnt) {
    const S = this.s.sides[id],
      k = Math.min(S.arms, n);
    S.arms -= k;
    if (k > 4)
      this.note(burnt ? 'armoury burnt' : 'arms stolen', this.node[this.set.sides[id].seat], {
        by,
        to: id,
        n: Math.round(k),
        w: burnt ? 3 : 2,
      });
    return k;
  }
  // What tempts one side to go for the other besides disliking it: a bold ruler, towns that go hungry, land that was once theirs, and being the stronger.
  #greed(a, b) {
    const { s } = this,
      A = s.sides[a],
      B = s.sides[b],
      own = this.set.nodes.filter(n => n.kind !== 'farm' && s.nodes[n.id].side === a),
      need = own.reduce((t, n) => t + s.nodes[n.id].hunger, 0) / (own.length || 1),
      lost = this.set.nodes.filter(n => n.kind === 'town' && n.side === a && s.nodes[n.id].side === b).length;
    return (
      0.25 * (this.courts[a].will()?.bold ?? 0.3) +
      0.4 * need +
      Math.min(0.2, 0.07 * lost) +
      0.3 *
        clamp((A.men * Math.min(1, A.arms / 60) - B.men * Math.min(1, B.arms / 60)) / 80, 0, 0.6) *
        (1 - 0.6 * (this.courts[a].will()?.just ?? 0.5))
    );
  }
  #war() {
    const { s } = this,
      w = s.war;
    if (!w) {
      for (const a of this.sides)
        for (const b of this.sides)
          if (a < b) {
            const A = s.sides[a],
              B = s.sides[b],
              v = Math.min(A.regard[b] - this.#greed(a, b), B.regard[a] - this.#greed(b, a));
            if (v < -0.56 && A.weary < 0.5 && B.weary < 0.5) {
              // whoever is played is not the one who begins it, unless they say so
              const [x, y] = (A.ruler?.you ? false : B.ruler?.you || A.regard[b] < B.regard[a])
                ? [a, b]
                : [b, a];
              return this.declare(x, y);
            }
          }
      return;
    }
    const [a, b] = w.of;
    if (
      (s.sides[a].weary > 0.8 && s.sides[b].weary > 0.8) ||
      s.sides[a].weary > 1.3 ||
      s.sides[b].weary > 1.3 ||
      this.day - w.since > YEAR * 1.5
    )
      return this.#peace();
    this.musters.dawn(a, b);
    this.musters.dawn(b, a);
  }
  // So many of a city's soldiers, where somebody comes for it.
  garrison(id, n, k) {
    const S = this.s.sides[id],
      tier = S.arms > k ? 3 : 1;
    k = Math.max(1, k);
    S.men = Math.max(0, S.men - k);
    S.arms = Math.max(0, S.arms - TIERS[tier].arms * k);
    return this.#send('patrol', id, n, { men: Array.from({ length: k }, () => this.#man(tier)), to: n.id, goal: [n.x, n.z] }); // prettier-ignore
  }
  #assault(p) {
    const { s } = this,
      N = s.nodes[p.to],
      n = this.node[p.to],
      foe = N.side;
    if (foe === p.side && this.s.war) return this.musters.holds(p, 'ours', p.why); // it is theirs already
    if (foe === p.side || !this.musters.believes(p, foe) || N.sat > this.day) return this.back(p);
    if (this.again.bare(N)) {
      // there is nobody to take it from, and nothing that burns
      N.side = p.side;
      return this.back(p);
    }
    const S = s.sides[foe],
      city = n.kind === 'city',
      ready = this.day - (N.warned ?? -9) < 3, // somebody has let a bird go (pigeons.js), and they stand there with what they have
      k = city
        ? Math.min(ready ? 28 : 24, Math.floor(S.men * (ready ? 0.75 : 0.6)))
        : (ready ? 8 : 5) + Math.floor(3 * this.r('fights')) + Math.round(N.guard ?? 0),
      d = city ? this.garrison(foe, n, k) : this.#send('patrol', foe, n, { men: Array.from({ length: Math.max(1, k) }, () => this.#man(N.guard > 3 ? 3 : 1)), to: n.id, goal: [n.x, n.z] }); // prettier-ignore
    d.homeward = true;
    d.militia = !city; // people of the town, who go back to their houses; a city's men come out of its garrison and return to it
    p.siege = p.to;
    p.px = p.x;
    p.pz = p.z;
    this.fight(p, d);
  }
  // given: the deed by which it was given up, if nobody had to storm it (champions.js): then nothing burns and nobody is robbed.
  taken(p, given) {
    this.#taken(p, given);
  }
  #taken(p, given) {
    if (p.works) this.sieges.lifts(p);
    const { s } = this,
      N = s.nodes[p.siege],
      n = this.node[p.siege],
      was = N.side;
    p.siege = null;
    if (was === p.side) return this.back(p);
    if (!this.atWar(was, p.side)) return this.#toolate(p, n, was); // there has been peace since, or before they came
    if (n.kind === 'city') {
      const L = s.sides[was],
        S = s.sides[p.side],
        arms = L.arms * 0.6;
      this.purses.pay(n.id, this.set.sides[p.side].seat, this.purses.of(n.id) * (given ? 0.2 : 0.4));
      if (given) {
        L.weary = Math.max(0.9, L.weary);
        this.back(p);
        return this.#peace(p.side, given, p);
      }
      L.arms -= arms;
      S.arms = Math.min(170, S.arms + arms);
      L.men *= 0.6;
      L.weary = 2;
      L.uproar = 1;
      const e = this.note('sacked', n, { by: p.side, to: was, why: because(p.why), w: 3 });
      if (L.yoke) this.conquest.sacked(was, p.side, e);
      else if (this.r('fights') < 0.25) this.fell(was, 'ruler', p.side);
      this.back(p);
      return this.#peace(p.side, e, p);
    }
    N.side = p.side;
    N.loyal = given ? 0.5 : 0.35;
    N.guard = 8 + Math.floor(4 * this.r('fights'));
    if (!given) N.hunger = Math.min(1, N.hunger + 0.2);
    // Whoever takes a town takes what is in its store; and a hard commander lets it burn.
    const hard = s.sides[p.side].commander?.bold ?? 0.5,
      fire = given ? 0 : Math.min(N.houses - 1, Math.floor(this.r('roofs') * (1 + 3 * hard)));
    N.houses -= fire;
    N.burnt += fire;
    N.stock.food *= given ? 0.85 : 0.6;
    if (!n.own && !given) N.folk = Math.max(6, N.folk - (1 + fire) * this.r('roofs') * 2);
    s.sides[was].fear = Math.min(1, s.sides[was].fear + (given ? 0.1 : 0.3));
    const e = this.note('taken', n, { by: p.side, to: was, node: n.id, why: because(given?.id, p.why), w: 3, ...(fire && { burnt: fire }), ...(given && { given: true }) }); // prettier-ignore
    this.onTaken?.(n, p.side, was);
    this.musters.holds(p, 'taken', e?.id);
  }
  // They have taken a place in a war that was over. They are shown the letter, and go; whoever is dead is dead.
  #toolate(p, n, was) {
    const { s } = this,
      N = s.nodes[n.id];
    if (p.stale) {
      N.hunger = Math.min(1, N.hunger + 0.15);
      this.note('fought after the peace', n, { by: p.side, to: was, node: n.id, days: Math.round(this.day - p.stale.day), why: because(p.why, p.stale.e), w: 3 }); // prettier-ignore
      delete p.stale;
    }
    this.back(p);
  }
  // e: the deed that ended it, if one did; else it ends the war, and names that
  #peace(won, e, by) {
    const { s } = this,
      [a, b] = s.war.of,
      why = because(e?.id ?? s.war.e);
    s.war = null;
    for (const [x, y] of [
      [a, b],
      [b, a],
    ]) {
      s.sides[x].regard[y] = -0.22;
      s.sides[x].weary = Math.max(0.85, Math.min(1.05, s.sides[x].weary));
    }
    const o = this.note('peace', this.node[this.set.sides[a].seat], { by: a, to: b, won, why, w: 3 });
    this.musters.peace(a, b, o?.id, by); // an army that is out there does not know it yet
    this.onPeace?.(a, b, won);
  }

  // Whether the commander of a city has begun to look at the seat: bold enough, and with something to point at.
  restless(id) {
    const S = this.s.sides[id],
      { hunger } = this.s.nodes[this.set.sides[id].seat];
    return (
      !!S.commander &&
      S.uproar < 0.2 &&
      hunger + S.weary * 0.4 + (this.courts[id].will('coin')?.greed ?? 0) * 0.3 + (S.sour ?? 0) > 0.42 &&
      S.commander.bold > 0.45
    );
  }
  declare(x, y) {
    if (this.s.war || x === y) return false;
    this.s.war = { of: [x, y].sort(), since: this.day };
    // what lately passed between these two, and nobody else: a town gone over or taken, somebody accused or slain, a fight
    const two = e =>
        (e.kind === 'went over' ? [e.from, e.to] : [e.by, e.to]).sort().join() === this.s.war.of.join(),
      why = this.ledger?.deeds({ kind: ['accused', 'slain', 'fight', 'went over', 'taken'], since: this.day - 40 }, 200).find(two); // prettier-ignore
    const e = this.note('war', this.node[this.set.sides[y].seat], {
      by: x,
      to: y,
      why: because(why?.id),
      w: 3,
    });
    if (e) this.s.war.e = e.id; // what is done in it names it
    this.onWar?.(x, y);
    return true;
  }
  // One side asks the other to stop. They do, if they have had enough of it themselves or are losing. e: the deed of the asking (a letter), which
  // the peace then names.
  sue(id, e) {
    const { war, sides } = this.s;
    if (!war?.of.includes(id)) return false;
    const foe = sides[war.of.find(o => o !== id)];
    if (foe.weary < 0.35 && foe.men > sides[id].men * 0.6 && (foe.ruler?.bold ?? 0) > 0.3) return false;
    this.#peace(undefined, e);
    return true;
  }

  // ---------------------------------------------------------------- whoever is playing rules
  // who: { name, bold, just, greed }, as any ruler, but they do not die in their sleep, and their commander loses patience sooner
  // (S.sour, 0..1, is how much of it has gone already). onFallen(id, by) when they are put out.
  enthrone(id, who) {
    const S = this.s.sides[id];
    S.sour = 0;
    delete this.s.wanted[id].you;
    const pid = this.courts[id].enthrone(who);
    return (S.ruler = { age: 34, skill: 0.5, ...who, id: pid, since: this.day, you: true });
  }
  // A cart of food out of the city's own store, by the road like any other. Gives back how much was on it, or 0. e: the id of the deed it goes
  // for, which the letter that says so names.
  relief(id, to, n, guards = 3, e) {
    const { seat } = this.set.sides[id],
      K = this.s.nodes[seat].stock;
    n = Math.floor(Math.min(n, K.food - 6));
    if (n < 4) return 0;
    const p = this.#send('cart', id, seat, {
      to,
      relief: true,
      men: [this.#man(0), ...Array.from({ length: guards }, () => this.#man(1))],
      load: { food: n },
    });
    if (!p) return 0;
    K.food -= n;
    this.lofts[id]?.post.write('answer', to, { n }, e);
    return n;
  }

  // ---------------------------------------------------------------- whoever is playing
  // A blow of theirs. Returns true if it killed. The rest of the company knows who did it, if any of them get away.
  hit(p, m, n) {
    p.foe = 'you';
    p.hurt = (p.hurt ?? 0) + 1;
    const dead = this.wound(p, m, n);
    if (dead) p.slain = (p.slain ?? 0) + 1;
    return dead;
  }
  // They are done with a company, or it with them: told by whoever got away, or by anyone else who saw it.
  settle(p, seen) {
    const left = this.alive(p),
      w = (p.kind === 'cart' ? 0.7 : 0.25) + 0.3 * (p.slain ?? 0) + (p.robbed ? 0.3 : 0);
    p.foe = null;
    p.held = false;
    const at = { x: p.x, z: p.z };
    if (p.gang) {
      const g = this.gang(p.gang),
        n = p.slain ?? 0;
      p.men = left;
      if (g) g.men = left;
      if (n) for (const id of this.sides) if (this.s.wanted[id][p.gang]) this.onGood?.(id, 0.04 * n);
      if (g && !left.length) {
        this.#broken(g, 'you');
        this.#end(p);
      } else this.back(p);
      p.slain = p.hurt = 0;
      return;
    }
    if (!p.hurt && !p.robbed) return;
    if (p.sworn || p.with) this.sworn.wronged(p, p.slain ?? 0);
    if (p.robbed && this.mail) this.onMailbag?.(this.mail.lost(p.id, 'you'));
    const e = this.note(p.kind === 'cart' ? 'robbed' : 'fight', at, {
      by: 'you',
      to: p.side,
      dead: p.slain ?? 0,
      w: 1,
    });
    p.men = left;
    const job = p.job && this.jobs?.of(p.id);
    if (job && !left.length) this.jobs.dead(job, 'you');
    if (left.length) {
      const h = this.nearNode(p, q => this.s.nodes[q.id].side === p.side);
      this.crime(p.side, 'you', p.x, p.z, w, p, e);
      if (p.kind !== 'cart' || p.robbed) {
        if (p.kind !== 'hunters') this.#run(p);
        p.after = null;
        p.legs = null;
        p.goal = [h.x, h.z];
        p.to = h.id;
        p.homeward = true;
      }
    } else {
      if (seen) this.#told({ side: p.side, by: 'you', x: p.x, z: p.z, w });
      else this.crime(p.side, 'you', p.x, p.z, w, null, e);
      if (p.from && this.s.nodes[p.from]) {
        this.s.nodes[p.from].out = 0;
        this.s.nodes[p.from].missed = { day: this.day, x: p.x, z: p.z, by: seen ? 'you' : null, e: e?.id };
      }
      this.#end(p);
    }
    // Only a cart has a driver to mourn, whether or not it has just run for it.
    if (p.kind === 'cart' || (p.ran === 'cart' && p.slain && p.news))
      this.#mourn({ ...p, men: p.men }, 'you', at, left.length > 0 || seen, e);
    if (p.robbed || p.slain) {
      const q = this.nearest(at.x, at.z);
      if (q.d < 80) this.#risky(q.i, at, e, left.length ? p : null);
    }
    p.slain = p.hurt = 0;
  }
  // A cart of the traveller's own, with somebody to lead it. It stands where it is put (x, z): whoever plays moves it. What is on it is its load, and
  // gangs, hunters and armies make of it what they make of any cart.
  cart(side, x, z, guards = 0) {
    return this.#send(
      'cart',
      side,
      { id: null, x, z },
      {
        own: true,
        goal: [x, z],
        wait: 1e9,
        men: [this.#man(0), ...Array.from({ length: guards }, () => this.#man(1))],
      },
    );
  }
  // One more to walk beside it.
  join(p) {
    p.men.push(this.#man(1));
    p.count = p.men.length;
    return p.men.at(-1);
  }
  heat(side, who = 'you') {
    return this.s.wanted[side]?.[who]?.heat ?? 0;
  }
  // They were caught: it counts as paid, mostly.
  caught(side) {
    const W = this.s.wanted[side]?.you;
    if (W) {
      W.heat *= 0.35;
      W.next = this.day + 3;
    }
    for (const p of this.s.parties) if (p.after === 'you' && p.side === side) this.back(p);
  }
  save() {
    return this.s;
  }
}
// Somebody's own way across the country (p.way): the place m metres along it, and how far they have been put off it, by a fight.
const D2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]),
  dm = v => Math.round(v * 10) / 10,
  along = (w, m) => {
    let i = 1,
      l = 0;
    for (; i < w.length; i++) {
      l = D2(w[i - 1], w[i]);
      if (m <= l || i === w.length - 1) break;
      m -= l;
    }
    const u = l ? clamp(m / l, 0, 1) : 1;
    return { x: w[i - 1][0] + (w[i][0] - w[i - 1][0]) * u, z: w[i - 1][1] + (w[i][1] - w[i - 1][1]) * u };
  },
  off = p => D(along(p.way, p.far), p);
const s_party = (s, g) => s.parties.find(p => p.gang === g.id);
