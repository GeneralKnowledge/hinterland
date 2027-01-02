// Joins one street of a city (rules.js) to the city it is in (../city.js): gives its people bodies, says where each of them is this moment, tells the rules
// what the traveller does, and offers what the traveller can do there. Nothing is kept here but what is drawn.
import { GEAR, WEAR } from 'base/crowd.js';
import { smooth, lerp, hash } from 'base/random.js';
import { wet } from 'base/climate.js';
import { AtHome } from 'base/athome.js';
import { swerves } from '../haulage.js';
import { DOES } from 'base/ordinary.js';
import { carrying } from 'base/trades.js';
import { inTown } from 'base/clothes.js';
import { beside } from 'base/townplan.js';
import { halfOf } from 'base/townfill.js';
import { spare } from 'base/spare.js';
import { within } from '../cities.js';
import { road } from '../residents.js';
import { ofStories, ofStreet } from '../wordof.js';
import { Street, BEGIN, RECKON, DAWN, SHUT, PENCE, VERSION } from './rules.js';
import { pack, unpack } from './pack.js';
import { Said } from './said.js';
import { Look } from './look.js';
import { Slops } from './slops.js';
import { TRADE as RED } from './bawdy.js';

const TAU = Math.PI * 2,
  FIRST = 3000, // their ids in the city begin here, far from its thousand
  REACH = 26, // metres from its middle: whoever lives on it, and in the lanes and yards beside it
  PAST = 192, // how many days they have behind them when a game begins
  MEANS = { seat: 1, key: 0.65, tenant: 0.45, hand: 0.25, doorless: 0 }, // what each rank can spend on clothes (base/clothes.js)
  key = (x, z) => Math.round(x * 100) + ',' + Math.round(z * 100),
  BARE = { gear: GEAR.none, wear: WEAR.helmet }, // a lantern wants a free hand
  many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const WHAT = { grain: 'a sack of grain', wood: 'firewood', yarn: 'a bale of yarn', leather: 'hides', clay: 'a sack of clay', tallow: 'tallow', staves: 'staves' }; // prettier-ignore

