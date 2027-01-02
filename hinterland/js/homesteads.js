// The homesteads: small farms of families, some by themselves and some on a landlord's ground, where they can be seen, talked to, worked for and
// bought from. Who lives there and what becomes of them is homesteads/life.js, whether or not anybody is near; where they lie is steading.js;
// how it looks look.js; where somebody is at this hour days.js; what they say said.js. Here all of that gets a body, and the traveller a hand in it.
import { deck } from './bridges.js';
import { Part } from './part.js';
import { Homes } from 'base/homes.js';
import { People } from 'base/people.js';
import { Crops } from 'base/crops.js';
import { GEAR } from 'base/crowd.js';
import { Garden, CROPS, named } from 'base/garden.js';
import { Leaf } from 'base/leaf.js';
import { Parley } from 'base/parley.js';
import { TOUCH } from 'base/stage.js';
import { bearing, YEAR } from 'base/world.js';
import { standing, turn as harvest } from 'base/fieldwork.js';
import { hash, smooth } from 'base/random.js';
import { sites, turn, inside, BEDS, PEN } from './steading.js';
import { road } from './outskirts.js';
import { Minds } from './minds.js';
import { gone, kinds, penOf } from './pens.js';
import { Farmer } from './life/farmer.js';
import { Farms, pick, season, RENT, HOUSE } from './homesteads/life.js';
import { Days } from './homesteads/days.js';
import { AtHome } from 'base/athome.js';
import { homestead, commons, bedAt, HEAP } from './homesteads/look.js';
import { walls, buildings, pasture, kept, has, hung, cell } from './homesteads/farmyard.js';
import { grown, away } from './homesteads/bounds.js';
import { Yards } from './yards.js';
import { folk } from './dweller.js';
import { yards } from './homesteads/yard.js';
import { Gates } from 'base/bounds.js';
import { merge } from 'base/climbers.js';
import { works, sign } from './homesteads/work.js';
import { seen, linen, milkhouse } from './homesteads/chores.js';
import { ripe, take } from './homesteads/dairy.js';
import { spots, stand } from './homesteads/spots.js';
import { AT } from 'base/housework.js';
import { GOODS } from 'base/needs.js';
import { Said, goods, list } from './homesteads/said.js';

const middle = l => {
    const xs = l.map(q => q[0]),
      zs = l.map(q => q[1]),
      x = (Math.min(...xs) + Math.max(...xs)) / 2,
      z = (Math.min(...zs) + Math.max(...zs)) / 2;
    return { x, z, r: Math.max(...l.map(q => Math.hypot(q[0] - x, q[1] - z))) + 1 };
  },
  // How well off somebody is, as far as their walls show it.
  kindly = (p, h) => (p.hall ? 0.9 : Math.min(0.8, 0.2 + 0.15 * (h.has?.length ?? 0)));
const TAG = 924,
  SEEN = TOUCH ? 400 : 540,
  PLAIN = [0, 8, 9, 10, 11, 14, 5], // what can be dyed at home
  FINE = [3, 4, 7, 2, 6, 12, 13], // what is bought
  D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  many = (n, a) => `${n} ${a}${n === 1 ? '' : 's'}`,
  LABEL = {
    plough: ['Dig the strip', 'shovel-dig'],
    sow: ['Sow the strip', 'farm-plantseed'],
    weed: ['Weed the corn', 'fixing-kneeling'],
    reap: ['Cut the corn', 'farm-harvest'],
    glean: ['Gather what is left', 'pick-up'],
  };
