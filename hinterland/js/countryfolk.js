// The people of the towns in the valley, the desert and the forest (base/world.js), as the rest of Hinterland knows them: the same somebodies as in the two villages, on the
// farms and in the cities. Each has a name in the one book of what happened to whom (base/memory.js), can be asked for something or go missing (base/residents.js), is
// remembered by their own when they die, and is the same person when they come to live somewhere else. Nothing is kept here.
//   g.countryfolk.joins(world, land)   a world has been made or read back: 'vale', or 'sand:0,1' as the roads call that square
//   mind(world, p)                     under which name somebody is in the book
import { hash } from 'base/random.js';
import { land as far } from 'base/faraway.js';
import { Minds } from './minds.js';

const { max, min } = Math,
  GROWN = 15;
export class Countryfolk {
  constructor(g) {
    this.g = g;
    this.lands = new Map(); // land: World
    this.minds = new Map(); // World: Minds
  }
  get trade() {
    return this.g.roads?.trade;
  }
  mind(world, p) {
    return world.kept[p.home] || !world.land ? null : `${world.land}#${p.id}`;
  }
  // people: the People who draw them
  // The worlds that have towns on the map of the roads.
  get towns() {
    return [...this.lands.values()].filter(w => Object.keys(w.books).length);
  }
  joins(world, land, people) {
    const { lives } = { lives: () => this.trade?.lives },
      mind = p => this.mind(world, p),
      kin = p => Object.values(world.s.people).filter(o => !o.dead && o !== p && (o.id === p.partner || o.parents?.includes(p.id) || p.parents?.includes(o.id))); // prettier-ignore
    this.lands.set((world.land = land), world);
    const m = new Minds(people, world, mind, lives);
    this.minds.set(world, m);
    for (const w of this.minds.keys()) if (this.lands.get(w.land) !== w) this.minds.delete(w);
    world.talk = ({ p }, n) =>
      this.says?.(mind(p), n, p.home && this.node(world, p.home)) ?? m.talk(p, n, null, () => null);
    world.tells = {
      hurt: (p, hurt, dead) => mind(p) && m.struck(p, hurt, dead, world.set.places[p.home]?.name),
      dies: (p, of, by) => {
        const id = mind(p),
          L = lives();
        if (!id || !L || !this.told(world)) return;
        const l = kin(p).map(mind).filter(Boolean);
        if (l.length) L.happened({ who: l, thing: p.name, did: 'buried', loss: of === 'age' ? 0.45 : 0.8, wrong: of === 'violence' ? 0.5 : 0, facts: { how: of, by }, place: world.set.places[p.home]?.name }); // prettier-ignore
        L.forget(id);
      },
      // what people call the place somebody came from, or null for one nobody has heard of
      called: id => this.trade?.node[id]?.name ?? (/^far /.test(id) ? far(id).said : null),
      // for good, and by the road
      // all: everybody who goes, p among them
      leaves: (p, place, why, all = [p]) => {
        const l = all.filter(mind);
        if (!mind(p) || !this.trade || !this.told(world)) return;
        this.trade.residents.leaves({ from: this.node(world, place), why, flock: p.flock, coin: this.trade.purses.take(this.node(world, place), l.reduce((n, q) => n + (q === p || world.age(q) > GROWN ? 1 + 4 * hash(q.id, 3, 2401) : 0), 0)), folk: l.map(q => ({ name: q.name, sex: this.sex(q), age: world.age(q), kind: q.kind, bold: q.bold, hues: q.hues, mind: mind(q) })) }); // prettier-ignore
      },
      // [whoever comes], one or a family, no more than `most`, or `whole` of those who keep together; bound: of those who have set out for this very place
      comes: (place, most, bound, whole) => {
        const node = this.node(world, place),
          m = this.told(world) && this.trade?.residents.comes(node, { most, whole, bound, fits: m => m.why !== 'to learn' && m.folk.some(p => (this.trade.day - p.born) / 96 > 15) }); // prettier-ignore
        if (!m) return null;
        this.trade.purses.put(node, m.coin);
        return m.folk.map(q => ({
          ...q,
          from: m.from,
          flock: m.flock,
          settles: p => this.trade.residents.settles(q, mind(p)),
          kin: p => this.ties(world, this.trade.lives.past(mind(p))?.kin),
        }));
      },
    };
  }
  // What the book says somebody's people are to them, as their world has it: { partner, parents }, of those who live there.
  ties(world, kin = {}) {
    const of = is => Object.keys(kin).filter(k => kin[k][0] === is && k.startsWith(world.land + '#')).map(k => +k.slice(world.land.length + 1)), // prettier-ignore
      [w] = of('wed').filter(i => world.s.people[i] && !world.s.people[i].dead);
    return { ...(w !== undefined && { partner: w }), parents: of('parent') };
  }
  // Nobody there says it of themselves, so it follows from their number, unless they were somebody elsewhere.
  sex(p) {
    return p.sex ?? +(hash(p.id, 1, 2401) < 0.5);
  }
  // Whether it has caught up with the rest of the world. What happened in the years before is nobody else's business.
  told(world) {
    return Object.keys(world.books).length > 0;
  }
  node(world, place) {
    return world.land === 'vale' ? `vale:${place}` : `${world.land.split(':')[0]}:${place}`;
  }
  // The world a place on the roads belongs to, and what it is called there, or null.
  land(node) {
    const [k, place] = [node.slice(0, node.indexOf(':')), node.slice(node.indexOf(':') + 1)],
      world = this.lands.get(k === 'vale' ? 'vale' : `${k}:${place.split(':')[0]}`);
    return world?.s.places[place] ? { world, place } : null;
  }
  // Not for the villages, whose people have a book of their own (village.js).
  #where(node) {
    const w = this.land(node);
    return w && !w.world.kept[w.place] ? w : null;
  }
  #find(id) {
    const [land, n] = String(id).split('#'),
      world = n && this.lands.get(land),
      p = world && world.s.people[n];
    return p && !p.dead && this.mind(world, p) ? { world, p, node: this.node(world, p.home) } : null;
  }
  // For base/residents.js.
  get residents() {
    return {
      at: node => {
        const w = this.#where(node);
        return w ? w.world.at(w.place).filter(p => w.world.age(p) > GROWN).map(p => this.mind(w.world, p)) : null; // prettier-ignore
      },
      young: node => {
        const w = this.#where(node);
        return w ? w.world.at(w.place).filter(p => w.world.age(p) > 5 && w.world.age(p) <= GROWN).map(p => this.mind(w.world, p)) : null; // prettier-ignore
      },
      of: id => {
        const o = this.#find(id);
        if (!o) return null;
        const { world, p, node } = o,
          N = this.trade.s.nodes[node];
        if (!N) return null;
        return {
          name: p.name,
          hues: p.hues,
          node,
          house: `${world.land}/${min(p.id, p.partner ?? p.id, ...(world.age(p) < GROWN ? p.parents : []))}`,
          // what the town has, some have more of
          coin: ((N.coin ?? 0) / max(1, N.folk)) * (0.4 + 1.2 * hash(p.id, 2, 2401)),
          bread: min(9, N.stock.food / max(1, N.folk * 0.12)) * (0.6 + 0.8 * hash(p.id, 4, 2401)) * (1 - (N.hunger ?? 0)),
          care: p.kind,
          post: ['leader', 'guard'].includes(p.job) ? p.job : null,
        }; // prettier-ignore
      },
      pay: (id, n) => {
        const { node } = this.#find(id) ?? {};
        if (node) n > 0 ? this.trade.purses.put(node, n) : this.trade.purses.take(node, -n);
      },
      feed: (id, n) => {
        const { node } = this.#find(id) ?? {},
          N = this.trade.s.nodes[node];
        if (N) N.stock.food = max(0, N.stock.food + 0.12 * n);
      },
      age: id => {
        const { world, p } = this.#find(id) ?? {};
        return p && world.age(p);
      },
      free: id => {
        const { world, p } = this.#find(id) ?? {};
        return (
          !!p &&
          p.job !== 'leader' &&
          !world.minded(p) &&
          !world.at(p.home).some(c => c.parents.includes(p.id) && world.age(c) < 12)
        );
      },
      tied: id => {
        const { world, p } = this.#find(id) ?? {},
          q = p && world.s.people[p.partner];
        return !!q && !q.dead && q.home === p.home;
      },
      goes: (id, why, how) => {
        const { world, p } = this.#find(id) ?? {};
        if (p) world.parts(p, why, how);
      },
      // who they are, for wherever they go, and whoever comes here (base/residents.js). The town counts them itself (base/world.js #match).
      self: id => {
        const { world, p } = this.#find(id) ?? {};
        if (!p) return null;
        const kin = {},
          put = (o, is) => o && !o.dead && this.mind(world, o) && (kin[this.mind(world, o)] ??= is);
        put(world.s.people[p.partner], 'wed');
        for (const o of Object.values(world.s.people)) {
          if (o === p) continue;
          if (p.parents?.includes(o.id)) put(o, 'parent');
          else if (o.parents?.includes(p.id)) put(o, 'child');
          else if (o.parents?.length && o.parents.some(i => p.parents?.includes(i))) put(o, 'sibling');
        }
        return {
          age: world.age(p),
          sex: this.sex(p),
          kind: p.kind,
          bold: p.bold,
          hues: p.hues,
          kin,
          own: { ...world.self(p), job: p.job },
        };
      },
      // what they did there before: the head of a place is the head no longer, and a guard is wanted back
      work: (id, { own }, again) => {
        const { world, p } = this.#find(id) ?? {};
        if (!p || !['leader', 'guard', 'merchant'].includes(own?.job) || p.job === own.job) return null;
        const q = world.at(p.home).find(o => o !== p && o.job === own.job);
        if (q && own.job !== 'guard') return again ? null : { how: 'taken', what: own.job, of: q.name, by: this.mind(world, q) }; // prettier-ignore
        if (own.job === 'leader') return null; // somebody will be chosen, and it may be them
        p.job = own.job;
        return { how: 'again', what: own.job };
      },
      parted: (a, b) => {
        const p = this.#find(a)?.p,
          q = this.#find(b)?.p;
        if (p && q && p.partner === q.id) p.partner = q.partner = null;
      },
      takes: (node, q) => {
        const w = this.#where(node);
        if (!w || !this.told(w.world)) return null;
        const { world, place } = w,
          own = q.was !== undefined && String(q.was).startsWith(world.land + '#'),
          { job, ...rest } = q.own ?? {},
          p = world.takes(place, { ...q, own: rest, ...this.ties(world, q.kin), id: own ? +q.was.slice(world.land.length + 1) : undefined }); // prettier-ignore
        if (!p) return null;
        p.came = q.home && q.home !== node ? q.home : null;
        if (q.flock) p.flock = q.flock;
        if (q.sex !== undefined && this.sex(p) !== q.sex) p.sex = q.sex;
        if (q.coin) this.trade.purses.put(node, q.coin);
        return this.mind(world, p);
      },
      // their world keeps a book of who is ill (base/world.js)
      ails: node => {
        const w = this.#where(node);
        return w ? w.world.ails(w.place) : null;
      },
      catches: (node, n, from) => {
        const w = this.#where(node);
        return !!w && w.world.catches(w.place, this.trade.node[from]?.name);
      },
      hurt: (id, k) => this.trade.lives.happened({ who: ['you'], to: id, thing: 'the accusation', did: 'accused', living: 1, wrong: min(1, 2 * k) }), // prettier-ignore
    };
  }
  // Whoever is afraid of the traveller keeps out of the way.
  shy(dt, people) {
    for (const m of this.minds.values()) if (m.people === people) m.shy(dt);
  }
}
