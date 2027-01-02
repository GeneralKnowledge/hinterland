// The animals people keep, in every village that is awake (g.yard): whose each one is, what the traveller can do with it, those that have got out,
// and those that go along with somebody. How they look and move is in base/farmyard.js. Which there are is known to Birchholt and Ashcote themselves
// (village/stock.js), and to base/herds.js for everybody else. Kept here, in the ledger, is only what is away from home: st.book.yard.
//   away  [{ id, kind, as: a mule or a camel, which the books have as a donkey, what, young, coat, mark, name, genes, she, x, z, yours, led: 'you' or null, since, from: { key, owner, person, folk, stolen } }]
//         An animal that has only got out is still in the books of its place; one that was sold or taken is not (yours).
//   gone  { id: { day, how: 'sold', 'killed', 'died' or 'lost', by } }   those that will not come back
import { Farmyard } from 'base/farmyard.js';
import { houseOf } from 'base/people.js';
import { herding, herd, lose, gain, keeper, own } from 'base/herds.js';
import { cry } from 'base/calls.js';
import { hash, smooth } from 'base/random.js';
import { TOUCH } from 'base/stage.js';
import { YEAR } from 'base/world.js';
import { Leaf } from 'base/leaf.js';
import { bred, found, merit, sheIs, traits } from 'base/strain.js';
import { pulls } from './wayfarers.js';
import { Pens } from './pens.js';
import { PRICE } from 'lives/animals.js';
import { setting as valley } from 'valley/js/folk.js';
import { sample, water } from './map.js';
import { shares, ERG } from './lands.js';

const LANDS = [['sand', 'sands'], ['vale', 'vale'], ['wood', 'woods']], // prettier-ignore
  // Where little grows there is nothing for cows and sheep.
  GREEN = ['hen', 'cock', 'chick', 'cow', 'goat', 'sheep', 'donkey', 'ox', 'pig', 'goose', 'dog', 'cat'],
  DRY = ['hen', 'cock', 'chick', 'goat', 'donkey', 'dog', 'cat'],
  STRAYS = ['cow', 'donkey', 'ox', 'pig', 'goat', 'sheep', 'dog', 'cat'],
  MOST = 16, // that the traveller can look after
  HEARD = 45,
  up = s => s[0].toUpperCase() + s.slice(1);
herding.of = ({ set }, id) => (set === valley || set.places[id]?.woods >= 0.9 ? GREEN : DRY);

const HOOFED = ['cow', 'goat', 'sheep', 'donkey', 'ox', 'pig'],
  FINE = 2; // coins to have one let out of the pound
// Whose it is. A family is called 'the Thatches'.
const whose = who => `${who.name}${who.many ? '’' : '’s'}`;
export class Keeping {
  constructor(g) {
    this.g = g;
    this.pens = new Pens(g);
    this.lists = new Map();
    this.wait = 0;
    this.last = null; // the dog that was stroked last
    this.farm = new Farmyard(
      g.stage,
      g.woods.homes.U,
      {
        h: sample,
        trunks: (x, z, r) => g.grove.around(x, z, r).map(e => e.d),
        dark: () => smooth(0.02, -0.12, g.sky.sun.y),
        part: () => g.date() % 1,
        rain: () => g.air?.rain ?? 0,
        wet: (x, z) => water(x, z) > sample(x, z) - 0.1,
        // in the sands most of what carries is a camel; elsewhere one donkey in four is a mule
        // and here and there one of the cats is a ferret, kept against the rats
        breed: (o, x, z) =>
          (o.kind === 'cat'
            ? own(o.id, 28) < 0.07 && 'ferret'
            : o.kind !== 'donkey'
              ? null
              : shares(x, z)[ERG] > 0.5
                ? own(o.id, 27) < 0.7 && 'camel'
                : own(o.id, 27) < 0.25 && 'mule') || null,
      },
      { share: TOUCH ? 0.6 : 1, say: (what, b) => this.#say(what, b) },
    );
    g.hearBeast = (what, b) => this.#say(what, b); // whoever hears one is heard the same way (meet.js)
    this.leaf = new Leaf({
      title: () => up(this.word(this.at)),
      onShut: () => g.shell.play(),
      lines: () => this.#page(),
    });
  }
  get s() {
    const s = (this.g.st.book.yard ??= {});
    s.away ??= [];
    s.gone ??= {};
    s.had ??= {};
    return s;
  }
  get today() {
    return Math.floor(this.g.date());
  }
  #say(what, b) {
    const { eye } = this.g.stage,
      dx = b.x - eye.x,
      dz = b.z - eye.z,
      d = Math.hypot(dx, dz),
      far = { crow: 90, donkey: 80, goose: 40, pig: 22, cow: 60, bark: 60, dog: 45 }[what] ?? 16;
    if (d < 4 * far) cry(this.g.sound, what, b.seed, 1 / (1 + (d / far) ** 2), Math.sin(Math.atan2(dx, -dz) + eye.yaw) * 0.7); // prettier-ignore
  }