export class Homesteads extends Part {
  constructor(g, { day, roads }) {
    super();
    const stage = (this.stage = g.stage.part());
    Object.assign(this, {
      g,
      roads,
      name: 'farms',
      eye: stage.eye,
      secs: day,
      shown: new Map(),
      looking: 0,
      folk: new Map(),
    });
    this.homes = new Homes(stage, { homes: [], sample: g.sample, road });
    this.left = new Yards();
    this.gates = new Gates(this.homes, { sound: g.sound });
    this.garden = new Garden(stage, g.sample, { reach: TOUCH ? 60 : 85 });
    this.life = new Farms(sites, () => roads.trade);
    this.life.note = (kind, o, more) => g.ledger.note(kind, this.life.s.day, o.x, o.z, more);
    // Carrots fill a stomach in town as well as grain does: what is sold there is eaten there.
    this.life.onSold = (to, crop, n) => {
      const { stock } = roads.trade.s.nodes[to];
      if (stock.food < 60) stock.food += 0.2 * n * CROPS[crop].feeds;
    };
    this.life.onCheese = (to, n) => {
      const { stock } = roads.trade.s.nodes[to];
      if (stock.food < 60) stock.food += 2 * n;
    };
    // what the traveller has taken out of a pen gives no milk there either (pens.js, base/herds.js)
    gone.taken = pen => Object.entries(g.st.book.yard?.pens?.[pen]?.lost ?? {}).filter(([, l]) => l[0] !== null).map(([id]) => +id.split('.')[2]); // prettier-ignore
    this.life.onEnd = () => g.hint('Your year on the plot is over. Somebody else may want it now.', 8);
    this.days = new Days(this.life, day, g.st.seed);
    this.days.sick = who => g.surgeons?.ails(`farm:${who.id}`) ?? null; // whoever has a wound does not go to the field with it
    this.said = new Said(this.life, o => roads.name1(o.node.to));
    this.said.hurt = who => g.surgeons?.wants(`farm:${who.id}`) ?? null;
    // The strips, sown and cut like the fields of a village: with a world of their own that says how the place stands.
    const places = {},
      sky = { rain: 1 };
    this.corn = sites.map(o => {
      places[o.id] = { folk: 'free', blight: 1 };
      return { id: o.id, x: o.x, z: o.z, wild: 0, fields: o.fields, world: { s: { places, sky } } };
    });
    Object.assign(this, { places, sky });
    this.crops = new Crops(stage, () => this.corn);
    this.world = {
      ...roads.world,
      tag: TAG,
      s: { ...roads.world.s, people: {}, parties: [], log: [], marks: [], places: {}, roads: {} },
      age: p => -p.born,
      strike: (p, hurt) => this.#struck(p, hurt),
      talk: ({ p }, n) => {
        const { o, h, who } = p.at,
          l = this.said.lines(o, h, who, this.days.where(o, h, who, g.date()));
        return this.minds.talk(
          p,
          n,
          () => g.life?.says(p, n),
          () => l[n % l.length],
        );
      },
    };
    this.people = new People(stage, this.homes, { up: (x, z) => deck(x, z, stage.clip.h(x, z)), clear: () => true }, { day, max: TOUCH ? 26 : 40 }); // prettier-ignore
    this.minds = new Minds(
      this.people,
      this.world,
      p => 'farm:' + p.id,
      () => this.roads.trade?.lives,
    );
    this.people.more = (add, now) => (this.#show(add, now), this.#within(add, now));
    this.inside = new AtHome();
    this.homes.also = () => this.#smoke();
    this.leaf = new Leaf({ title: () => this.title, onShut: () => g.shell.play(), lines: () => this.page() });
    this.chat = new Parley({
      title: () => this.title,
      onShut: () => g.shell.play(),
      lines: () => this.page(),
    });
  }
  // ------------------------------------------------------------------ beginning, saving, days going by
  begin(seed, state) {
    this.folk.clear();
    this.days.clear();
    this.life.begin(seed, this.g.date(), state);
    this.#ground();
    const { trade } = this.roads;
    trade.needs?.from('homesteads', node => this.life.makes(node));
  }
  save() {
    return this.life.s;
  }
  // A day has gone by, whether anybody is near or not (living.js).
  goes(day) {
    this.life.advance(day);
    this.turned = true;
  }
  advance() {
    this.g.living.advance(this.g.date());
    this.days.clear();
    this.#ground();
  }
  // Nobody has cleared the plots that are still to be had. True: the ground has to be drawn again somewhere near.
  #ground() {
    let near = null;
    for (const o of sites) {
      const A = this.life.s.at[o.id],
        gone = o.plots.map(
          p => !p.hall && A.you?.i !== p.i && !A.empty?.[p.i] && !A.homes.some(h => h.i === p.i),
        );
      if (o.gone && gone.every((v, i) => v === o.gone[i])) continue;
      if (o.gone && D(o, this.eye) < 900) near = o;
      o.gone = gone;
    }
    if (near) this.g.redraw([near]);
  }
  amount(v) {
    const r = (this.garden.reach = (TOUCH ? 38 : 50) + 35 * v);
    this.garden.mat.uniforms.uReachG.value = r;
  }

