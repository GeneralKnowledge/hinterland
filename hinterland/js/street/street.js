// Joins one street of a city (rules.js) to the city it is in (../city.js): gives its people bodies, says where each of them is this moment, tells the rules
// what the traveller does, and offers what the traveller can do there. Nothing is kept here but what is drawn.
import { GEAR, WEAR } from 'base/crowd.js';
import { smooth, lerp, hash } from 'base/random.js';
import { Street, BEGIN, DAWN, SHUT, PENCE } from './rules.js';
import { pack, unpack } from './pack.js';
import { Said } from './said.js';
import { Look } from './look.js';
import { Slops } from './slops.js';

const TAU = Math.PI * 2,
  FIRST = 3000, // their ids in the city begin here, far from its thousand
  PAST = 192, // how many days they have behind them when a game begins
  MEANS = { seat: 1, key: 0.65, tenant: 0.45, hand: 0.25, doorless: 0 }, // what each rank can spend on clothes (base/clothes.js)
  out = a => Math.PI / 2 - a,
  BARE = { gear: GEAR.none, wear: WEAR.helmet }, // a lantern wants a free hand
  many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const WHAT = { grain: 'a sack of grain', wood: 'firewood', yarn: 'a bale of yarn', leather: 'hides', clay: 'a sack of clay', tallow: 'tallow', staves: 'staves' }; // prettier-ignore