  // ---- where they live: every village that is awake, as [{ key, x, z, list, ... }] for base/farmyard.js
  places() {
    if (this.#asked) return this.#asked;
    const { g } = this,
      l = [];
    for (const [land, name] of LANDS) {
      const p = g[name];
      if (!g.here(p)) continue;
      for (const h of p.villages)
        if (h.world?.s.places[h.id]?.folk) l.push({ land, h, key: `${land}:${h.id}` });
    }
    return l.concat(this.pens.places());
  }
  #asked = null; // the same list for as long as one question takes
  #place(key) {
    return this.places().find(p => p.key === key) ?? null;
  }
  // Those that are at home. The same list for as long as nothing changes.
  #home({ key, h }) {
    const { village } = this.g,
      kept = h.world.kept[h.id],
      raw = kept ? (village.stock?.list(village.at(h.id)) ?? []) : herd(h.world, h.id),
      was = this.lists.get(key);
    if (was?.raw === raw && was.turn === this.turn) return was.list;
    const away = new Set(this.s.away.map(o => o.id)),
      bad = !kept && h.world.you(h.world.s.places[h.id].folk) < -0.3,
      flock = raw.filter(o => o.kind === 'sheep').length > 2,
      list = raw
        .map(o => ({
          ...o,
          // where there are sheep, the dog is mostly one that can do something about them
          ...(o.kind === 'dog' &&
            !o.genes &&
            flock &&
            own(`${key}/${o.id}`, 47) < 0.7 && {
              genes: found('dog', `${key}/${o.id}`, { breed: 'sheepdog' }),
            }),
          id: kept || o.id.includes('/') ? o.id : `${key}/${o.id}`,
          key,
          raw: o,
          bad,
          mark: o.mark ?? (HOOFED.includes(o.kind) ? Math.floor(own(`${key} ${o.house}`, 41) * 16) : -1), // prettier-ignore
        }))
        .filter(o => !away.has(o.id));
    this.lists.set(key, { raw, turn: this.turn, list });
    return list;
  }
  // Those of the village with that name.
  at(id) {
    const p = this.places().find(q => q.h.id === id);
    return p ? this.#home(p) : [];
  }
  turn = 0;
  #changed() {
    this.turn++;
  }
  yards() {
    return this.places().map(p => ({
      key: p.key,
      x: p.h.x,
      z: p.h.z,
      plots: p.h.plots,
      drawn: Math.min(p.h.plots.length, p.h.world.s.places[p.h.id].houses),
      fields: p.h.fields,
      spots: p.h.spots,
      store: p.h.store,
      pen: p.h.pen,
      list: this.#home(p),
      led: (o, t) => this.g.edge.customs.led(p.h, o, t),
      ...this.#about(p),
    }));
  }
  // What a village's dogs and cats have to do with (base/pets.js): its people who are out and about, deer, fresh graves and passing carts.
  #about({ h }) {
    const { g } = this,
      { st } = g;
    if (Math.hypot(h.x - st.x, h.z - st.z) > 260) return {};
    const near = (l, r) => l.filter(o => Math.hypot(o.x - h.x, o.z - h.z) < r),
      walkers = [],
      drawn = Math.min(h.plots.length, h.world.s.places[h.id].houses);
    for (const { people } of g.folk?.() ?? [])
      for (const o of near(people.list ?? [], 220)) {
        const p = h.world.s.people?.[o.id];
        // (one at home by the door is not out)
        if (p?.home !== h.id) continue;
        const house = houseOf(p, drawn),
          m = h.plots[house];
        if (m && Math.hypot(o.x - h.x - m.x, o.z - h.z - m.z) > 14) walkers.push({ id: o.id, house, x: o.x, z: o.z }); // prettier-ignore
      }
    const game = [];
    for (const herd of g.woods?.beasts?.herds.values() ?? [])
      for (const b of near(herd.list, 200)) if (!b.dead) game.push(b);
    const day = g.date();
    return {
      walkers,
      game,
      graves: near(g.fallen?.graves ?? [], 170).filter(o => day - o.day < 30),
      carts: near(g.roads?.carts ?? [], 150).filter(c => c.beast).map((c, i) => ({ id: c.beast.id ?? c.id ?? i, x: c.beast.x, y: c.beast.y, z: c.beast.z, yaw: c.beast.yaw })), // prettier-ignore
    };
  }
  update(dt, v) {
    const { g } = this,
      { st } = g;
    this.farm.update(
      dt,
      st,
      v,
      this.yards(),
      this.s.away.map(o => this.#loose(o)),
      this.#team(),
    );
    // Whoever is led has moved, and stays there when let go.
    for (const o of this.s.away) {
      const b = this.farm.loose.get(o.id);
      if (b && (this.#leader(o) || Math.hypot(b.x - o.x, b.z - o.z) > 12)) {
        o.x = Math.round(b.x * 10) / 10;
        o.z = Math.round(b.z * 10) / 10;
      }
    }
    if ((this.wait -= dt) < 0) {
      this.wait = 3;
      this.#days();
      this.#pound();
      this.#pets();
    }
  }
  hide() {
    this.farm.bodies.draw([]);
    this.farm.shown = [];
    this.farm.rope.visible = false;
  }
  #with = new Map(); // id: who leads it, where that is not the traveller
  #leader(o) {
    const w = this.#with.get(o.id);
    return w ? w() : o.led === 'you' ? this.g.st : null;
  }
  // The donkeys before the carts on the roads, and those that traders and couriers lead: anybody may add to `teams`, functions that give
  // [{ id, x, y, z, yaw, gear: 'collar', 'pack' or null, rest: true while it stands and eats }], where they are at this moment.
  teams = [() => (this.g.arena?.on && this.g.arena.throng?.troops?.horses) || []];
  #team() {
    const { g } = this,
      l = this.teams.flatMap(f => f());
    for (const { people } of g.folk()) people.donkeys ??= pulls;
    for (const c of [...(g.roads.carts ?? []), ...g.folk().flatMap(p => p.people.carts ?? [])])
      if (c.beast) l.push(c.beast);
    return l;
  }
  #loose(o) {
    return {
      ...o,
      room: o.pound
        ? (this.g.commons.near('pound', o.x, o.z, 12).find(p => p.id === o.pound)?.room ?? 1.3)
        : 0,
      led: () => this.#leader(o),
    };
  }

  // ---- what happens without anybody: now and then one gets out, and most find home again by themselves
  #days() {
    const { s, today, g } = this,
      { seed } = g.st;
    if (s.day === today) return;
    for (const o of [...s.away]) {
      if (o.yours || this.#leader(o) || o.held) continue;
      const n = today - o.since;
      if (n >= 6 && hash(today, n, 981 + (seed % 97)) < 0.3) {
        if (o.pound || own(o.id + o.since, 42) < 0.65) this.home(o.id, null);
        else this.#lose(o, 'lost');
      }
    }
    s.day = today;
    for (const k in s.gone) if (today - s.gone[k].day > YEAR) delete s.gone[k];
    for (const l of [s.had, s.cut ?? {}]) for (const k in l) if (l[k] < today) delete l[k];
    if (s.away.filter(o => !o.yours).length >= 3) return;
    for (const p of this.places()) {
      if (hash(today, Math.round(p.h.x + p.h.z), 982 + (seed % 97)) > 0.05) continue;
      const l = this.#home(p).filter(o => STRAYS.includes(o.kind) && !(o.kind === 'cow' && o.young));
      if (l.length) this.stray(l[Math.floor(hash(today, Math.round(p.h.x), 983) * l.length)].id);
      return;
    }
  }
  // The cats and dogs that somebody of a place has got for the house (base/happens.js) are there to be seen from now on.
  #pets() {
    const pets = this.g.roads?.trade?.happens?.s.pets;
    if (!pets) return;
    for (const { h, key } of this.places()) {
      if (!pets[key] || h.world.kept[h.id]) continue;
      for (const o of pets[key]) gain(h.world, h.id, { id: `pet/${o.id}.${o.kind}`, kind: o.kind });
      delete pets[key];
    }
  }
  // Half of those that got out are found by somebody after a night, and put in the walled pen that a village has for strays, until their owner pays.
  #pound() {
    const { st, commons } = this.g,
      far = (x, z) => Math.hypot(x - st.x, z - st.z) > 45;
    for (const o of this.s.away) {
      if (o.yours || o.held || o.pound || !HOOFED.includes(o.kind) || this.#leader(o) || this.today <= o.since) continue; // prettier-ignore
      if (own(o.id + o.since, 43) > 0.5 || !far(o.x, o.z)) continue;
      const [p] = commons.near('pound', o.x, o.z, 420).filter(q => far(q.x, q.z) && !this.s.away.some(b => b.pound === q.id)); // prettier-ignore
      if (!p) continue;
      this.put(o.id, p.x, p.z, false);
      o.pound = p.id;
    }
  }
  // It gets out: gone from the yard, and somewhere in the country within a few minutes' walk. Where it is, or null.
  stray(id, x, z) {
    const o = this.#at(id);
    if (!o) return null;
    const { h } = this.#place(o.key);
    for (let i = 0; x === undefined && i < 40; i++) {
      const a = hash(this.today, i, 984) * 6.283,
        r = 110 + 190 * hash(i, this.today, 985),
        X = h.x + Math.cos(a) * r,
        Z = h.z + Math.sin(a) * r;
      if (water(X, Z) < sample(X, Z) - 0.3 && !this.g.solid(X, Z, 3) && !this.g.grove.around(X, Z, 2).length)
        [x, z] = [X, Z];
    }
    if (x === undefined) return null;
    this.#leaves(o, { x, z });
    return { id, x, z };
  }

  // ---- asking. A card: { id, kind, name, words, worth, x, z, state: 'home', 'away' or 'yours', owner: { id, name }, place: a node of base/trade.js }
  #at(id) {
    for (const p of this.places()) {
      const o = this.#home(p).find(q => q.id === id);
      if (o) return o;
    }
    return null;
  }
  #away(id) {
    return this.s.away.find(o => o.id === id) ?? null;
  }
  // 'home', 'away', 'yours', or what became of it: { day, how, by }. Null where nobody can say, because the country there is asleep.
  fate(id) {
    const o = this.#away(id);
    return o ? (o.yours ? 'yours' : 'away') : (this.s.gone[id] ?? (this.#at(id) ? 'home' : null));
  }
  #owner(o) {
    if (o.from) return { id: o.from.person, name: o.from.owner, many: o.from.many };
    const p = this.#place(o.key),
      { village } = this.g;
    if (!p) return { id: null, name: 'somebody' };
    if (p.h.world.kept[p.h.id]) {
      const w = village.stock.owner(o);
      return w ? { id: w, name: village.b.get(w).name } : { id: null, name: 'nobody' };
    }
    const w = keeper(p.h.world, p.h.id, o.house);
    return { id: w?.id ?? null, name: w?.name ?? 'the village', many: w?.many };
  }
  card(id) {
    const o = this.#away(id) ?? this.#at(id);
    if (!o) return null;
    const b = this.farm.find(id),
      h = this.#place(o.key ?? o.from.key)?.h;
    return { id, kind: o.kind, name: o.name ?? null, words: this.word(o), worth: this.worth(o), x: b?.x ?? o.x ?? h?.x, z: b?.z ?? o.z ?? h?.z, state: this.fate(id), owner: this.#owner(o), place: o.key ?? o.from.key }; // prettier-ignore
  }
  // All that fit, the nearest first. at: a node of base/trade.js; state: 'home', 'away' or 'yours'.
  find({ kind, at, state, near = this.g.st, within = 400 } = {}) {
    const home = state !== 'away' && state !== 'yours', // those are never in a yard, and there are hundreds in yards
      fits = o => (!kind || o.kind === kind) && (!at || (o.key ?? o.from.key) === at);
    let l = this.s.away.filter(fits);
    if (home || l.length) {
      this.#asked = this.places();
      try {
        if (home) l = [...this.#asked.flatMap(p => this.#home(p)).filter(fits), ...l];
        l = l.map(o => this.card(o.id));
      } finally {
        this.#asked = null;
      }
    }
    return l
      .filter(o => (!state || o.state === state) && Math.hypot(o.x - near.x, o.z - near.z) < within)
      .sort((a, b) => Math.hypot(a.x - near.x, a.z - near.z) - Math.hypot(b.x - near.x, b.z - near.z));
  }
  // What it is, whatever the books call it, what it was born with (base/strain.js), and whether it is a she.
  as(o) {
    return o.as ?? this.farm.find(o.id)?.kind ?? o.kind;
  }
  she(o) {
    return o.she ?? sheIs(this.as(o), o.id, o.bull);
  }
  genes(o) {
    const kind = this.as(o);
    return o.genes ?? found(kind, o.id, { coat: kind === o.kind ? o.coat : undefined, she: this.she(o) });
  }
  word(o) {
    if (!o) return 'an animal';
    const young = { cow: 'calf', goat: 'kid', sheep: 'lamb', dog: 'puppy', wolf: 'puppy', cat: 'kitten', pig: 'piglet', goose: 'gosling', hen: 'chick', cock: 'chick', donkey: 'foal', mule: 'foal', camel: 'foal' }[this.as(o)], // prettier-ignore
      w = (o.young && young) || (o.bull ? 'bull' : this.as(o));
    return `${o.name ? `${o.name}, ` : ''}${w === 'ox' ? 'an' : 'a'} ${w}`;
  }
  #the(o) {
    return o.name ?? `the ${this.word(o).replace(/^an? /, '')}`;
  }
  worth(o) {
    return Math.max(1, Math.round((PRICE[this.as(o)] ?? 3) * (o.young ? 0.4 : 1) * this.#merit(o)));
  }
  #merit(o) {
    return bred(this.as(o)) ? merit(this.as(o), this.genes(o)) : 1;
  }

  // ---- doing. All but put() and lead() say whether it came to anything.
  // Out of its yard and into the list of those that are away. yours: the traveller has it, and it is out of its owner's books.
  #leaves(o, { x, z, yours = false, stolen = false, led = null }) {
    const b = this.farm.find(o.id),
      who = this.#owner(o),
      { h } = this.#place(o.key),
      e = {
        id: o.id,
        kind: o.kind,
        young: o.young || 0,
        ...(b && b.kind !== o.kind && { as: b.kind }),
        coat: b?.coat ?? o.coat,
        ...(o.genes && { genes: o.genes }),
        ...(o.she !== undefined && { she: o.she }),
        mark: o.mark,
        ...(o.name && { name: o.name }),
        ...(o.bull && { bull: true }),
        x: x ?? b?.x ?? h.x,
        z: z ?? b?.z ?? h.z,
        yours,
        led,
        since: this.today,
        from: { key: o.key, house: o.house, owner: who.name, person: who.id, ...(who.many && { many: true }), folk: h.world.s.places[h.id].folk, stolen },
      }; // prettier-ignore
    if (e.coat === undefined) delete e.coat;
    this.s.away.push(e);
    this.#changed();
    return e;
  }
  // Out of the books of its place for good. how: 'bought', 'taken', 'killed' or 'lost'.
  #books(o, how, opts = {}) {
    const key = o.key ?? o.from.key,
      p = this.#place(key);
    this.#changed();
    if (!p) return true; // nobody is awake there to notice today
    const { world, id } = p.h;
    if (world.kept[id]) {
      const { stock, L } = this.g.village,
        raw = o.raw ?? stock.list(this.g.village.at(id)).find(q => q.id === o.id);
      return !!L && !!raw && stock.leaves(raw, how, opts);
    }
    const q = world.s.places[id],
      done = lose(world, id, o.id.startsWith(key + '/') ? o.id.slice(key.length + 1) : o.id);
    if (done && how === 'bought') q.coin += opts.coin;
    else if (done && opts.seen) world.wrong(q.folk, -0.06 - Math.min(0.3, this.worth(o) / 300));
    this.pens.keep(id);
    return done;
  }
  // Does anybody who lives here see what the traveller does?
  #seen(o) {
    const { st, crowd } = this.g,
      far = this.farm.land.dark() > 0.5 ? 8 : 26,
      w = this.#place(o.key ?? o.from.key)?.h.world;
    return crowd.list.some(
      q => (q.world === w || w === this.pens.world) && !q.dead && Math.hypot(q.x - st.x, q.z - st.z) < far,
    );
  }
  // The same for whatever else is taken in the place of that key.
  sees(key) {
    return this.#seen({ key });
  }
  // The traveller takes it along, with or without leave.
  take(id, { coin = 0 } = {}) {
    let o = this.#away(id);
    if (o) {
      o.led = 'you';
      this.#with.delete(id);
      return true;
    }
    if (!(o = this.#at(id)) || !this.#room()) return false;
    const seen = !coin && this.#seen(o),
      e = this.#leaves(o, { yours: true, stolen: !coin, led: 'you' });
    if (!this.#books(o, coin ? 'bought' : 'taken', { coin, seen })) {
      this.s.away.splice(this.s.away.indexOf(e), 1);
      return false;
    }
    if (coin) e.mark = -1;
    if (seen) this.g.hint(`Somebody saw you take ${this.#the(o)}.`, 5);
    return true;
  }
  // One that comes from nobody's yard: a hunter's (hound.js).
  adopt(o) {
    this.s.away.push(o);
    this.#changed();
  }
  // How many more the traveller can look after.
  get free() {
    return MOST - this.s.away.filter(o => o.yours).length;
  }
  #room() {
    if (this.free > 0) return true;
    this.g.hint('You have more animals already than you can look after.', 5);
    return false;
  }
  // Somebody leads it: 'you', or a function that says where they are, { x, y, z, yaw }, for as long as they do. null: it is let go where it stands.
  lead(id, who) {
    const o = this.#away(id) ?? (who && this.#at(id) && this.#leaves(this.#at(id), {}));
    if (!o) return false;
    delete o.pound;
    if (typeof who === 'function') this.#with.set(id, who);
    else this.#with.delete(id);
    o.led = who === 'you' ? 'you' : null;
    return true;
  }
  // It stands there from now on: before a house, in a camp, in a wood. held: it does not go home by itself.
  put(id, x, z, held = true) {
    const o = this.#away(id) ?? (this.#at(id) && this.#leaves(this.#at(id), {}));
    if (!o) return false;
    this.#with.delete(id);
    Object.assign(o, { x, z, led: null, held, since: this.today });
    this.farm.loose.delete(id);
    return true;
  }
  // The traveller has put one of theirs into a pen of their own, and whoever keeps that pen counts it from now on.
  settled(id) {
    const o = this.#away(id);
    if (!o?.yours) return false;
    this.s.gone[id] = { day: this.today, how: 'kept', by: 'you' };
    this.#off(o);
    return true;
  }
  // Who leads it just now: 'you', 'somebody', or null.
  led(id) {
    return this.#with.has(id) ? 'somebody' : (this.#away(id)?.led ?? null);
  }
  // It has a new home that the traveller will not see. how: 'sold' or 'kept'.
  gone(id, how, by) {
    const o = this.#away(id);
    if (o && !o.yours) this.#lose(o, how, by);
  }
  // Something wild has carried it off, out of its yard and out of the books.
  eaten(id, by) {
    const o = this.#at(id);
    if (!o || !this.#books(o, 'killed')) return false;
    this.s.gone[id] = { day: this.today, how: 'killed', by };
    for (const Y of this.farm.yards.values()) Y.beasts.delete(id);
    this.#changed();
    return true;
  }
  // The colour of its mark: an index into DYES (base/homes.js), or -1 for none.
  mark(id, dye) {
    const o = this.#away(id) ?? (this.#at(id) && this.#leaves(this.#at(id), {}));
    if (o) o.mark = dye;
    return !!o;
  }
  // Back where it belongs. by: 'you' if it was the traveller who brought it, and then its owner knows it.
  home(id, by = 'you') {
    const o = this.#away(id);
    if (!o) return false;
    const p = this.#place(o.from.key);
    if (o.yours) {
      if (!p) return false;
      this.#join(p, o, 0, 'back');
    } else if (by === 'you' && p) {
      const { world, id: at } = p.h,
        { village } = this.g;
      if (world.kept[at]) village.tell(o.from.person, 'brought', { what: o.kind, n: 1 });
      else world.wrong(world.s.places[at].folk, 0.03 + Math.min(0.12, this.worth(o) / 600));
    }
    this.#off(o);
    return true;
  }
  #off(o) {
    const { away } = this.s;
    away.splice(away.indexOf(o), 1);
    this.#with.delete(o.id);
    this.#changed();
  }
  #lose(o, how, by = null) {
    if (!o.yours) this.#books(o, how === 'lost' ? 'lost' : 'killed');
    this.s.gone[o.id] = { day: this.today, how, by };
    this.#off(o);
  }
  // Into the books of a place: sold for coin, given, or brought back. person: to whom, in Birchholt and Ashcote.
  #join(p, o, coin, how, person = null) {
    const { world, id } = p.h,
      { village } = this.g;
    this.#changed();
    if (world.kept[id]) {
      const { L, b, stock } = village,
        to = person ?? (b.is(o.from.person ?? 'p0') ? o.from.person : null) ?? stock.buyer(village.at(id), o.kind, o.young)?.[0] ?? L.head(b.members(village.at(id)).find(h => b.members(h).length)); // prettier-ignore
      return stock.comes(to, { ...o, genes: this.genes(o), she: this.she(o) }, coin, how);
    }
    const q = world.s.places[id];
    gain(world, id, { id: o.id.startsWith(p.key + '/') ? o.id.slice(p.key.length + 1) : o.id, kind: o.kind, ...(o.genes && { genes: o.genes, she: this.she(o) }), ...(o.as && { as: o.as }) }); // prettier-ignore
    q.coin -= Math.min(q.coin, coin);
    if (!coin) world.wrong(q.folk, Math.min(0.15, this.worth(o) / 400));
    this.pens.keep(id);
    return o.id;
  }
  // The place the traveller stands in, and what somebody there would give: { name, coin, person } or null.
  #buyer(o) {
    const { st, village } = this.g,
      p = this.places().find(q => Math.hypot(q.h.x - st.x, q.h.z - st.z) < 48);
    if (!p) return null;
    const { world, id } = p.h,
      q = world.s.places[id],
      { name } = world.set.places[id],
      stolen = o.from.stolen && o.from.key === p.key;
    if (world.kept[id]) {
      const b = village.ready && village.stock.buyer(village.at(id), o.kind, o.young, this.#merit(o));
      return b ? { p, name: village.b.get(b[0]).name, person: b[0], coin: stolen ? 0 : b[1] } : null;
    }
    if (world.you(q.folk) < -0.3) return null;
    return { p, name: p.h.pen ? name : up(name), coin: stolen ? 0 : Math.min(Math.floor(q.coin), Math.round(this.worth(o) * 0.8)) }; // prettier-ignore
  }

  // ---- blows
  struck(st, yaw, reach, hurt) {
    const b = this.farm.struck(st, yaw, reach, hurt);
    if (!b?.fall) return b;
    const o = this.#away(b.id) ?? this.#at(b.id);
    if (!o) return b;
    const seen = !o.yours && this.#seen(o);
    b.meat = Math.round(b.meat * (o.young ? 0.4 : 1));
    if (!o.yours) {
      this.#books(o, 'killed', { seen });
      this.g.hint(seen ? `That was ${whose(this.#owner(o))}, and somebody saw it.` : `That belonged to ${this.#owner(o).name}.`, 5); // prettier-ignore
    }
    this.s.gone[b.id] = { day: this.today, how: 'killed', by: 'you' };
    if (this.#away(b.id)) this.#off(o);
    this.#changed();
    return b;
  }

  // ---- what is within reach, for the one button (game/taking.js)
  hands(st) {
    const l = [],
      { g } = this;
    for (const b of this.farm.shown) {
      let d = Math.hypot(b.x - st.x, b.z - st.z) - b.H.wide * 0.8;
      if (d > 1.9 || b.kind === 'mouse') continue;
      if (b.fall) {
        if (b.meat) l.push({ d: Math.max(0.3, d), label: 'Take the meat', act: () => {
          st.bag.food += b.meat;
          g.one.play('pick-up', {});
          g.hint(`${b.meat} of meat.`, 4);
          b.meat = 0;
          b.gone = Math.max(b.gone, 560);
        } }); // prettier-ignore
        continue;
      }
      if (b.kind === 'chick') continue;
      const o = this.#away(b.id) ?? this.#at(b.id);
      if (!o) continue;
      if (o.young && o.born !== undefined && o.led !== 'you') d += 0.5; // its mother first
      const mine = o.led === 'you',
        pet = ['dog', 'cat'].includes(o.kind) && !mine && !(this.last?.id === b.id && this.last.n > 1);
      l.push({
        d: mine ? 2.3 : Math.min(2.3, 0.9 + Math.max(0, d)), // whatever else is near comes first
        stay: true,
        label: pet ? `Stroke ${this.#the(o)}` : mine ? `See to ${this.#the(o)}` : `Go up to ${this.#the(o)}`,
        act: () => (pet ? this.#stroke(b, o) : this.look(b.id)),
      });
    }
    return l;
  }
  #stroke(b, o) {
    const { g } = this;
    this.last = { id: b.id, n: this.last?.id === b.id ? this.last.n + 1 : 1 };
    g.one.play('pick-up', {});
    b.fear = null;
    b.wait = 6;
    this.#say(b.kind, b);
    const lost = !o.yours && this.fate(o.id) === 'away';
    g.hint(
      lost
        ? `It is thin, and glad to see somebody. It has ${o.from.owner}’s smell of smoke on it.`
        : b.kind === 'dog'
          ? ['It leans against your leg.', 'It turns over and shows you its belly.'][this.last.n - 1] ?? 'It would go with you anywhere now.' // prettier-ignore
          : ['It arches its back under your hand.', 'It purrs.'][this.last.n - 1] ?? 'It has decided that you are all right.', // prettier-ignore
      4,
    );
  }
  look(id) {
    this.at = this.#away(id) ?? this.#at(id);
    if (!this.at) return;
    this.reply = null;
    this.g.shell.aside(this.leaf);
  }
  #page() {
    const { g, at: o } = this,
      { st } = g,
      state = this.fate(o.id),
      who = this.#owner(o),
      l = [],
      n = Math.floor(st.bag.coin),
      coins = k => `${k} ${k === 1 ? 'coin' : 'coins'}`,
      done = text => {
        g.shell.play();
        if (text) g.hint(text, 5);
      },
      act = (label, f, quiet) => l.push({ act: [label, f], quiet }),
      it = this.#the(o),
      held = ['hen', 'cock', 'goose', 'cat'].includes(o.kind);
    if (state === 'home') {
      const place = this.#place(o.key).h,
        kept = place.world.kept[place.id],
        name = place.world.set.places[place.id].name,
        cold = !kept && place.world.you(place.world.s.places[place.id].folk) < -0.3,
        stock = g.village.stock,
        price = kept ? stock.price(o.raw) : cold || ['dog', 'cat'].includes(o.kind) ? null : Math.ceil(this.worth(o) * 1.15), // prettier-ignore
        asleep = this.farm.land.part() > 0.7;
      l.push({
        text: `${up(it)} belongs to ${who.name}${who.name === name ? '' : `, here in ${up(name)}`}.`,
        small: `Worth about ${coins(this.worth(o))}.${o.mark >= 0 ? ' The colour on its back says whose it is.' : ''}`,
      });
      this.#over(l, o);
      if (asleep) l.push({ text: 'Everybody is asleep. There is nobody to ask.' });
      else {
        this.#wares(l, o, place, kept, cold);
        if (price === null) l.push({ text: `${up(who.name)} would not sell ${it} to you.` });
        else if (n < price) l.push({ text: `${up(who.name)} would want ${coins(price)}. You have ${n}.` });
        else
          act(`Buy ${it} for ${coins(price)} (you have ${n})`, () => {
            if (!this.take(o.id, { coin: price })) return done();
            st.bag.coin -= price;
            done(held ? 'You take it under your arm.' : 'You take the rope. It is yours now.');
          });
      }
      act(held ? `Take ${it} without asking` : `Lead ${it} away without asking`, () => done(this.take(o.id) ? null : ''), true); // prettier-ignore
      return l;
    }
    const with_ = o.led === 'you';
    if (state === 'away') {
      const whom = o.mark >= 0 ? 'There is a colour on its back, and you know whose it is.' : '';
      if (o.pound) {
        // whoever has it let out pays for what it ate, there and in somebody's corn
        l.push({ text: `${up(it)} was found where it should not have been, and stands here until somebody pays for it. It belongs to ${who.name}.`, small: whom }); // prettier-ignore
        const out = () => this.lead(o.id, 'you');
        if (n < FINE) l.push({ text: `That would be ${coins(FINE)}. You have ${n}.` });
        else
          act(`Pay ${coins(FINE)} and take ${it} with you`, () => {
            st.bag.coin -= FINE;
            out();
            done(`You lift the bar. ${up(who.name)} will be glad.`);
          });
        act(`Lift the bar and take ${it}, without paying`, () => {
          const p = this.places().find(q => !q.h.pen && Math.hypot(q.h.x - o.x, q.h.z - o.z) < 60),
            seen = p && this.sees(p.key);
          if (seen && !p.h.world.kept[p.h.id]) p.h.world.wrong(p.h.world.s.places[p.h.id].folk, -0.05);
          out();
          done(seen ? 'Somebody saw you, and shouts after you.' : 'Nobody saw.');
        }, true); // prettier-ignore
        return l;
      }
      l.push({ text: `${up(it)} is a long way from home. It belongs to ${who.name}.`, small: whom });
      const p = this.#place(o.from.key);
      if (with_ && p && Math.hypot(p.h.x - st.x, p.h.z - st.z) < 48)
        act(`Give ${it} back to ${who.name}`, () => {
          const thanks = Math.min(6, 1 + Math.ceil(this.worth(o) / 15));
          this.home(o.id);
          st.bag.food += 1;
          st.bag.coin += thanks;
          done(
            `“${who.many ? 'We' : 'I'} had given up.” ${who.many ? 'They give' : `${who.name} gives`} you something to eat, and ${coins(thanks)}.`,
          );
        });
      act(`Keep ${it}`, () => {
        if (!this.#room()) return done();
        this.#books(o, 'taken', { seen: false });
        Object.assign(o, { yours: true, led: 'you' });
        o.from.stolen = true;
        done('Nobody saw.');
      }, true); // prettier-ignore
    } else {
      l.push({ text: `${up(it)} is yours.${o.from.stolen ? ` It was ${whose(who)} once, and ${who.name} would know it.` : ''}`, small: `Worth about ${coins(this.worth(o))}.` }); // prettier-ignore
      this.#yields(l, o);
      this.#over(l, o);
      const b = this.#buyer(o);
      if (b?.coin)
        act(
          `Sell ${it} to ${b.person || b.p.h.pen ? b.name : `somebody in ${b.name}`} for ${coins(b.coin)}`,
          () => {
            this.#join(b.p, o, b.coin, 'sold', b.person);
            this.s.gone[o.id] = { day: this.today, how: 'sold', by: 'you' };
            this.#off(o);
            st.bag.coin += b.coin;
            done(`${up(b.name)}: ${coins(b.coin)}.`);
          },
        );
      if (
        o.from.stolen &&
        this.#place(o.from.key) &&
        Math.hypot(this.#place(o.from.key).h.x - st.x, this.#place(o.from.key).h.z - st.z) < 48
      )
        // prettier-ignore
        act(`Give ${it} back`, () => {
          this.home(o.id);
          done(who.many ? 'They look at you for a long time, and say nothing.' : `${who.name} looks at you for a long time, and says nothing.`);
        });
      else if (b)
        act(`Give ${it} to ${b.person ? b.name : 'them'}, for nothing`, () => {
          this.#join(b.p, o, 0, 'gave', b.person);
          this.#off(o);
          done('“For us? We will not forget it.”');
        });
    }
    if (with_)
      act(held ? `Put ${it} down` : `Let ${it} stay here`, () => {
        this.lead(o.id, null);
        o.held = o.yours;
        done();
      });
    else act(held ? `Pick ${it} up` : `Take ${it} along`, () => done(this.lead(o.id, 'you') ? null : ''));
    return l;
  }
  // What it is like, and what it could have (breeding.js).
  #over(l, o) {
    const { breeding } = this.g;
    if (breeding && bred(this.as(o))) l.push({ act: ['Look it over', () => breeding.look(breeding.card(o))], quiet: true }); // prettier-ignore
  }
  // Coin that the traveller pays to whoever keeps the animals of a place, for something other than one of them.
  pays(o, coin) {
    const { h } = this.#place(o.key),
      { world, id } = h;
    this.g.st.bag.coin -= coin;
    if (!world.kept[id]) return void (world.s.places[id].coin += coin);
    const { L, b } = this.g.village,
      to = b.get(o.h).holds;
    to.coin = (to.coin ?? 0) + coin;
    L.rest.coin += coin;
  }
  // Those of a place near by, as they stand in its books.
  kept(within = 48) {
    const { st } = this.g;
    return this.places().filter(p => Math.hypot(p.h.x - st.x, p.h.z - st.z) < within).flatMap(p => this.#home(p)); // prettier-ignore
  }
  // Eggs and milk that a household has over.
  #wares(l, o, place, kept, cold) {
    const { g } = this,
      { st } = g;
    if (!['hen', 'cow', 'goat'].includes(o.kind) || o.young || o.bull || cold) return;
    const key = `${o.key} ${o.house} ${o.kind}`,
      what = o.kind === 'hen' ? 'eggs' : 'milk';
    let w = { words: o.kind === 'hen' ? 'four eggs' : 'a jug of milk', price: 2, food: 1, n: 4 };
    if (kept) w = g.village.stock.wares(o.h).find(x => x.what === what);
    else if (this.s.had[key] || (this.today % YEAR) / 24 >= 3) w = null; // in winter there is hardly any
    if (!w || st.bag.coin < w.price) return;
    l.push({ act: [`Buy ${w.words} for ${w.price} coins`, () => {
      if (kept) g.village.L.sell(g.village.stock.owner(o.raw), what, w.n, w.price);
      else {
        place.world.s.places[place.id].coin += w.price;
        this.s.had[key] = this.today;
        this.pens.keep(place.id);
      }
      st.bag.coin -= w.price;
      this.#got(what, w.n, w.food);
      this.leaf.start();
    }] }); // prettier-ignore
  }
  // What the traveller's own give them, once a day.
  #yields(l, o) {
    if (this.s.had[o.id] === this.today || o.young || !this.she(o)) return;
    const winter = (this.today % YEAR) / 24 >= 3,
      [label, what, n, food] =
        { hen: ['Look for eggs', 'eggs', 1, 0.5], goat: ['Milk her', 'milk', 2, 1], cow: ['Milk her', 'milk', 6, 3] }[o.kind] ?? []; // prettier-ignore
    if (!label) return;
    if (winter && o.kind !== 'cow') return void l.push({ text: 'There is nothing to be had from her in winter.' }); // prettier-ignore
    // Who gives more eats more. What grows where she stands is enough for an ordinary one; for the rest of it somebody has to go and cut grass, and in winter for all of it.
    const t = traits(this.as(o), this.genes(o)),
      grass = winter ? 0.33 : 1,
      cut = this.s.cut?.[o.id] === this.today,
      gives = cut ? t.milk * (winter ? 0.7 : 1) : Math.min(t.milk, grass / Math.max(0.6, t.feed) ** 0.5),
      extra = t.milk * (winter ? 0.7 : 1) - gives;
    l.push({ act: [label, () => {
      this.s.had[o.id] = this.today;
      // a part of an egg is there on some days and not on others
      this.#got(what, Math.floor(n * gives + hash(this.today, Math.round(1e4 * own(o.id, 44)), 986)), food * gives);
      // and what stands overnight is cheese, where there is enough cream on it
      const rich = o.kind === 'hen' ? 0 : (t.cream - 0.75) * gives * (o.kind === 'cow' ? 0.5 : 0.2);
      if (hash(this.today, Math.round(1e4 * own(o.id, 45)), 987) < rich) {
        this.#got('cheese', 1, 2);
        this.g.hint(t.cream > 1.2 ? 'The cream stands a hand deep on it. There is a cheese in that as well.' : 'There is enough cream on it for a cheese.', 5); // prettier-ignore
      }
      this.leaf.start();
    }] }); // prettier-ignore
    if (extra > 0.12 && o.kind !== 'hen')
      l.push({ act: [`Cut grass for ${this.#the(o)} first`, () => {
        (this.s.cut ??= {})[o.id] = this.today;
        this.g.st.T += 0.012 * t.feed;
        this.leaf.start();
      }] }, { text: '', small: `She could give ${extra > 0.5 * gives ? 'far' : 'some'} more than what grows here makes of her. It takes a while.` }); // prettier-ignore
  }
  // Into the pack: as what it is, where the game keeps small goods apart (g.needs), and as food where it does not.
  #got(what, n, food) {
    const { needs, st } = this.g;
    if (needs) needs.add(what, Math.max(1, Math.round(n)));
    else st.bag.food += food;
  }
  // What the animals of a place give in a day, for whoever counts such things: { eggs, milk, cheese, wool, meat }.
  makes(node) {
    // of all there are, wherever the traveller is
    const w = this.g.countryfolk.land(node);
    if (!w?.world.s.places[w.place].folk) return null;
    const { village } = this.g,
      own = w.world.kept[w.place],
      n = own ? (village.stock?.many(village.at(w.place)) ?? {}) : {};
    if (!own) for (const o of herd(w.world, w.place)) if (!o.young) n[o.kind] = (n[o.kind] ?? 0) + 1;
    const milk = (n.cow ?? 0) * 6 + (n.goat ?? 0) * 1.5,
      r = v => Math.round(v * 10) / 10;
    return { eggs: r((n.hen ?? 0) * 0.5), milk: r(milk * 0.6), cheese: r(milk * 0.1), wool: r((n.sheep ?? 0) * 0.05) }; // prettier-ignore
  }
}