  // ------------------------------------------------------------------ what stands there
  tend(dt, all) {
    if ((this.looking -= dt) > 0 && !all) return;
    this.looking = 0.35;
    const { eye, shown, homes, life, g } = this,
      day = life.s.day;
    let left = all ? 99 : 1;
    this.near = sites.filter(o => D(o, eye) < SEEN + 60).sort((a, b) => D(a, eye) - D(b, eye));
    this.#grazed();
    const keep = new Set(),
      put = (id, at, yaw, sig, make, reach, green) => {
        keep.add(id);
        if (shown.get(id) === sig || left < 1) return;
        left--;
        shown.set(id, sig);
        const y = g.sample(at.x, at.z);
        const b = make(y);
        homes.thing(id, { x: at.x, y, z: at.z, yaw }, b.b ?? b, { reach, green: b.green });
      },
      gates = new Set();
    for (const o of this.near) {
      if (D(o, eye) > SEEN && !shown.has('green ' + o.id)) continue;
      const A = life.s.at[o.id],
        f = season(day);
      if (!A.homes.length && !A.you && !Object.keys(A.empty ?? {}).length) continue;
      put(
        'green ' + o.id,
        o,
        0,
        harvest(day) + (f > 0.68 && f < 0.88 ? 'cut' : ''),
        () => commons(o, { cut: f > 0.68 && f < 0.88, day }, g.sample),
        75,
      );
      put('work ' + o.id, o, 0, sign(o, A.homes, day), () => works(o, A.homes, day, g.sample), 60);
      // from afar it stays as it was when it was last looked at closely
      if (A.homes.some(h => h.built >= 1) && (D(o, eye) < 260 || !shown.has('linen ' + o.id))) {
        const now = g.date(),
          S = seen(this.days.place(o, Math.floor(now)), o, A.homes, Math.floor(now), now % 1);
        put('linen ' + o.id, o, 0, S.hang, () => linen(o, A.homes, S), 60);
        if (spots(o).dairy) put('dairy ' + o.id, o, 0, S.milk, () => milkhouse(o, S), 40);
      } else for (const k of ['linen ', 'dairy ']) if (shown.has(k + o.id)) keep.add(k + o.id);
      for (const p of o.plots) {
        const h = p.hall
          ? { built: 1 }
          : A.you?.i === p.i
            ? { ...A.you, you: true }
            : (A.homes.find(h => h.i === p.i) ??
              (A.empty?.[p.i] && { ...A.empty[p.i], built: 1, gone: Math.round(7 * life.fell(A, p.i)) / 7 }));
        if (!h) continue; // prettier-ignore
        const n = h.store ? Object.values(h.store).reduce((a, v) => a + v, 0) : 0,
          sig = [
            Math.floor(h.built * 9),
            h.has?.join('') ?? '',
            n > 12 ? 2 : +(n > 0),
            !!h.you,
            h.gone,
          ].join();
        put(`${o.id}/${p.i}`, p, p.yaw, sig, y => homestead(p, { ...h, day, few: o.estate && !h.you ? 3 : undefined }, (u, v) => g.sample(...turn(p, u, v)) - y, b => this.#left(o, p, h, day, y, b)), 15); // prettier-ignore
      }
      this.#bounds(o, A, day, put, gates);
    }
    for (const id of this.gates.all.keys()) if (!gates.has(id)) this.gates.drop(id);
    for (const id of shown.keys())
      if (!keep.has(id)) {
        homes.drop(id);
        this.left.drop(id);
        shown.delete(id);
      }
    this.#plants();
  }
  // What stands round one house: what the family has there, and what those before them left. h: as the family is, or the traveller.
  #left(o, p, h, day, y, b) {
    const { g } = this,
      id = `${o.id}/${p.i}`,
      u = n => hash(Math.floor(p.seed * 9973), n, 2111),
      line = grown(o).crofts[p.i]?.line,
      S = spots(o).plots[p.i],
      Y = Object.values(yards(o).crofts[p.i] ?? {}).filter(q => q?.x !== undefined),
      // where somebody stands to work, and what is built there already
      kept = [
        ...['yard', 'quern', 'wash', 'churn', 'pen', 'milk'].map(k => [...S[k].slice(0, 2), 0.6]),
        [...S.back, 0.6],
        ...S.into.map(q => [...q, 0.6]),
        ...['barn', 'shed', 'coop', 'bees', 'dung', 'rick'].filter(k => S[k]).map(k => [...S[k].slice(0, 2), 0.7]), // prettier-ignore
        ...Y.map(q => [q.x, q.z, q.r + 0.2]),
      ],
      clear = ([X, Z], r) => kept.every(q => Math.hypot(X - q[0], Z - q[1]) > q[2] + r),
      has = h.has ?? [],
      free = (x, z, r) =>
        !BEDS.some(q => Math.abs(x - q.x) < q.w / 2 + r + 0.2 && Math.abs(z - q.z) < q.d / 2 + r + 0.2) &&
        (Math.abs(x - PEN.x) > PEN.w / 2 + r + 0.3 || Math.abs(z - PEN.z) > PEN.d / 2 + r + 0.3) &&
        !((p.hall || has.includes('cart')) && Math.hypot(x - p.w / 2 - 2.2, z + 2) < r + 2.2) &&
        !(has.includes('plough') && Math.hypot(x - p.w / 2 - 1.6, z - 1.4) < r + 1.1) &&
        !(has.includes('loom') && Math.abs(z - 3.6) < r + 0.3 && x < -p.w / 2 + 1.2 + r) &&
        !(p.hall && z > 3 && z < 7 && Math.abs(x) < p.w / 2 + 1) &&
        !(z < -p.d / 2 && x > p.w / 2 - 1.8 && z > -p.d / 2 - 1.2) && // baskets, when the store is full
        clear(turn(p, x, z), r) &&
        (!line || away(line, ...turn(p, x, z)) > r + 0.4),
      old = h.since > 0 ? (day - h.since) / YEAR : 14 + 60 * u(1);
    this.left.drop(id);
    this.left.house(b, { ...p, x: 0, z: 0, yaw: 0 }, (x, z) => g.sample(...turn(p, x, z)) - y, { id, x: p.x, y, z: p.z, yaw: p.yaw }, {
      i: p.i,
      seed: hash(Math.floor(p.seed * 1e6), Math.floor(g.st.seed ?? 1), 2112),
      age: old,
      now: h.you ? { trade: 'labourer', means: 0.2, heads: 1, women: 0, years: old } : p.hall ? { trade: 'farmer', means: 0.9, heads: 4, women: 1, years: old } : { trade: 'farmer', means: kindly(p, h), ...folk(h.folk ?? [], q => this.life.age(q)), years: h.since > 0 ? old : old * u(2) }, // prettier-ignore
      local: ['farmer', 'farmer', 'shepherd', 'labourer', 'carter', 'woodcutter'],
      free,
      door: Math.max(-0.5, Math.min(0.5, p.seed - 0.5)) * p.w * 0.35,
    }); // prettier-ignore
  }
  // The walls and hedges round every garden somebody lives in, round the pastures and the fields, with their gates; and what stands in the yards.
  #bounds(o, A, day, put, gates) {
    if (D(o, this.eye) > SEEN) return;
    const { g } = this,
      home = i => (o.plots[i].hall ? { built: 1 } : A.you?.i === i ? A.you : A.homes.find(h => h.i === i)),
      alive = id => (/^[cf]/.test(id) ? A.homes.length > 0 : !!home(+id)),
      G = grown(o),
      hay = harvest(day),
      ids = [...o.plots.map(p => String(p.i)), ...G.closes.map((c, i) => 'c' + i), ...G.fields.map((f, i) => 'f' + i)]; // prettier-ignore
    for (const id of ids) {
      const own = kept(o, id, alive);
      if (!own.length) continue;
      const c = cell(o, id),
        i = +id.replace(/\D/, ''),
        at = (c.mid ??= middle(c.line)),
        h = /^[cf]/.test(id) ? null : home(i),
        how = { years: 0.45 + 0.5 * hash(o.k, i, 1645), means: h ? kindly(o.plots[i], h) : o.estate ? 0.8 : 0.4, alive }, // prettier-ignore
        frame = y => (x, z) => g.sample(at.x + x, at.z + z) - y;
      put(`${o.id}|${id}`, at, 0, own.map(p => p.seed.toFixed(3)).join() + +alive(id) + how.means.toFixed(1), y => { // prettier-ignore
        const { b, greens } = walls(o, id, at, frame(y), how);
        return { b, green: greens.length ? merge(greens) : null };
      }, at.r); // prettier-ignore
      if (id[0] === 'c') put(`${o.id}|in ${id}`, at, 0, '', y => pasture(o, i, at, frame(y)), at.r); // prettier-ignore
      if (h && (h.built ?? 1) >= 1 && !h.you) {
        const p = o.plots[i],
          l = Object.entries(has(o, i, h)).map(e => +e[1]);
        put(`${o.id}|yard ${id}`, { x: p.x, z: p.z }, 0, l.join('') + hay[0], y => buildings(o, i, h, (x, z) => g.sample(p.x + x, p.z + z) - y, { seed: p.seed, years: how.years, means: how.means }, day), 26); // prettier-ignore
      }
      if (c.gate && alive(id) && hung(o, id) && D(c.gate, this.eye) < 130) {
        const key = o.id + '|' + id;
        gates.add(key);
        this.gates.set(key, { ...c.gate, y: g.sample(c.gate.x, c.gate.z) }, { seed: hash(o.k, i, 1646), years: how.years }); // prettier-ignore
      }
    }
  }
  // The pastures of the hamlets near by, for whoever keeps the animals: see homesteads/bounds.js. Only where people live who have any.
  closes(r = 260) {
    return (this.near ?? [])
      .filter(o => D(o, this.eye) < r && this.life.s.at[o.id].homes.length)
      .flatMap(
        o => (yards(o), grown(o).closes.map(c => Object.assign(c, { name: this.life.s.at[o.id].name }))),
      );
  }
  // Where the beasts keep the grass short: the nearest pastures (base/glsl-green.js).
  #grazed() {
    const l = this.closes(160).sort((a, b) => D(a, this.eye) - D(b, this.eye));
    this.g.stage.U.uGrazed.value.forEach((v, i) => (l[i] ? v.set(l[i].x, l[i].z, l[i].r) : v.set(0, 0, 0)));
  }
  #plants() {
    const beds = [];
    for (const o of this.near) {
      if (D(o, this.eye) > 160) break;
      for (const { h, p } of this.#gardens(o))
        h.beds.forEach((b, i) => {
          if (b.c) beds.push({ id: `${o.k}/${p.i}/${i}`, ...bedAt(p, i, turn), crop: b.c, grown: b.g, old: b.g >= 1 && (b.old ?? 0) > CROPS[b.c].keeps * 0.6 && !CROPS[b.c].again, high: HEAP }); // prettier-ignore
        });
    }
    this.garden.show(beds);
  }
  #gardens(o) {
    const A = this.life.s.at[o.id],
      l = A.homes.map(h => ({ h, p: o.plots[h.i] }));
    if (A.you) l.push({ h: A.you, p: o.plots[A.you.i], you: true });
    return l;
  }
  around(x, z, r) {
    return this.homes.around(x, z, r);
  }
  update(dt, { day, playing }) {
    const { life, crops, eye } = this;
    if (this.turned) {
      this.turned = false;
      this.#ground();
      const { trade } = this.roads;
      this.sky.rain = trade.s.sky < 0.6 ? 0.4 : 1;
      for (const o of sites) this.places[o.id].folk = life.s.at[o.id].homes.length ? 'free' : null;
    }
    if ((this.asking = (this.asking ?? 0) - dt) < 0) {
      this.asking = 40;
      this.#lords();
    }
    crops.update(day);
    this.world.s.hour = day * 24;
    this.people.update(dt, day, this.g.st, playing);
    if (playing) this.minds.shy(dt);
    this.gates.update(dt, [this.g.st, ...this.people.list.filter(q => q.world === this.world && !q.dead)]);
    const part = day % 1,
      fires = part > 0.6 && part < 0.93 ? (this.near ?? []).slice(0, 3).filter(o => D(o, eye) < 400 && this.places[o.id].folk) : []; // prettier-ignore
    for (const o of fires) o.fire ??= { x: o.x, y: this.g.sample(o.x, o.z), z: o.z };
    this.homes.update(dt, day, [], fires.map(o => o.fire), { x: 0.5, y: 0.2 }); // prettier-ignore
  }
  // The richest house of a town that has people of its own holds the land there: whoever that is this year.
  #lords() {
    const { village } = this.g;
    if (!village?.ready || !village.richest) return;
    for (const o of sites) {
      const r = o.estate && village.richest(o.node.to);
      if (r) this.life.s.at[o.id].lord = { id: r.id, name: r.name, line: null };
    }
  }
  // From the ridges of the nearest houses, thickest when they cook.
  #smoke() {
    const t = this.stage.U.uTime.value,
      part = this.g.date() % 1,
      l = this.hearths ?? [];
    for (const p of this.homes.puffs) {
      const e = l[Math.floor(p.i / 5)];
      if (!e) {
        p.thick = 0;
        p.y = -999;
        continue;
      }
      const u = (t * 0.045 + (p.i % 5) / 5) % 1;
      p.x = e.x + 9 * u * u + 0.4 * Math.sin(p.i * 2 + u * 5);
      p.z = e.z + 4 * u * u;
      p.y = e.y + u * 10;
      p.w = 0.4 + u * 2.8;
      p.h = 0.5 + u * 2.3;
      p.thick = (part > 0.24 && part < 0.36 ? 0.45 : part > 0.55 && part < 0.8 ? 0.5 : 0.2) * smooth(0, 0.1, u) * (1 - u); // prettier-ignore
    }
  }

  // ------------------------------------------------------------------ who is about
  // Somebody as People wants them. They are made anew each time the game is opened; what lasts is in life.js.
  #body(o, h, who) {
    let p = this.folk.get(who.id);
    if (!p) {
      const r = q => hash(who.id, q, 1671);
      p = { id: who.id, name: who.name, sex: who.sex, job: 'farmer', home: null, health: 1, bold: 0.15 + 0.6 * r(1), grudge: {}, parents: [], r: r(2) }; // prettier-ignore
      this.folk.set(who.id, p);
      if (this.folk.size > 500) this.folk.clear();
    }
    p.at = { o, h, who };
    p.folk = this.roads.trade.s.nodes[o.id].side;
    p.born = -this.life.age(who);
    p.hues = who.hues;
    p.house = h.folk[0]?.id ?? who.id;
    p.rank = h.has.includes('clothes') ? 0.7 : 0.3;
    const l = h.has.includes('clothes') ? FINE : PLAIN;
    p.dye = l[Math.floor(p.r * l.length)];
    return p;
  }
  // The same for whoever asks from outside (artists.js), or null if that family is not from round here.
  person(h, who) {
    const o = (this.near ?? []).find(o => this.life.s.at[o.id]?.homes.includes(h));
    return o ? this.#body(o, h, who) : null;
  }
  #show(add, day) {
    const { eye, life } = this,
      hearths = [];
    this.oxen = [];
    this.asked = [];
    this.yoked ??= this.g.yard?.teams.push(() => this.oxen);
    this.called ??= this.g.yard?.farm.asks.push(() => this.asked);
    for (const o of this.near ?? []) {
      const d = D(o, eye);
      for (const h of life.s.at[o.id].homes) {
        if (h.built >= 1 && hearths.length < 6) {
          const p = o.plots[h.i];
          hearths.push({
            x: p.x,
            y: this.g.sample(p.x, p.z) + p.h + p.d * (0.52 + 0.12 * p.seed) + 0.2,
            z: p.z,
          });
        }
        if (d > 330 && !life.sells(h, day)) continue;
        const seller = life.sells(h, day) && this.days.seller(h);
        for (const who of h.folk) {
          if (life.age(who) < 3 || (d > 330 && who !== seller) || who.id === h.mine?.who) continue;
          const at = this.days.where(o, h, who, day);
          if (at) add(this.world, this.#body(o, h, who), { ...at, doing: at.market ? 'market' : 'farm' });
          for (const q of [at?.beast, at?.hens]) if (q) this.asked.push(q);
          // two oxen before the plough
          at?.team?.forEach((q, i) => this.oxen.push({ id: `ox ${who.id} ${i}`, kind: 'ox', ...q }));
        }
      }
    }
    // whoever has gone to market is there, however far off their own house is
    for (const o of sites) {
      if (this.near?.includes(o) || D(o, eye) > 1100) continue;
      for (const h of life.s.at[o.id].homes) {
        const who = life.sells(h, day) && this.days.seller(h),
          at = who && this.days.where(o, h, who, day);
        if (at?.market) add(this.world, this.#body(o, h, who), { ...at, doing: 'market' });
      }
    }
    this.hearths = hearths;
  }
  // Behind the door that is open: the family at their table, at the fire or asleep.
  #within(add, day) {
    const now = this.g.indoors?.now,
      t = day * this.secs,
      dt = Math.max(0, Math.min(0.2, t - (this.saw ?? t)));
    this.saw = t;
    if (!now) return;
    const [id, i] = now.h.id.split('/'),
      o = this.near?.find(o => String(o.id) === id),
      h = o && this.life.s.at[o.id].homes.find(h => h.i === +i);
    if (!h) return;
    const who = new Map(
        h.folk.filter(q => this.life.age(q) >= 3 && q.id !== h.mine?.who).map(q => [q.id, q]),
      ),
      l = [...who.values()].flatMap(q => {
        const at = this.days.inside(o, h, q, day);
        return at ? [{ id: q.id, at: at.act, secs: (day - Math.floor(day) - at.since) * this.secs }] : [];
      });
    for (const { id, ...at } of this.inside.update(now, dt, l)) add(this.world, this.#body(o, h, who.get(id)), { ...at, exact: true, gear: GEAR.none, doing: 'farm' }); // prettier-ignore
  }
  #struck(p, hurt) {
    const { o, h, who } = p.at,
      { trade } = this.roads,
      N = trade.s.nodes[o.id];
    p.health -= hurt;
    this.world.wrong(p.folk, -0.25);
    bearing.of?.wicked(p.health < 0.05 ? 0.2 : 0.05);
    h.regard = Math.min(h.regard, -0.6);
    this.minds.struck(p, hurt, p.health <= 0.05, o.id);
    if (p.health > 0.05) return false;
    N.folk = Math.max(0, N.folk - 1);
    this.life.killed(o, who.id);
    this.folk.delete(who.id);
    const day = Math.floor(this.g.date()),
      e = this.g.ledger.note('killed', day, o.x, o.z, { by: 'you', to: o.id, name: who.name, w: 2 });
    p.dead = this.g.date();
    trade.crime(p.folk, 'you', o.x, o.z, 1.4, {}, e);
    if (N.folk > 0) trade.want(p.folk, 'you', 1.4, o.x, o.z);
    return true;
  }

  // ------------------------------------------------------------------ what the traveller can do there
  hands(st) {
    const out = this.left.hands(st, this.g.hint),
      { life, g } = this,
      day = life.s.day;
    for (const q of this.people.list) {
      const d = D(q, st);
      if (d < 2.4 && !q.dead && !q.fray && !this.people.fray.has(q.id)) out.push({ d: d * 0.8 + (this.life.age(q.p.at.who) < 13 ? 0.7 : 0), // somebody grown, if there is one
          label: `Talk to ${q.p.name}`, stay: true, act: () => this.talk(q.p) }); // prettier-ignore
    }
    this.#takes(st, out);
    for (const o of this.near ?? []) {
      if (D(o, st) > 80) break;
      const { job } = life.s;
      for (const { h, p, you } of this.#gardens(o)) {
        const [x, z] = inside(o, p, st.x, st.z);
        if (Math.abs(x) > 9 || z < -5 || z > 13) continue;
        h.beds.forEach((b, i) => {
          const B = BEDS[i],
            d = 0.7 + Math.max(0, Math.abs(x - B.x) - B.w / 2) + Math.max(0, Math.abs(z - B.z) - B.d / 2);
          if (d > 1.6) return;
          const act = h.mine
            ? this.#own(h, b)
            : this.#bed(o, h, b, you, job?.site === o.id && job.i === h.i && job);
          if (act) out.push({ d, ...act });
        });
        if (you && h.built < 1 && Math.abs(x) < p.w / 2 + 2 && Math.abs(z) < p.d / 2 + 2)
          out.push({ d: 1.5, stay: true, label: st.bag.wood >= 1 ? `Build with your wood (${h.wood} of ${HOUSE})` : `A house takes ${HOUSE} wood`, act: () => { // prettier-ignore
            if (st.bag.wood < 1) return g.hint('Fell a tree, and bring the wood here.', 4);
            st.bag.wood--;
            h.wood++;
            h.built = Math.min(1, h.wood / HOUSE);
            g.one.play('hammering', { arms: true });
            g.sound.thud(0.3);
            this.looking = 0;
            if (h.built >= 1) g.hint('It has a roof, and it is yours for as long as the plot is.', 6);
          } }); // prettier-ignore
      }
      const { dairy } = spots(o),
        shelf = dairy && stand(dairy, [0, 0.4]),
        k = shelf ? Math.hypot(shelf[0] - st.x, shelf[1] - st.z) : 9,
        whose = k < 2.3 && life.s.at[o.id].homes.filter(h => ripe(h, day)).sort((a, b) => ripe(b, day) - ripe(a, day))[0]; // prettier-ignore
      if (whose) out.push({ d: k * 0.7, label: whose.mine ? 'Take one of your cheeses' : 'Take a cheese', act: () => {
        take(whose, day);
        this.looking = 0;
        g.one.play('pick-up', {});
        this.#cheese(1);
        if (!whose.mine) this.#stolen(o, whose, { what: 'cheese', n: 1 }, this.#watched());
      } }); // prettier-ignore
      if (job?.site === o.id && job.field && job.n < job.want) {
        const at = f => within(f, st.x - o.x - f.x, st.z - o.z - f.z),
          f = o.fields.find(f => depth(f, ...at(f)) > 0),
          a = f && at(f)[0],
          k = f && LABEL[standing(o, f, day).find(q => Math.abs(q.u - a) <= q.wide / 2)?.work];
        if (k && (!job.at || Math.hypot(job.at[0] - st.x, job.at[1] - st.z) > 2.2))
          out.push({ d: 2.2, label: `${k[0]} (${job.n} of ${job.want})`, stay: true, act: () => {
            job.at = [st.x, st.z];
            g.one.play(k[1], {});
            this.#did(job);
          } }); // prettier-ignore
      }
    }
    return out;
  }
  // A bed behind one's own house: what is picked goes on the shelf, as it does when one of the others does it.
  #own(h, b) {
    if (!b.c) return this.#bed(null, h, b, true);
    if (b.g >= 1)
      return {
        label: `Pick the ${b.c}`,
        act: () => {
          const got = pick(b);
          this.g.one.play('pick-up', {});
          this.looking = 0;
          h.store[got.what] = (h.store[got.what] ?? 0) + got.n;
          this.g.hint(`${named(got.what, got.n)}, for the house.`, 4);
        },
      };
    return b.w
      ? null
      : {
          label: `Weed and water the ${b.c}`,
          stay: true,
          act: () => ((b.w = 1), this.g.one.play('fixing-kneeling', {})),
        };
  }
  // What stands in the pen of a house, in words.
  keeps(o, h) {
    const n = {};
    for (const k of [...kinds(penOf(o, h)), ...(h.mine?.beasts ?? [])]) n[k] = (n[k] ?? 0) + 1;
    return list(
      Object.entries(n).map(([k, m]) =>
        m === 1 ? `one ${k}` : `${m} ${k === 'sheep' ? k : k === 'ox' ? 'oxen' : k + 's'}`,
      ),
    );
  }
  // A page about one's own house, when there is nobody in it to talk to.
  about(lines) {
    this.#open('Your house', lines);
  }
  // Somebody with nothing to hold them, before a house where nobody lives.
  #takes(st, out) {
    const { g, life } = this;
    if (!g.life?.free) return;
    for (const o of this.near ?? []) {
      if (D(o, st) > 80) break;
      const f = life.freeAt(o),
        p = f && o.plots[f.i];
      if (!f?.built || Math.hypot(p.x - st.x, p.z - st.z) > p.d / 2 + 4) continue;
      out.push({ d: 2, stay: true, label: `Look at the ${f.line ? f.line + 's’' : 'empty'} house`, act: () => this.#open('An empty house', () => this.#offers(o, f)) }); // prettier-ignore
    }
  }
  #offers(o, f) {
    return [
      { text: `The ${f.line}s lived here. ${f.built > 0.9 ? 'The roof is sound.' : 'The roof wants mending, and that will take some days.'}`, small: `Two strips or so go with it, a garden, and the dues four times a year.${this.roads.trade.s.nodes[o.id].burnt ? ' There has been a fire here.' : ''}` }, // prettier-ignore
      { act: ['Take it over, and live here', () => this.settle(o)] },
      { text: '', small: 'You would be a farmer, and it would be your own. Seed can be bought in town.' },
    ];
  }
  settle(o) {
    const { g } = this;
    if (!g.life.takes(Farmer.settles(g, o))) return g.hint('Somebody has just come who wants it too.', 5);
    this.#ground();
    this.looking = 0;
    g.shell.play();
    g.hint(`You live here now, near ${this.roads.name1(o.node.to)}. The strips out there are waiting for somebody.`, 8); // prettier-ignore
  }
  #did(job) {
    job.n++;
    if (job.n >= job.want) this.g.hint(`That is enough. ${job.who} will want to pay you.`, 6);
  }
  #bed(o, h, b, you, job) {
    const { g } = this,
      { st } = g,
      bag = (st.bag.goods ??= {}),
      ripe = b.c && b.g >= 1;
    if (you && !b.c)
      return {
        label: 'Sow this bed',
        stay: true,
        act: () => this.#open('What to sow', () => this.#sowing(b)),
      };
    if (ripe)
      return {
        label: you || job ? `Pick the ${b.c}` : `Take the ${b.c}`,
        act: () => {
          const got = pick(b);
          g.one.play('pick-up', {});
          this.looking = 0;
          if (job) {
            h.store[got.what] = (h.store[got.what] ?? 0) + got.n;
            this.#did(job);
            return g.hint(`${named(got.what, got.n)}, for the ${h.line}s.`, 4);
          }
          bag[got.what] = (bag[got.what] ?? 0) + got.n;
          if (you) return g.hint(`You have picked ${named(got.what, got.n)}.`, 5);
          this.#stolen(o, h, got, this.#watched());
        },
      };
    if (b.c && (you || job) && !b.w)
      return {
        label: `Weed and water the ${b.c}`,
        stay: true,
        act: () => {
          b.w = 1;
          g.one.play('fixing-kneeling', {});
          if (job) this.#did(job);
          else g.hint(`${CROPS[b.c].days * (1 - b.g) > 1.5 ? `About ${Math.ceil((1 - b.g) * CROPS[b.c].days)} days yet, sooner if you water them.` : 'Nearly there.'}`, 4); // prettier-ignore
        },
      };
    return null;
  }
  #watched() {
    return this.people.list.some(q => !q.dead && q.world === this.world && D(q, this.g.st) < 22);
  }
  // Into the pack, as what it is where the game keeps goods apart, and as food where it does not.
  #cheese(n) {
    if (this.g.needs) this.g.needs.add('cheese', n);
    else this.g.st.bag.food += 3 * n;
  }
  // One rule for whoever takes what somebody else has grown: it is only known if it was seen, but they can count.
  #stolen(o, h, { what, n }, seen) {
    const { g } = this;
    h.regard = Math.max(-1, h.regard - (seen ? 0.5 : 0.12));
    if (seen) {
      for (const q of this.life.s.at[o.id].homes) if (q !== h) q.regard = Math.max(-1, q.regard - 0.15);
      this.world.wrong(this.roads.trade.s.nodes[o.id].side, -0.06);
      bearing.of?.wicked(0.03);
      g.ledger.note('stole crops', this.life.s.day, o.x, o.z, {
        by: 'you',
        to: o.id,
        name: `the ${h.line}s`,
        what,
        w: 1,
      });
    }
    const it = what === 'cheese' ? GOODS.cheese.one : named(what, n);
    g.hint(`${it[0].toUpperCase()}${it.slice(1)}. ${seen ? 'Somebody saw you.' : 'Nobody saw you, but they will miss them.'}`, 6); // prettier-ignore
  }
  #sowing(b) {
    const { st } = this.g,
      day = this.life.s.day,
      o = this.on;
    return Object.keys(CROPS).flatMap(c => {
      const C = CROPS[c],
        f = season(day),
        now = f >= C.sow[0] && f <= C.sow[1] && !(o?.dry && !C.dry);
      return now
        ? [
            { act: [`${c[0].toUpperCase()}${c.slice(1)}${st.bag.coin >= 1 ? ', 1 coin for seed' : ''}`, () => {
              if (st.bag.coin >= 1) st.bag.coin--;
              Object.assign(b, { c, g: 0, old: 0 });
              this.looking = 0;
              this.g.shell.play();
              this.g.one.play('farm-plantseed', {});
            }] },
            { text: '', small: `About ${C.days} days. A bed gives ${named(c, C.gives)}${C.again ? ', and then more every week or two' : ''}, worth ${C.coin * C.gives} coin.` },
          ]
        : [];
    }).concat(season(day) > 0.7 ? [{ text: 'It is too late in the year to sow anything.' }] : []); // prettier-ignore
  }
  #open(title, lines, leaf = this.leaf) {
    this.title = title;
    this.page = lines;
    this.on = this.near[0];
    this.g.shell.aside(leaf);
  }
  talk(p) {
    this.reply = null;
    this.#open(p.name, () => this.#talking(p), this.chat);
  }
  #talking(p) {
    const { o, h, who } = p.at,
      { life, said, g } = this,
      { st } = g,
      A = life.s.at[o.id],
      bag = (st.bag.goods ??= {}),
      day = Math.floor(life.s.day),
      l = [
        {
          text: this.reply ?? this.minds.says(p, day) ?? said.hail(o, h, who),
          small: said.who(o, h, who),
          mark: h.regard,
        },
      ],
      again = text => {
        this.reply = text;
        this.chat.start();
      },
      act = (label, f) => l.push({ act: [label, f] }),
      young = life.age(who) < 12,
      { job } = life.s;
    if (h.mine && g.life.now?.h === h) return g.life.now.page(who, again);
    if (h.regard < -0.35) {
      if (st.bag.coin >= 6) act('Give 6 coin for what was taken', () => {
        st.bag.coin -= 6;
        h.coin += 6;
        h.regard += 0.35;
        again('Well. That is more than I expected from you.');
      }); // prettier-ignore
      return l;
    }
    if (job && job.site === o.id && job.i === h.i && job.n >= job.want)
      act('The work is done', () => {
        delete life.s.job;
        for (const q of o.estate ? A.homes : [h]) q.regard = Math.min(1, q.regard + (q === h ? 0.2 : 0.08));
        const from = o.estate ? A.purse : h.coin,
          pay = Math.min(6, Math.floor(from));
        if (pay >= 3) {
          if (o.estate) A.purse -= pay;
          else h.coin -= pay;
          st.bag.coin += pay;
          return again(`So it is. ${many(pay, 'coin')}, and thank you.${o.estate ? ` It comes out of ${said.lord(A)}’s chest, not mine.` : ''}`); // prettier-ignore
        }
        const c = Object.keys(h.store).sort((x, y) => h.store[y] - h.store[x])[0],
          n = c ? life.take(`${o.id}/${h.i}`, c, 6) : 0;
        if (n) bag[c] = (bag[c] ?? 0) + n;
        else st.bag.food += 2;
        again(`We have no coin to give you. Take ${n ? named(c, n) : 'bread for two days'}, please.`);
      });
    if (!young && h.built >= 1) {
      const sale = Object.keys(h.store).map(c => ({ c, n: Math.min(6, life.spare(h, c)) })).filter(x => x.n > 0); // prettier-ignore
      const cheeses = ripe(h, life.s.day) > 1,
        cost = GOODS.cheese.coin - (h.regard > 0.3 ? 1 : 0);
      if (sale.length || cheeses) l.push({ head: 'For sale' });
      if (cheeses && st.bag.coin >= cost)
        act(`Buy a cheese, ${cost} coin`, () => {
          const made = life.s.day - h.cheese[0];
          take(h, life.s.day);
          h.coin += cost;
          st.bag.coin -= cost;
          this.#cheese(1);
          this.looking = 0;
          again(`That one was made ${made} days ago, from our own milk. We have turned it every day since.`);
        });
      else if (cheeses) l.push({ text: `A cheese, ${cost} coin.` });
      for (const { c, n } of sale) {
        const k = Math.max(1, Math.ceil(n * CROPS[c].coin * (h.regard > 0.3 ? 0.7 : 1)));
        if (st.bag.coin >= k)
          act(`Buy ${named(c, n)}, ${k} coin`, () => {
            life.take(`${o.id}/${h.i}`, c, n);
            h.coin += k;
            st.bag.coin -= k;
            bag[c] = (bag[c] ?? 0) + n;
            again('They were in the ground this morning.');
          });
        else l.push({ text: `${named(c, n)}, ${k} coin.` });
      }
      l.push({ head: 'Work' });
      if (!job || job.day < life.s.day)
        act('Ask if there is work', () => {
          const beds = h.beds.filter(b => b.c && (b.g >= 1 || !b.w)).length,
            field = !beds || o.estate;
          if (field && !o.fields.some(f => standing(o, f, life.s.day).some(q => q.work && q.work !== 'glean'))) return again('There is nothing to do out there just now. Come back in a week or two.'); // prettier-ignore
          life.s.job = {
            site: o.id,
            i: h.i,
            who: who.name,
            n: 0,
            want: field ? 6 : Math.min(4, beds),
            field,
            day: life.s.day,
          };
          again(field ? `There is work. ${o.estate ? `The big fields, out there: ${said.lord(A)} pays by the day.` : 'Our strip, out there. You will see the others.'} Do six stretches of it and come back to me.` : `Look behind the house. Pick what is ripe and weed the rest, ${many(life.s.job.want, 'bed')}, and come back to me.`); // prettier-ignore
        });
      else if (job.n < job.want)
        l.push({ text: `You are working for ${job.who}: ${job.n} of ${job.want} done.` });
      if (st.bag.food >= 1 && h.thin > 0.3)
        act(`Give them some of your food (you have ${Math.floor(st.bag.food)})`, () => {
          st.bag.food--;
          h.thin = Math.max(0, h.thin - 0.4);
          h.regard = Math.min(1, h.regard + 0.15);
          again('You did not have to do that. Thank you.');
        });
      const free = !A.you && !o.estate && o.plots.some(q => !q.hall && !A.homes.some(k => k.i === q.i));
      if (free) {
        l.push({ head: 'Ground of your own' });
        if (st.bag.coin >= RENT)
          act(`Take the empty plot for a year, ${RENT} coin`, () => {
            const you = life.rent(o);
            if (!you) return again('Somebody else has just asked for it.');
            st.bag.coin -= RENT;
            h.coin += RENT;
            this.#ground();
            this.looking = 0;
            again('Then it is yours until this day next year. We will dig the beds over for you. The seed you bring yourself.');
          });
        else l.push({ text: `There is a plot nobody has. ${RENT} coin for the year, and you dig it yourself.` });
        if (g.life.free) act('Ask to take it over for good, and live here', () => this.settle(o));
      } else if (A.you) l.push({ head: 'Ground of your own' }, { text: `You have the plot here for another ${many(A.you.till - life.s.day, 'day')}. A house on it takes ${HOUSE} wood.` }); // prettier-ignore
    }
    if (young) return l;
    l.push({ head: 'The garden' }, { text: said.garden(o, h) }, { head: 'The house' }, { text: said.house(o, h).join(' ') }, { head: 'The place' }, { text: said.place(o) }); // prettier-ignore
    if (o.estate) l.push({ text: said.hall(o) });
    return l;
  }
  loads() {
    return goods(this.g.st.bag.goods ?? {});
  }
  notes() {
    const l = [],
      { job } = this.life.s;
    if (job && job.day >= this.life.s.day - 1) l.push(job.n < job.want ? `You are working for ${job.who} near ${this.roads.name1(this.life.site[job.site].node.to)}: ${job.n} of ${job.want} done.` : `${job.who} near ${this.roads.name1(this.life.site[job.site].node.to)} owes you for your work.`); // prettier-ignore
    for (const o of sites) {
      const { you } = this.life.s.at[o.id];
      if (!you) continue;
      const c = [...new Set(you.beds.filter(b => b.c).map(b => b.c))],
        ripe = [...new Set(you.beds.filter(b => b.c && b.g >= 1).map(b => b.c))];
      l.push(`You have a plot near ${this.roads.name1(o.node.to)}. ${ripe.length ? `The ${list(ripe)} can be picked.` : c.length ? `You have sown ${list(c)}.` : 'Nothing is sown.'}`); // prettier-ignore
    }
    return l;
  }
  // The plot the traveller has, and hamlets that have a name: for the map.
  marks() {
    return sites.flatMap(o => {
      const { you, name } = this.life.s.at[o.id],
        p = you && o.plots[you.i];
      return [
        ...(name ? [{ x: o.x, z: o.z, name, mark: 'farm' }] : []),
        ...(p ? [{ x: p.x, z: p.z, name: 'Your plot', mark: 'home' }] : []),
      ];
    });
  }

  // ------------------------------------------------------------------ for the other parts of the game
  // Homesteads with some of it to spare, the nearest first: { id, name, x, z, n, cost }. cost: coin for one.
  has(what, near) {
    return CROPS[what] ? this.life.has(what, near) : [];
  }
  take(id, what, n) {
    return this.life.take(id, what, n);
  }
  give(id, what, n) {
    return this.life.give(id, what, n);
  }
  // The pens there are, for whoever keeps animals in them: { id, name, x, z, yaw, w, d }.
  pens() {
    return sites.flatMap(o =>
      this.life.s.at[o.id].homes
        .filter(h => h.built >= 1)
        .map(h => {
          const p = o.plots[h.i],
            [x, z] = turn(p, PEN.x, PEN.z);
          return { id: `${o.id}/${h.i}`, name: `the ${h.line}s`, x, z, yaw: p.yaw, w: PEN.w, d: PEN.d, ...(h.mine?.beasts.length && { keeps: [...kinds(penOf(o, h)), ...h.mine.beasts] }) }; // prettier-ignore
        }),
    );
  }
}