export class StreetLife {
  // span: from which direction to which, r: how far from the middle the street is
  constructor(city, { r, span, path, ...opts }) {
    Object.assign(this, { city, r, span, path });
    this.opts = opts;
    this.street = null;
    this.kept = null;
    this.bodies = new Map();
    this.members = [];
    this.walk = [];
    this.look = new Look(city, this);
    this.slops = new Slops(city, this);
  }
  // Is somebody of the city's thousand one of those who live here? Then they are somebody now, and no longer a number.
  mine(m) {
    return (
      m.home.street === this.r &&
      m.home.a > this.span[0] &&
      m.home.a < this.span[1] &&
      m.job !== 'guard' &&
      !m.role &&
      !(m.i >= 700 && m.i < 729)
    ); // those work in the city's taverns and smithies
  }
  // The doors are there: the street can begin. day: the day of the whole world.
  begin(day) {
    const { city } = this,
      { st } = city.g,
      T = city.trade;
    this.set = {
      ...this.opts,
      homes: this.homes(),
      squares: city.quarter?.fabric?.open().squares,
      span: this.span,
      r: this.r,
      secs: city.secs,
      far: (id, [, , r, a], [q, b]) =>
        this.path({ q: () => this.side(id) }, this.#at([0, 0, r, a]), this.#at([0, 0, q, b])).long,
      stands: (city.stand ?? []).map(o => [o.r, o.a, 1.2]),
      from: T ? T.set.nodes.filter(n => n.kind !== 'city').slice(0, 14).map(n => n.name) : ['the hills'], // prettier-ignore
      // What the rest of the world does to the street, once it has caught up with today.
      dear: () => (this.late() ? 0 : (city.trade?.s.nodes[city.name]?.hunger ?? 0)),
      rain: () => !this.late() && (city.g.air?.rain ?? 0) > 0.3,
      // What the city's tavern, smithy and stable lack (../places.js), for those who carry.
      haul: {
        wants: () => (this.late() ? [] : city.places.wants()),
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
        if (this.late()) return null;
        const t = city.trade,
          R = city.books?.ruler;
        return t?.s.war && t.day - t.s.war.since < 1.2
          ? 'muster'
          : !R || (t.day - R.since < 1.5 && R.since > 1)
            ? 'mourning'
            : null;
      },
    };
    const state = this.kept;
    this.kept = null;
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
  // The doors of this street as the city has them now.
  homes() {
    const l = this.#built();
    return this.city.doors
      .filter(d => d.street === this.r && d.a > this.span[0] && d.a < this.span[1])
      .map(({ i, r, a, via, by, high }) => ({ i, r, a, via, by, fx: l.get(i)?.fx, fz: l.get(i)?.fz, up: l.has(i) ? l.get(i).floors > 1 : !!high })); // prettier-ignore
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
  // Beside the gutter, not in it: which side of the street somebody keeps to, 0 to 1. The same for a life long.
  side(id) {
    return 0.5 + (hash(id, 20, 962) < 0.5 ? -1 : 1) * (0.32 + 0.16 * hash(id, 21, 962));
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
  late() {
    return !this.street || this.clock(this.city.g.date()) - this.street.now > 1.5;
  }
  save() {
    const s = this.street?.s ?? this.kept;
    return s ? pack(s) : null;
  }
  load(s) {
    this.kept = unpack(s) ?? null;
    this.street = null;
    this.bodies.clear();
    this.members = [];
  }
  // Lives the days that have gone by, no more than a few in one frame. True when it is today.
  tend(all) {
    if (!this.city.doors) return false;
    if (!this.street) this.begin(this.city.g.date());
    const t = this.clock(this.city.g.date()),
      end = performance.now() + (all ? 1e9 : 5);
    let done = false;
    while (!(done = this.street.advance(t, 4)) && performance.now() < end);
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
            q: n => (n === 20 ? this.side(p.id) : q(n)),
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
        m.job = guard ? 'guard' : 'townsman';
        m.leg = -1;
        m.tall = age < 16 ? 0.42 + 0.56 * smooth(0, 16, age) : 0.93 + 0.13 * m.q(3);
        m.hood = rank === 'doorless' && m.q(10) < 0.5 ? 1 : 0;
        Object.assign(m.p, {
          name: p.name,
          born: -age,
          job: m.job,
          bold: p.bold * 0.4,
          dye: city.kind.def.dye, // their people's
          hood: m.hood,
          // what they have on follows from this; a guard's family has nothing of the guard's
          trade: age < 14 ? 'child' : guard || h.trade !== 'guard' ? h.trade : 'townsman',
          rank: MEANS[rank],
          made: MEANS[street.wore(h)],
          house: FIRST + parseInt(h.id.slice(1)),
        });
        city.world.s.people[m.p.id] = m.p;
        return m;
      });
    for (const id of this.bodies.keys()) if (!s.people[id]) this.bodies.delete(id);
  }
  // Which way somebody turns who stands at (r, a).
  turn(how, r, a, k = 0) {
    const inward = out(a) + (r > this.r ? 0 : Math.PI);
    return how === 'gutter'
      ? inward
      : how === 'in'
        ? inward + Math.PI
        : how === 'out'
          ? this.slops.out(r, a)
          : how === 'along'
            ? out(a) + Math.PI / 2
            : k * TAU;
  }
  // Where somebody is now: on the stretch of the day that rules.js laid out for them.
  where(m, o) {
    const { street, city } = this,
      C = city.at,
      u = street.s.u,
      way = street.s.way[m.id],
      p = street.s.people[m.id];
    if (!way || !p) {
      o.hid = true;
      o.go = 0;
      o.x = C.x;
      o.z = C.z;
      o.y = C.y;
      return o;
    }
    let i = Math.max(0, m.leg);
    if (m.leg < 0 || !(way[i][0] <= u)) i = 0;
    while (i < way.length - 1 && way[i + 1][0] <= u) i++;
    const [t0, t1, R, A, act, more] = way[i];
    if (m.leg !== i || !m.way) {
      m.leg = i;
      const q = way[i - 1];
      m.way = q ? this.path(m, this.#at(q), this.#at(way[i])) : { L: [], long: 0 };
    }
    let r = R,
      a = A,
      go = 0,
      yaw = this.turn(more?.yaw, R, A, m.q(22));
    if (u < t1 && m.way.long > 0.05) {
      const { L, long } = m.way,
        d = ((u - t0) / (t1 - t0)) * long;
      let j = 0;
      while (j < L.length - 1 && d > L[j + 1][4]) j++;
      const [r0, a0, r1, a1, s, e] = L[j],
        k = Math.min(1, (d - s) / e);
      r = lerp(r0, r1, k);
      a = lerp(a0, a1, k);
      go = long / ((t1 - t0) * city.secs);
      const dr = r1 - r0,
        da = (a1 - a0) * r;
      yaw = Math.atan2(-(Math.cos(a) * dr - Math.sin(a) * da), -(Math.sin(a) * dr + Math.cos(a) * da));
    }
    o.r = r;
    o.a = a;
    o.x = C.x + Math.cos(a) * r;
    o.z = C.z + Math.sin(a) * r;
    o.y = city.up(o.x, o.z);
    o.yaw = yaw;
    if (!go && more?.toss === 'window') {
      // up there, behind the sill; a house that is not drawn yet shows nobody
      const w = this.slops.window(p);
      if (w) Object.assign(o, w);
    }
    o.exact = false;
    o.time = !go && more?.toss ? (u - t1) * city.secs : undefined; // so that the arm and what flies keep together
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
    else if (['casks', 'iron', 'hay'].includes(o.load)) o.gear = GEAR.pack;
    else if (o.load) o.act = 'sack';
    else if (street.s.trays[m.id]) o.act = 'tray';
    else if (more?.light) o.act = 'lantern';
    else if (go && (more?.barrow || more?.night)) o.act = 'barrow';
    else if (go && more?.bucket) o.act = 'bucket';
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
        at: o => {
          const [r, a] = d.tie;
          return s.u >= d.from && s.u < d.to && m
            ? this.where(m, o)
            : Object.assign(o, { x: city.at.x + Math.cos(a) * r, z: city.at.z + Math.sin(a) * r, yaw: out(a), go: 0, hid: false }); // prettier-ignore
        },
      };
    });
  }
  #at([, , r, a]) {
    // a door in a yard or an alley is come to by its corners, however far from the street it is
    // so is the place beside it, where they work
    const near = (q, b) => Math.abs(q - r) < 0.01 && Math.abs(b - a) < 1e-4,
      o = this.set.homes.find(o => o.via && (near(o.r, o.a) || (o.by && near(...o.by))));
    if (o) return { r, a, street: this.r, via: o.via };
    return { r, a, street: r > 176 ? (r > 205 ? 219 : this.r) : r > 112 ? 128 : r > 90 ? 97 : 84 };
  }
  // Whoever has least makes way for whoever has most, and anybody for a sack. Those who are passed step back and nod.
  aside(l) {
    const big = l.filter(e => e.o.go && !e.o.hid && (e.m.rank === 'seat' || e.o.load));
    if (!big.length) return;
    const C = this.city.at;
    for (const e of l) {
      const { m, o } = e;
      if (o.hid || m.rank === 'seat' || o.load || e.tray || o.act === 'in') continue;
      for (const b of big) {
        if (b === e) continue;
        const d = Math.hypot(b.o.x - o.x, b.o.z - o.z);
        if (d > 3.4) continue;
        const k = smooth(3.4, 1.3, d),
          side = Math.sign(o.r - this.r) || 1,
          r = o.r + side * 0.9 * k;
        o.x = C.x + Math.cos(o.a) * r;
        o.z = C.z + Math.sin(o.a) * r;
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
      e.tall = m.tall;
    });
    l.length = this.members.length;
    this.aside(l);
    this.slops.duck(l);
    for (const e of l) if (!e.o.hid) f(e.m, e.o);
  }
  // Called once a frame, after the city has placed everybody.
  draw(dt) {
    if (!this.street || !this.today) return;
    const { eye, at: C } = this.city,
      m = (this.span[0] + this.span[1]) / 2,
      q = Math.atan2(eye.z - C.z, eye.x - C.x) - m,
      a = m + q - TAU * Math.round(q / TAU),
      b = Math.max(this.span[0], Math.min(this.span[1], a)),
      near = Math.hypot(C.x + Math.cos(b) * this.r - eye.x, C.z + Math.sin(b) * this.r - eye.z, eye.y - C.y),
      l = this.walk.filter(e => !e.o.hid),
      { st } = this.city.g,
      { you } = this.street.s;
    if (you)
      l.push({ o: { x: st.x, y: st.y, z: st.z, yaw: this.city.g.one.yaw, go: 1 }, load: you.what, tall: 1 });
    this.look.show(l, near, this.u, dt);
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
    const { s } = street,
      dist = ([r, a]) => Math.hypot(C.x + Math.cos(a) * r - st.x, C.z + Math.sin(a) * r - st.z);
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
      const d = dist(this.opts.store),
        o = d < 3.5 && s.u > DAWN && s.u < SHUT && street.offers();
      if (o)
        l.push({ d: d * 0.5, label: `Carry ${WHAT[o.what]} for a coin`, act: () => {
          street.takes();
          const h = s.houses[o.to];
          hint(`For ${street.head(h).name}, ${this.said.call(h)}. The outer street, down the ramp and towards the gate.`, 9);
        } }); // prettier-ignore
    }
    for (const { m, o } of this.walk) {
      if (!m || o.hid) continue;
      const d = Math.hypot(o.x - st.x, o.z - st.z);
      if (d > 2.4) continue;
      if (s.trays[m.id]?.n >= 3) buy(d * 0.9, m.id);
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
