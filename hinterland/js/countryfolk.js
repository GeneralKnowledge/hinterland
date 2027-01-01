// The people of the towns in the valley, the desert and the forest (base/world.js), as the rest of Hinterland knows them: the same somebodies as in the two villages, on the
// farms and in the cities. Each has a name in the one book of what happened to whom (base/memory.js), can be asked for something or go missing (base/residents.js), is
// remembered by their own when they die, and is the same person when they come to live somewhere else. Nothing is kept here.
//   g.countryfolk.joins(world, land)   a world has been made or read back: 'vale', or 'sand:0,1' as the roads call that square
//   mind(world, p)                     under which name somebody is in the book
import { hash } from 'base/random.js';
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
      called: id => this.trade?.node[id]?.name ?? null,
      // for good, and by the road
      leaves: (p, place, why) => {
        const id = mind(p);
        if (!id || !this.trade || !this.told(world)) return;
        this.trade.residents.leaves({ from: this.node(world, place), why, coin: this.trade.purses.take(this.node(world, place), 1 + 4 * hash(p.id, 3, 2401)), folk: [{ name: p.name, sex: +(hash(p.id, 1, 2401) < 0.5), age: world.age(p), kind: p.kind, bold: p.bold, hues: p.hues, mind: id }] }); // prettier-ignore
      },
      // bound: of those who have set out for this very place, as many as that at most
      comes: (place, bound) => {
        const m = this.told(world) && this.trade?.residents.comes(this.node(world, place), { most: bound ?? 1, bound, fits: m => m.why !== 'to learn' && (this.trade.day - m.folk[0].born) / 96 > 15 }); // prettier-ignore
        if (!m) return null;
        const said = q => ({ name: q.name, age: q.age, kind: q.kind, bold: q.bold, hues: q.hues, settles: p => this.trade.residents.settles(q, `${land}#${p.id}`) }); // prettier-ignore
        this.trade.purses.put(this.node(world, place), m.coin);
        return { ...said(m.folk[0]), from: m.from, with: m.folk.slice(1).map(said) };
      },
    };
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
          !world.at(p.home).some(c => c.parents.includes(p.id) && world.age(c) < 12)
        );
      },
      goes: (id, why, how) => {
        const { world, p } = this.#find(id) ?? {};
        if (p) world.parts(p, why, how);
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