// Where in a house somebody is who is at something indoors (`room` in ordinary.js), as base/athome.js calls it.
const ROOM = { cook: 'cook', table: 'table', hearth: 'hearth', sleep: 'hearth', does: 'does' };
export class StreetLife {
  // gate: which of the city's, along: the street from it (Site.street in ../cities.js), names: what people are called
  constructor(city, { gate, along, names }) {
    Object.assign(this, { city, along, names, gate: city.site.founded[gate] });
    this.street = null;
    this.kept = null;
    this.bodies = new Map();
    this.members = [];
    this.walk = [];
    this.look = new Look(city, this);
    this.slops = new Slops(city, this);
    this.inside = new AtHome();
    this.up = new Map(); // who has been woken, and until when
    this.you = null; // has whoever is playing been about? (../thieving.js)
  }
  // Is somebody of the city's thousand one of those who live here? Then they are somebody now, and no longer a number.
  mine(m) {
    this.homes();
    // guards and rulers live where they like, and some work in the city's taverns and smithies
    return this.at.has(m.home.i) && m.job !== 'guard' && !m.role && !(m.i >= 700 && m.i < 729);
  }
  // Is that one of its doors?
  has(i) {
    this.homes();
    return this.at.has(i);
  }
  // The doors are there: the street can begin. day: the day of the whole world.
  begin(day) {
    const { city } = this,
      { st } = city.g,
      T = city.trade;
    this.set = {
      names: this.names,
      sun: +!!city.kind.sand,
      along: this.along,
      homes: this.homes(),
      secs: city.secs,
      gate: [this.gate.x, this.gate.z, Math.sin(this.gate.yaw), Math.cos(this.gate.yaw)],
      inside: (n, u) => this.gate.at(-n, u),
      hire: this.gate.at(-16, 1.5),
      store: this.#before(city.places.source('granary')),
      rest: i => this.#rest(i),
      town: n => {
        const { x, z } = city.crowd(k => hash(Math.floor(n * 1e4), k, 963));
        return [x, z];
      },
      far: (id, [, , x, z], [u, v]) => this.#far(id, x, z, u, v),
      stands: city.site.fill.gaps.map(g => [g.x, g.z, Math.max(g.wide, g.deep) / 2]),
      from: T ? T.set.nodes.filter(n => n.kind !== 'city').slice(0, 14).map(n => n.name) : ['the hills'], // prettier-ignore
      // The purse of the city; the years before the game are not its business.
      purse: {
        take: n => (T && !this.before() ? T.purses.take(city.name, n / PENCE) * PENCE : n),
        put: n => T && !this.before() && T.purses.put(city.name, n / PENCE),
      },
      lives: () => city.trade?.lives,
      // the wounds of those who live here, and who sees to them (../surgeons.js); the years before the game are not its business
      wounds: () => (city.trade && !this.before() ? city.g.surgeons?.street(city.name) : null),
      burned: l => !this.before() && city.g.surgeons?.fire(city.name, l, this.street),
      mind: id => `${city.name}:${FIRST + id}`,
      local: id => (String(id).startsWith(city.name + ':') ? +String(id).split(':')[1] - FIRST : null),
      cases: () => city.trade?.cases[city.name],
      preacher: () => (this.before() ? null : (city.trade?.court(city.side)?.dear?.lead ?? null)),
      crowd: () => (city.trade && !this.before() ? city.thousand.astray : null),
      // the court, the hall and the papers of the city (../offices.js); the years before the game are not their business
      past: () => this.before(),
      offices: () => (city.trade && !this.before() ? city.offices.gives() : null),
      you: () => !!this.you?.(),
      // the days before the game are not news any more
      news: (e, name) => city.trade && !this.before() && ofStreet(city.trade, city.name, e, name, id => `${city.name}:${FIRST + id}`), // prettier-ignore
      stories: () => (city.trade && !this.before() ? (e, name, id) => ofStories(city.trade, city.name, e, name, id) : null), // prettier-ignore
      date: now => now - 1 + BEGIN,
      name: city.name,
      road: road(() => city.trade, city.name), // where those go who leave, and come from who arrive
      // What the rest of the world does to the street.
      dear: () => (this.before() ? 0 : (city.trade?.s.nodes[city.name]?.hunger ?? 0)),
      rain: () => !this.before() && wet(city.g.living.day, st.seed).length > 0,
      // What the city's tavern, smithy and stable lack (../places.js), for those who carry.
      haul: {
        wants: () => (this.before() ? [] : city.places.wants().map(q => ({ ...q, at: this.#before(q.at), door: this.#before(q.door) }))), // prettier-ignore
        takes: id => (city.places.load(id).by = 'porter'),
        lift: id => {
          const l = city.places.load(id);
          return !!l && city.places.works.lift(l);
        },
        bring: (id, good) => {
          const l = city.places.load(id);
          if (l) city.places.works.arrive(l, good);
        },
      },
      closed: () => {
        if (this.before()) return null;
        const t = city.trade,
          R = city.books?.ruler;
        return t?.s.war && t.day - t.s.war.since < 1.2
          ? 'muster'
          : !R || (t.day - R.since < 1.5 && R.since > 1)
            ? 'mourning'
            : t?.quiet(city.name) >= 0.6
              ? ({ illness: 'sickness', mourning: 'graves' }[t.s.nodes[city.name].hush.why] ?? null)
              : null;
      },
    };
    const state = this.kept;
    this.kept = null;
    this.born = Math.floor(st.era || day);
    if (city.quarter) city.quarter.owner = id => this.street?.tells(id + 1000) ?? null;
    this.street = new Street(this.set, {
      seed: (st.seed ?? 1) + city.world.tag,
      day: Math.floor(st.era || day),
      past: PAST,
      state,
    });
    this.said = new Said(this.street);
    this.bodies.clear();
    if (state) this.moved(); // houses may have come and gone since it was kept
  }
  #built() {
    return new Map(this.city.quarter?.fabric?.s.houses.map(h => [h.id + 1000, h]));
  }
  // The doors of this street as the city has them now: those on it, and those one comes to from it. Looked for again when the city has other doors.
  homes() {
    const { city, along } = this;
    if (this.doors === city.doors) return this.list;
    this.doors = city.doors;
    const l = this.#built();
    this.list = [];
    this.at = new Map();
    this.spot = new Map(); // by place: whose door it is, or the place beside it
    for (const { i, x, z, yaw, via, by, h } of city.doors ?? []) {
      const q = via?.[0] ?? [x, z],
        [far, s] = along.near(...q);
      if (far > REACH || s < 0.5 || s > along.long - 0.5) continue;
      const [u, v, dx, dz] = along.at(s, 0, true),
        house = l.get(i),
        o = {
          i,
          x,
          z,
          yaw,
          via,
          by,
          h,
          s,
          side: (q[0] - u) * dz - (q[1] - v) * dx,
          // a house can get another floor while its door stays as it is
          get up() {
            return house?.floors > 1;
          },
        };
      this.list.push(o);
      this.at.set(i, o);
      this.spot.set(key(x, z), o);
      if (by) this.spot.set(key(...by), o);
    }
    return this.list;
  }
  // A place with the direction of whatever house of the city it lies before.
  #before([x, z]) {
    const p = this.city.site.plan.places.reduce((a, b) => (Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a)); // prettier-ignore
    return [x, z, Math.atan2(p.x - x, p.z - z)];
  }
  // Where those without a door sleep: near the gate, off the way, where nothing stands or can be built.
  #rest(i) {
    if (!this.nooks) {
      const { gate, city } = this,
        { site, quarter } = city,
        { plan, fill } = site,
        l = [];
      for (let u = -44; u <= 44; u += 2.2)
        for (let n = 2; n < 46; n += 2.2) {
          const [x, z] = gate.at(-n, u);
          if (site.outside(x, z) > 0 || beside([...plan.line, plan.line[0]], x, z)[0] < 4.5) continue;
          if ([...plan.ways, ...fill.alleys].some(w => beside(w.pts, x, z)[0] < halfOf(w) + 0.6)) continue; // prettier-ignore
          if (l.some(q => Math.hypot(q[0] - x, q[1] - z) < 2)) continue;
          if (fill.gaps.some(g => Math.hypot(g.x - x, g.z - z) < Math.max(g.wide, g.deep) / 2 + 1)) continue;
          if ([...quarter.fabric.plots.at(x, z, 2)].some(p => within(p.out, x, z, 1))) continue;
          l.push([x, z, Math.hypot(x - gate.x, z - gate.z)]);
        }
      this.nooks = l.sort((a, b) => a[2] - b[2]).map(q => q.slice(0, 2));
    }
    return this.nooks[i] ?? this.gate.at(-6 - 1.8 * (i - this.nooks.length), this.gate.half - 0.6);
  }
  // The city says that houses have come or gone.
  moved() {
    if (!this.street) return;
    const l = this.#built();
    this.street.moved(this.homes(), i => {
      if (l.get(i)?.state === 'burnt') return 'fire';
      const { log } = this.city.quarter.fabric,
        k = log.findLastIndex(e => e.kind === 'worn out' && e.what === i - 1000);
      return log[k + 1]?.because === 'money' && k >= 0 ? 'money' : 'worn out';
    });
    this.day = null;
  }
  // How long the way is from one spot to another. Everybody goes to the same few places day after day, so that is kept for as long as the ways are the same.
  #far(id, x, z, u, v) {
    const { net } = this.city.site;
    if (this.ways?.net !== net || this.ways.size !== this.spot.size || this.ways.long.size > 30000)
      this.ways = { net, size: this.spot.size, long: new Map() };
    const { long } = this.ways,
      side = this.side(id),
      k = `${side},${x},${z},${u},${v}`;
    let l = long.get(k);
    if (l === undefined) long.set(k, (l = this.city.path(this.#at(x, z), this.#at(u, v), side).long));
    return l;
  }
  // Beside the gutter, not in it: which side of the street somebody keeps to, -1 to 1. The same for a life long.
  side(id) {
    return (hash(id, 20, 962) < 0.5 ? -1 : 1) * (0.4 + 0.4 * hash(id, 21, 962));
  }
  // Whose a door is, by its number in city.doors: { house, owner } as they are in rules.js, null for a door that is not on this street.
  owner(i) {
    const s = this.street?.s;
    return s && i in s.doors
      ? { house: this.street.houses.find(h => h.home === i) ?? null, owner: s.houses[s.doors[i]] ?? null }
      : null;
  }
  // The game's day begins at sunrise, the street's in the dead of night.
  clock(day) {
    return day + 1 - BEGIN;
  }
  // The years before the game, when nothing of the rest of the world is known yet.
  before() {
    return !this.street || this.street.now < this.clock(this.born);
  }
  // Until now, whether anybody is there or not (../living.js).
  goes() {
    this.street?.advance(this.clock(this.city.g.living.day));
  }
  save() {
    const s = this.street?.s ?? this.kept;
    return s ? pack(s) : null;
  }
  load(s) {
    s = unpack(s) ?? null;
    this.kept = s?.v === VERSION ? s : null; // an older one knew other places
    this.street = null;
    this.bodies.clear();
    this.members = [];
  }
  // Lives the days that have gone by, no more than a few in one frame. True when it is today.
  // ms: for how long, if not for a few.
  tend(all, ms = 5) {
    if (!this.city.doors) return false;
    const { g } = this.city;
    if (!this.street) this.begin(g.date());
    // No further than the rest of the world, but for the hour that is going by. What the rest of the world hears of, the reckoning in the evening and the new
    // day, waits for the clock: otherwise the city somebody stands in would have it before the other, and things would come in another order.
    const now = this.clock(g.living.day),
      d = Math.floor(now),
      t = Math.min(
        this.clock(Math.min(g.date(), g.living.day + 1 / 24)),
        d + (now < d + RECKON ? RECKON : 1) - 1e-6,
      ),
      day = () => this.street.advance(t, 1);
    let done = false;
    if (all) while (!(done = day()));
    else done = spare.work('street', ms, day);
    this.today = done;
    if (done && this.day !== this.street.s.d + ':' + Object.keys(this.street.s.people).length) this.#bodies();
    return done;
  }
  get u() {
    return this.street.s.u;
  }
  #bodies() {
    const { street, city } = this,
      { s } = street;
    this.day = s.d + ':' + Object.keys(s.people).length;
    this.members = Object.values(s.people)
      .filter(p => street.age(p) >= 3)
      .map(p => {
        let m = this.bodies.get(p.id);
        const h = street.of(p),
          rank = street.rank(h);
        if (!m) {
          const q = n => hash(p.id, n, 962);
          m = {
            i: FIRST + p.id,
            id: p.id,
            street: this,
            q,
            tone: q(9),
            p: {
              id: FIRST + p.id,
              folk: 'city',
              home: 'city',
              health: 1,
              grudge: {},
              parents: [],
              street: p.id,
            },
          };
          this.bodies.set(p.id, m);
        }
        const age = street.age(p),
          guard = h.trade === 'guard' && street.grown(h)[0] === p;
        m.rank = rank;
        m.red = street.bawdy.works(p.id) || (h.trade === RED && street.bawdy.adult(p)); // for the evening they dress (#dresses)
        m.job = guard ? 'guard' : 'townsman';
        m.leg = -1;
        m.hood = rank === 'doorless' && m.q(10) < 0.5 ? 1 : 0;
        Object.assign(m.p, {
          name: p.name,
          born: -age,
          grows: p.grows,
          hues: p.hues,
          thin: p.thin,
          job: m.job,
          bold: p.bold * 0.4,
          dye: city.kind.def.dye, // their people's
          hood: m.hood,
          // what they have on follows from this; a guard's family has nothing of the guard's
          trade:
            h.trade === RED
              ? 'spinner'
              : p.learns
                ? h.trade
                : age < 14
                  ? 'child'
                  : guard || h.trade !== 'guard'
                    ? h.trade
                    : 'townsman',
          rank: MEANS[rank],
          made: MEANS[street.wore(h)],
          house: FIRST + parseInt(h.id.slice(1)),
        });
        m.plain = { trade: m.p.trade, rank: m.p.rank, made: m.p.made, hood: m.p.hood };
        m.dressed = undefined;
        city.world.s.people[m.p.id] = m.p;
        return m;
      });
    for (const id of this.bodies.keys()) if (!s.people[id]) this.bodies.delete(id);
  }
  // Which way somebody turns who stands at (x, z). how: the direction they look in, as a number, or a word for it.
  turn(how, x, z, k = 0) {
    if (typeof how === 'number') return how + Math.PI;
    const { along } = this,
      [far, s] = along.near(x, z),
      [u, v, dx, dz] = along.at(s, 0, true);
    if (far > along.half + 2) return k * TAU;
    return how === 'gutter' && far > 0.1
      ? Math.atan2(x - u, z - v)
      : how === 'gutter' || how === 'along'
        ? Math.atan2(-dx, -dz)
        : k * TAU;
  }
  // Those who work under the red lantern have one good thing to wear, and have it on from before the lantern is lit until they go to bed.
  #dresses(m, on) {
    if (m.dressed === on) return;
    m.dressed = on;
    Object.assign(m.p, on ? { trade: RED, rank: 0.8, made: 0.8, hood: 0 } : m.plain);
    m.hood = m.p.hood; // and nothing over their hair
  }
  // Where somebody is now: on the stretch of the day that rules.js laid out for them.
  where(m, o) {
    const { street, city } = this,
      C = city.at,
      u = street.s.u,
      way = street.s.way[m.id],
      p = street.s.people[m.id];
    if (!way?.length || !p || city.g.errands?.kinds?.needs?.stands(`${city.name}:${FIRST + m.id}`)) {
      o.hid = true;
      o.go = 0;
      o.x = C.x;
      o.z = C.z;
      o.y = C.y;
      return o;
    }
    let i = Math.max(0, Math.min(m.leg, way.length - 1)); // a new day may have fewer
    if (m.leg < 0 || !(way[i][0] <= u)) i = 0;
    while (i < way.length - 1 && way[i + 1][0] <= u) i++;
    const [t0, t1, X, Z, act, more] = way[i];
    if (m.leg !== i || !m.way) {
      m.leg = i;
      const q = way[i - 1];
      m.to = this.#at(X, Z);
      m.way = q ? city.path(this.#at(q[2], q[3]), m.to, this.side(m.id)) : { L: [], long: 0 };
    }
    let x = X,
      z = Z,
      h = m.to.h ?? 0,
      go = 0,
      yaw = this.turn(more?.yaw, X, Z, m.q(22));
    if (u < t1 && m.way.long > 0.05) {
      const { L, long } = m.way,
        d = ((u - t0) / (t1 - t0)) * long;
      let j = 0;
      while (j < L.length - 1 && d > L[j + 1][4]) j++;
      const [x0, z0, x1, z1, s, e, h0, h1] = L[j],
        k = Math.min(1, (d - s) / e),
        n = L[j + 1],
        near = s + e - d;
      x = lerp(x0, x1, k);
      z = lerp(z0, z1, k);
      h = lerp(h0, h1, k);
      go = long / ((t1 - t0) * city.secs);
      yaw = Math.atan2(x0 - x1, z0 - z1);
      // nobody turns on the spot at every corner
      if (n && near < 0.7) {
        const t = Math.atan2(n[0] - n[2], n[1] - n[3]) - yaw;
        yaw += 0.5 * (1 - near / 0.7) * (t - TAU * Math.round(t / TAU));
      }
    }
    o.x = C.x + x;
    o.z = C.z + z;
    o.y = city.up(o.x, o.z) + h;
    o.yaw = yaw;
    if (!go && more?.toss === 'window') {
      // up there, behind the sill; a house that is not drawn yet shows nobody
      const w = this.slops.window(p);
      if (w) Object.assign(o, w);
    }
    o.exact = false;
    // so that the arm and what flies keep together, and two who greet each other do it at once; and what is over in a moment is done again after a while
    const round = !go && more?.task && DOES[more.task]?.act === act && DOES[more.task].round;
    o.time = !go && (more?.toss || more?.greets) ? (u - t1) * city.secs : round ? ((u - t1) * city.secs) % round : undefined; // prettier-ignore
    o.seat = (!go && more?.seat) || undefined;
    o.go = go;
    o.act = go ? null : act;
    o.gear = { spear: GEAR.spear, tool: GEAR.tool }[more?.gear] ?? GEAR.none;
    // what is in their hands is held as such things are (base/uses.js), walking or standing
    const id = street.s.loads[m.id],
      haul = street.s.hauls?.[m.id]?.l.find(q => q.at === 1),
      led = haul && city.g.haulage?.has(this.#donkey(m.id)); // then it is on the donkey
    o.load = id ? street.s.orders.find(o => o.id === id)?.what : led ? null : haul?.what;
    m.p.kit = more?.light ? BARE : undefined;
    if (o.load === 'wood') o.act = 'armful';
    else if (o.load)
      o.act = go || carrying(o.load) !== 'rolls' ? carrying(o.load) : 'interact'; // what they roll stands beside them
    else if (street.s.trays[m.id]) o.act = 'tray';
    else if (more?.light) o.act = 'lantern';
    else if (go && (more?.barrow || more?.night)) o.act = 'barrow';
    else if (go && more?.bucket) o.act = 'bucket';
    else if (go && more?.carries) o.act = more.carries;
    // and whoever has both hands free may have a basket on their arm or something on their back that day
    const hands = o.act === null || /^(idle|talk|head|listen)/.test(o.act);
    if (hands && o.gear === GEAR.none && !more?.begs && !more?.night && !m.red && m.rank !== 'seat') {
      const h = street.of(p);
      if (h && h.trade !== 'guard' && street.age(p) > 13) {
        const has = inTown(FIRST + m.id, h.trade, street.now);
        if (has && (has === 'pack' || o.act !== 'idle-foldarms')) o.gear = GEAR[has];
      }
    }
    if (m.red) this.#dresses(m, u > 0.69 && u < 0.97 && !!street.bawdy.s.lit);
    o.hid = (!go && !!more?.in) || p.held > 0 || (!go && more?.toss === 'window' && !this.slops.window(p));
    o.more = more;
    return o;
  }
  #donkey(id) {
    return `${this.city.name} ${FIRST + id}`;
  }
  // Those who take loads to the city's houses of work, for ../haulage.js, which gives each a donkey. It waits where porters are hired until they
  // come for it, and again when they have brought it back.
  hauls() {
    const { street, city } = this;
    if (!street?.s.hauls || !this.today) return [];
    const { s } = street;
    return Object.entries(s.hauls).map(([id, d]) => {
      const m = this.bodies.get(+id),
        next = d.l.find(q => q.at < 2);
      return {
        id: this.#donkey(+id),
        what: d.l.find(q => ['hay', 'grain', 'wood', 'casks'].includes(q.what))?.what ?? d.l[0].what,
        due: !!next,
        full: next?.at === 1,
        up: (x, z) => city.up(x, z),
        beside: () => (s.u >= d.from && s.u < d.to && m ? swerves(city, m) : [0, 0]),
        at: o => {
          const [x, z] = d.tie;
          return s.u >= d.from && s.u < d.to && m
            ? this.where(m, o)
            : Object.assign(o, { x: city.at.x + x, z: city.at.z + z, yaw: this.turn('along', x, z), go: 0, hid: false }); // prettier-ignore
        },
      };
    });
  }
  // A place as the city wants it for a way there. A door in a yard, an alley or on top of a house is come to by its corners, and so is the place beside it.
  #at(x, z) {
    const o = this.spot.get(key(x, z));
    return o ? { x, z, via: o.via, h: o.h } : { x, z };
  }
  // Whoever has least makes way for whoever has most, and anybody for a sack. Those who are passed step back and nod.
  aside(l) {
    const big = l.filter(e => e.o.go && !e.o.hid && (e.m.rank === 'seat' || e.o.load));
    if (!big.length) return;
    const C = this.city.at;
    for (const e of l) {
      const { m, o } = e;
      if (o.hid || m.rank === 'seat' || o.load || e.tray || o.act === 'in' || (!o.go && o.more?.toss))
        continue;
      for (const b of big) {
        if (b === e) continue;
        const d = Math.hypot(b.o.x - o.x, b.o.z - o.z);
        if (d > 3.4) continue;
        // to that side of them where one is already, unless a wall is there
        const k = smooth(3.4, 1.3, d),
          rx = Math.cos(b.o.yaw),
          rz = -Math.sin(b.o.yaw),
          by = (Math.sign((o.x - b.o.x) * rx + (o.z - b.o.z) * rz) || 1) * 0.9 * k;
        if (this.along.near(o.x + rx * by - C.x, o.z + rz * by - C.z)[0] < this.along.half - 0.5) {
          o.x += rx * by;
          o.z += rz * by;
        }
        if (!o.go && b.m.rank === 'seat' && k > 0.5 && !o.more?.begs) {
          o.yaw = Math.atan2(-(b.o.x - o.x), -(b.o.z - o.z));
          o.act = 'head-nod';
        }
        break;
      }
    }
  }
  // Everybody of the street this frame, for the city to draw: f(m, o) for each who is out of doors.
  each(f) {
    const { street } = this;
    if (!street || !this.today) return;
    const l = this.walk;
    this.members.forEach((m, i) => {
      const e = (l[i] ??= { o: {} });
      e.m = m;
      this.where(m, e.o);
      e.load = e.o.load;
      e.tray = street.s.trays[m.id];
      e.more = e.o.more;
      e.tall = this.city.tall(m);
    });
    l.length = this.members.length;
    this.aside(l);
    this.#home(l);
    this.slops.duck(l);
    for (const e of l) if (!e.o.hid || this.city.panic.of.has(e.m)) f(e.m, e.o);
  }
  // Is somebody behind their own door now?
  home(id) {
    const { s } = this.street,
      p = s.people[id],
      at = p && this.at.get(this.street.of(p).home),
      w = at && s.way[id]?.findLast(w => w[0] <= s.u);
    return !!at && (p.held > 0 || (!!w && w[1] <= s.u && !!w[5]?.in && Math.hypot(w[2] - at.x, w[3] - at.z) < 0.6)); // prettier-ignore
  }
  sleeps(id) {
    const p = this.street?.s.people[id];
    if (!p || (this.up.get(id) ?? -1) > this.street.now || !this.home(id)) return false;
    return p.held > 0 || this.u < 0.13 || this.u > 0.905;
  }
  wakes(id) {
    this.up.set(id, this.street.now + 0.02);
  }
  // Behind the door that is open those are to be seen who are at home, at what the hour has them do.
  #home(l) {
    const { city, street, u } = this,
      inn = city.g.indoors?.now,
      t = street.now * city.secs,
      dt = Math.max(0, Math.min(0.2, t - (this.saw ?? t))),
      [name, i] = inn?.h.id.split(':') ?? [];
    this.saw = t;
    const h = name === city.name ? this.owner(+i)?.house : null;
    if (!h) return;
    const pairs = street.bawdy.is(h) ? street.bawdy.pairs.slice(0, 1) : [],
      abed = new Set(pairs.flat());
    const meal = (u > DAWN && u < 0.19) || (u > 0.7 && u < 0.79),
      e = new Map(l.filter(e => h.folk.includes(e.m.id) && !abed.has(e.m.id) && this.home(e.m.id)).map(e => [e.m.id, e])),
      now = id => street.s.way[id]?.findLast(w => w[0] <= street.s.u)?.[5],
      cook = [...e.keys()].find(i => street.age(street.s.people[i]) > 13),
      at = [...e.keys()].map(id => ({ id, does: now(id), secs: 99, eats: !h.hungry })).map(q => ({ ...q, at: this.sleeps(q.id) ? 'sleep' : ROOM[q.does?.room] ?? (u < DAWN + 0.012 ? 'does' : u > 0.64 && u < 0.7 && q.id === cook ? 'cook' : meal ? 'table' : 'hearth'), act: q.does?.room === 'does' ? DOES[q.does.task].act : u < DAWN + 0.012 ? 'dresses' : undefined })); // prettier-ignore
    // Two who have shut the door behind them: asleep, under one cover up to the chin. There is nothing else to see.
    this.cover = null;
    for (const [a, b] of pairs) {
      const two = [a, b].map(id => l.find(e => e.m.id === id));
      if (!two.every(Boolean)) continue;
      at.splice(0, Infinity, ...[a, b].map(id => ({ id, at: 'sleep', secs: 99 }))); // the room is theirs: the others of the house are not in it
      e.set(a, two[0]);
      this.cover = { a, b: two[1] };
    }
    const there = this.inside.update(inn, dt, at);
    if (this.cover) {
      // in the middle of a wide bed, or in one place of two that stand apart
      const [{ id, ...q }, r] = there;
      if (r && Math.hypot(r.x - q.x, r.z - q.z) < 1.1)
        Object.assign(q, { x: (q.x + r.x) / 2, z: (q.z + r.z) / 2 });
      return this.#abed(e.get(id), this.cover.b, q);
    }
    for (const { id, ...q } of there) {
      const { o } = e.get(id);
      Object.assign(o, { load: null, gear: GEAR.none, go: 0, more: null, time: undefined, high: undefined }, q, { hid: false, exact: true }); // prettier-ignore
      e.get(id).load = null;
      e.get(id).m.p.kit = undefined;
    }
  }
  #abed(a, b, q) {
    const at = (e, k) => {
      this.#dresses(e.m, false);
      Object.assign(e.o, { load: null, gear: GEAR.none, go: 0, more: null, time: undefined, high: undefined }, q, { x: q.x + k * Math.cos(q.yaw), z: q.z - k * Math.sin(q.yaw), act: 'abed', hid: false, exact: true }); // prettier-ignore
      e.load = null;
      e.m.p.kit = undefined;
    };
    at(a, -0.2);
    at(b, 0.2);
    this.cover.at = q;
  }
  // Called once a frame, after the city has placed everybody.
  draw(dt) {
    if (!this.street || !this.today) return;
    const { eye, at: C } = this.city,
      near = Math.hypot(this.along.near(eye.x - C.x, eye.z - C.z)[0], eye.y - C.y),
      l = this.walk.filter(e => !e.o.hid),
      { st } = this.city.g,
      { you } = this.street.s;
    if (you)
      l.push({ o: { x: st.x, y: st.y, z: st.z, yaw: this.city.g.one.yaw, go: 1 }, load: you.what, tall: 1 });
    this.look.show(l, near, this.u, dt, this.cover?.at);
    this.slops.show(near < 190, dt);
  }
  // Stalls can be bumped into.
  around(x, z, r) {
    return Object.values(this.look.stalls)
      .filter(m => m.solids?.length && Math.hypot(m.at.x - x, m.at.z - z) < r + 2)
      .map(m => ({ d: { ...m.at, yaw: m.o.rotation.y }, solids: m.solids, rooms: [], R: 2, reach: 2 }));
  }
  says(p, n) {
    if (!this.street) return null;
    if (n === 0 && this.slops.reeks) return ['You were standing under a window, weren’t you.', 'Not so close, please. Not today.', 'They shout first. That is the whole trick. They shout, and you move.'][p.street % 3]; // prettier-ignore
    const h = this.street.of(this.street.s.people[p.street] ?? {});
    return this.said.line(p.street, n, {
      u: this.u,
      what: this.street.s.way[p.street]?.findLast(w => w[0] <= this.u)?.[5],
      liked: h?.likes.you ?? 0,
    });
  }
  struck(p, dead) {
    if (dead)
      this.street.dies(p.street, 'violence', [this.street.tell('struck', { by: 'you', to: p.street, w: 3 })]);
    else if (p.health < 0.3) this.street.struck(p.street);
  }
  // What the traveller can do: [{ d, label, act }]
  hands(st) {
    const { street, city } = this,
      l = [],
      C = city.at,
      hint = (t, s = 5) => city.g.hint(t, s);
    if (!street || !this.today) return l;
    if (city.g.surgeons) l.push(...city.g.surgeons.hands(this, st));
    l.push(...(city.g.lantern?.hands(this, st) ?? []));
    const { s } = street,
      dist = ([x, z]) => Math.hypot(C.x + x - st.x, C.z + z - st.z);
    const buy = (d, id) => {
      if (st.bag.coin >= 1)
        l.push({ d, label: 'Buy bread, 1 coin', act: () => {
          if (!street.sell(id)) return hint('There is none left.');
          st.bag.coin -= 1;
          st.bag.food += 1;
          hint(id ? 'Three loaves, off the tray.' : `Three loaves. ${s.shop.loaves ? `${s.shop.loaves} are left on the board.` : 'They were the last.'}`);
        } }); // prettier-ignore
    };
    const b = street.baker;
    if (b && s.shop.open && s.shop.loaves >= 3 && !s.you) {
      const d = dist(street.front(b, 2.3, 1.9));
      if (d < 1.9) buy(d * 0.6, null);
    }
    if (s.you) {
      const h = s.houses[s.you.to];
      if (!h || h.home === null) street.drops();
      else {
        const d = dist(street.front(h, 1.6, -1));
        l.push(d < 3 ? { d: 0.1, label: `Hand over ${WHAT[s.you.what]}`, act: () => {
          st.bag.coin += street.brings();
          hint(`${street.head(h).name} counts out four pence. That is a coin.`);
        } } : { d: 2.3, label: 'Put the load down', act: () => {
          street.drops();
          hint('It splits when it hits the stones. Somebody will be short of it tomorrow.');
        } }); // prettier-ignore
      }
    } else {
      const d = dist(this.set.store),
        o = d < 3.5 && s.u > DAWN && s.u < SHUT && street.offers();
      if (o)
        l.push({ d: d * 0.5, label: `Carry ${WHAT[o.what]} for a coin`, act: () => {
          street.takes();
          const h = s.houses[o.to];
          hint(`For ${street.head(h).name}, ${this.said.call(h)}. The street inside the first gate.`, 9);
        } }); // prettier-ignore
    }
    for (const { m, o } of this.walk) {
      if (!m || o.hid) continue;
      const d = Math.hypot(o.x - st.x, o.z - st.z);
      if (d > 2.4) continue;
      if (s.trays[m.id]?.n >= 3) buy(d * 0.9, m.id);
      if (!o.go && street.daily.lunch(m.id)) l.push({ d: d * 1.1, label: `Take ${m.p.name}’s dinner`, act: () => {
        // whoever looks that way sees it
        if (((st.x - o.x) * -Math.sin(o.yaw) + (st.z - o.z) * -Math.cos(o.yaw)) / d > 0.1) return hint(`${m.p.name} looks at your hand, and then at you. You scratch your knee with it.`);
        if (!street.daily.robs(m.id)) return;
        st.bag.food += 1;
        hint('Bread, cheese, and an onion somebody has peeled for them. Nobody has turned round.');
      } }); // prettier-ignore
      if (m.rank !== 'doorless') continue;
      if (st.bag.food >= 1) l.push({ d: d * 0.7, label: `Give ${m.p.name} bread`, act: () => {
        st.bag.food -= 1;
        street.give(m.id, 'bread', 1);
        hint(`${m.p.name} puts half of it away before eating.`);
      } }); // prettier-ignore
      else if (st.bag.coin >= 1) l.push({ d: d * 0.7, label: `Give ${m.p.name} a coin`, act: () => {
        st.bag.coin -= 1;
        street.give(m.id, 'coin', 1);
        hint(`${many(Math.floor(street.of(s.people[m.id]).coin), 'penny').replace('pennys', 'pence')} saved now. With twenty-four they could have a room.`);
      } }); // prettier-ignore
    }
    return l;
  }
}
