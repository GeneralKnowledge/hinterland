// The fighting pit of a city as one meets it: where it stands, who is let in, who stands where in it of an evening, what they shout, and the bout itself, blow by blow.
// The house is base/pithouse.js, its people and its money base/pit.js, the boxing base/boxing.js. One for each city that has one (city.js): city.pit.
// From the street it is a front with somebody before the door. Behind the door it is a room of its own (base/rooms.js): nothing of the city is drawn meanwhile, and that
// is what pays for a hundred people. They are the city's own; who has nothing to lose stands below, and whoever has something, higher up.
// A bout that is really seen is fought out by boxing.js. Which one it will be is looked for beforehand, in spare moments: one that ends as it would have ended
// with nobody there, so that a city is the same whether somebody has looked or not. Only whoever gets into the ring themselves changes how it goes.
import * as THREE from 'base/vendor/three.module.min.js';
import { Mason } from 'base/blocks.js';
import { Bout, level } from 'base/boxing.js';
import { Gauntlet } from 'base/gauntlet.js';
import { KIT, sexOf } from 'base/clothes.js';
import { Crowd, GEAR, WEAR } from 'base/crowd.js';
import { beaten } from 'base/gore.js';
import { rough } from 'base/handmade.js';
import { PART } from 'base/moves.js';
import { Packed, Ways } from 'base/packed.js';
import { OPEN, SHUT, SLOT, ROUNDS } from 'base/pit.js';
import { front, inside, DOOR, SIZE } from 'base/pithouse.js';
import { hash } from 'base/random.js';
import { spare } from 'base/spare.js';
import { DESKS } from './desks.js';
import { DAY } from './peoples.js';
import { GREETS, STREET } from './pitwords.js';
import { booth } from './game/booth.js';
import { Friends } from './friends.js';
import { Behind } from './pitback.js';
import { Beasts } from './pitbeasts.js';
import { Lesson } from './lesson.js';
import { shirt } from './pittoil.js';
import { Corner, LEVEL } from './ringside.js';

const { sin, cos, abs, hypot, floor, min, max, atan2, PI, exp } = Math,
  num = id => [...String(id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 1e6, 7),
  MOST = 172, // bodies in there
  FULL = 760, // and on a great night, of whom all but the wall round the ring only stand there (base/packed.js)
  LITE = 0.62, // so much of that on a telephone
  KEEPER = 737, // the four who work there: at the door, at the barrels, at the slate, in the corners. They are at home nowhere else in the city's day
  SAYS = {
    low: ['Hit him! No, the other one!', 'I had him at two to one. I had a house, once.', 'Do not lean on the plank. The plank is new. It is always new.', 'Mind my beer. Mind my BEER.', 'He bit me, in the spring. Lovely man otherwise.', 'My wife thinks I am at church. My wife is up there.'], // prettier-ignore
    mid: ['You see the feet from here. It is all in the feet.', 'He drops the left when he is tired. Watch.', 'I only come for the company.', 'They say one of them is paid. They always say that.'], // prettier-ignore
    high: ['The air is better up here. It could hardly be worse.', 'I do not look when they fall. I look directly afterwards.', 'My husband owns half of the one on the left.', 'One of them bowed to me once. He had no teeth. It was charming.'], // prettier-ignore
    ring: ['Get back in there!', 'Not on MY feet.', 'Push, when he comes. Not before. When he comes.', 'I have his blood on my good shirt. I will never wash it.', 'There is no rope tonight. We are the rope.'], // prettier-ignore
    door: { known: 'You are all right. In you go.', pass: 'That is Tuesday’s. But it is a good pass. In.', boxes: 'They are waiting for you. Do you want a stool, or a priest?', 'one short': 'We are one short tonight. If you have two hands you can come in.' }, // prettier-ignore
  };

// Once in a while there is a great night (night.great in base/pit.js): the ropes are down, and people stand round the sand and shove whoever comes to them back in.
// Then there are four times as many: the city's own as far as they go, and behind them others who have walked in from everywhere and whom nobody knows by name.
export class PitHouse {
  constructor(city) {
    this.city = city;
    this.p = null;
    this.list = [];
    this.now = null;
    this.next = null; // the bout that is being looked for
    this.you = null;
    this.behind = new Behind(this); // where some of them live
    this.toil = null; // what whoever plays is at with their own hands there (pittoil.js)
    this.beasts = new Beasts(this); // and what is let go on the sand between two bouts
    this.show = null; // whoever has only come to look on (watch/bouts.js): then it is their bouts that are seen, and nothing counts
  }
  get g() {
    return this.city.g;
  }
  get rules() {
    return (this.p && this.city.places.works?.pit) || null;
  }
  // Who can be asked to box: said once, together with who lives there at all (residents.js), or it would depend on where somebody stands.
  tells(P) {
    if (!P) return;
    const { thousand } = this.city,
      grown = i => i >= 420 && i < 990 && !(i >= 520 && i < 640) && !thousand.office(i) && !(i in DESKS);
    P.fits = id => {
      const i = thousand.at(id);
      return grown(i) && sexOf({ name: thousand.nameOf(i) }) !== 1;
    };
    P.women = id => grown(thousand.at(id)) && sexOf({ name: thousand.nameOf(thousand.at(id)) }) === 1;
    const { g } = this;
    Object.defineProperty(P.back, 'purse', { get: () => g.st.bag, configurable: true });
  }
  // Whether it is a great night tonight.
  get great() {
    const N = this.rules?.s.night;
    return !!N?.great && N.day === floor(this.g.date());
  }
  get hour() {
    return ((this.g.date() % 1) + 1) % 1;
  }

  // ---------------------------------------------------------------- where it stands
  #stands() {
    const { site, kind, at } = this.city,
      q = site.place('pit');
    if (this.p?.w) this.g.vale.rooms.drop(this.p.w); // it stood somewhere else
    this.p = null;
    if (!q) return null;
    const turn = q.yaw + PI,
      p = (this.p = { x: q.x, z: q.z, y: q.y, turn, k: hash(1, kind.look, 2341), plan: front.plan(), d: { x: at.x + q.x, z: at.z + q.z, y: at.y + q.y, yaw: turn } }), // prettier-ignore
      [x, z] = this.world(DOOR.x, DOOR.z);
    p.way = { x, y: p.d.y, z, yaw: turn, z0: DOOR.z0, w: DOOR.w, tall: DOOR.tall };
    return p;
  }
  raise(thing) {
    const { kind } = this.city,
      p = this.#stands();
    if (!p) return;
    thing(p.x, p.z, p.turn, p.y, b => front.shell(b, { gable: !!kind.gable, k: p.k, cloth: kind.dyes[2] }), {
      fine: true,
      askew: { seed: p.k, years: 0.8, means: 0.4, much: 0.22, W: front.W, D: front.D, H: 3.1, top: 11 },
    });
  }
  world(x, z) {
    const { turn, d } = this.p,
      c = cos(turn),
      s = sin(turn);
    return [d.x + x * c + z * s, d.z - x * s + z * c];
  }
  local(X, Z) {
    const { turn, d } = this.p,
      c = cos(turn),
      s = sin(turn),
      x = X - d.x,
      z = Z - d.z;
    return [c * x - s * z, s * x + c * z];
  }
  on(x, z) {
    const [X, Z] = this.world(x, z);
    return [X - this.city.at.x, Z - this.city.at.z];
  }

  // ---------------------------------------------------------------- who goes there
  // Of the city's people, for one evening: those who box, those who bet by name, and those who simply come. { of: Map of i to what they do there, low, mid, high, men }
  who(day) {
    const { city, rules: P } = this,
      { folk, thousand } = city,
      N = P?.s.night?.day === day ? P.s.night : null,
      key = `${day}/${N ? N.bouts.map(b => b.a + (b.run ?? b.b) + (b.with ?? '')).join() + N.came : ''}/${P?.s.passes.length}/${P?.back.lives}`,
      had = this.guests;
    if (had?.key === key && had.folk === folk) return had;
    const of = new Map(),
      G = (this.guests = { key, folk, of, day, men: [], low: [], mid: [], high: [] });
    if (!folk.length) return G;
    for (let n = 0; n < 4; n++) of.set(KEEPER + n, { as: ['door', 'bar', 'book', 'second'][n], n });
    // those who live there are there all day, and nowhere else
    for (const id of P?.back.lives ?? []) if (id !== 'you') { const i = thousand.at(id); if (i >= 0) of.set(i, { as: 'lodger', id }); } // prettier-ignore
    if (!N?.bouts.length) return G;
    const ids = N.bouts.flatMap(b => [b.a, ...(b.run ?? [b.b]), ...(b.with ?? [])]).filter(Boolean);
    for (const id of ids) {
      const i = thousand.at(id);
      if (i >= 0) (of.has(i) || of.set(i, { as: 'man', id }), G.men.push(i));
    }
    for (const q of P.s.passes) {
      const i = thousand.at(q.id);
      if (i >= 0 && !of.has(i)) of.set(i, { as: 'pass', id: q.id, n: of.size });
    }
    const come = (m, sure) => {
      if (
        of.has(m.i) ||
        m.role ||
        m.moved ||
        m.p.dead ||
        m.job === 'child' ||
        m.job === 'faithful' ||
        (m.i >= 690 && m.i < 740)
      )
        return;
      const she = sexOf(m.p) === 1,
        fine = { trader: 0.55, maker: 0.25, faithful: 0 }[m.job] ?? 0.06,
        u = hash(m.i, 3, 2342),
        // the women go to the top, out of the way of what is thrown, and so does whoever can pay for it
        up = she ? (u < 0.85 ? 'high' : 'mid') : u < fine ? 'high' : u < 0.3 + fine ? 'mid' : 'low';
      if (G[up].length >= (N.great ? { low: 210, mid: 90, high: 90 } : { low: 96, mid: 36, high: 38 })[up]) return; // prettier-ignore
      G[up].push(m);
      of.set(m.i, { as: up, sure, late: hash(m.i, day, 2343) });
    };
    for (const q of P.s.regs) {
      const m = folk[thousand.at(q.id)];
      if (m && (N.came ? N.bouts.some(b => b.bets.some(e => e[0] === q.id)) : hash(m.i, day, 2344) < 0.7))
        come(m, true);
    }
    for (const m of folk) if (m.i >= 104 && m.i < 990 && !city.clubs.of?.is.has(m.i) && hash(m.i, day, 2345) < (sexOf(m.p) === 1 ? 0.17 : 0.34) * (N.great ? 2 : 1)) come(m); // prettier-ignore
    return G;
  }
  // Where one of them is in the kth stretch of the day, if it is here.
  spot(m, k, part) {
    const { p } = this;
    if (!p || !this.city.folk.length) return null;
    const o = this.who(floor((k * 6) / 100)).of.get(m.i);
    if (!o || (o.as !== 'lodger' && ((part < 0.3 && m.i !== KEEPER) || part > SHUT))) return null;
    const { spots, door } = p.plan,
      at = (q, act, more = {}) => {
        const [x, z] = this.on(q.x, q.z);
        return { x, z, act, yaw: q.yaw + p.turn, gear: GEAR.none, place: 'pit', ...more };
      },
      into = () => at({ ...spots.doorman[0], x: 0, z: door.at(-1)[1] }, 'in', { in: true, via: (p.in ??= door.map(q => this.on(...q))) }); // prettier-ignore
    if (o.as === 'lodger') return into();
    if (o.as === 'door') return part > 0.36 ? at(spots.doorman[0], 'idle-foldarms') : null;
    if (['bar', 'book', 'second'].includes(o.as)) return part > OPEN - 0.06 ? into() : null;
    if (o.as === 'pass') return part > 0.36 && part < OPEN + 0.07 ? at(spots.wait[o.n % spots.wait.length], 'idle-subtle') : null; // prettier-ignore
    if (o.as === 'man') return part > OPEN - 0.04 ? into() : null;
    return part > OPEN - 0.05 + 0.06 * (o.late ?? 0) && part < SHUT - 0.02 * m.q(36) ? into() : null;
  }
  says(m, n) {
    const o = this.p && this.guests?.of.get(m.i),
      said = this.p && STREET[this.rules?.back.name.says('you')];
    // not everybody goes there, and not everybody who does looks at a face
    if (said && m.B?.place !== 'pit' && m.job !== 'child' && hash(m.i, 7, 2361) < 0.14)
      return said[(m.i + n) % said.length];
    if (!o || !m.B || m.B.place !== 'pit') return null;
    if (o.as === 'door') {
      const w = this.rules?.way();
      if (this.hour < OPEN) return 'Not before the lamps are lit. And not without a pass, then either.';
      return w ? SAYS.door[w] : ['Pass?', 'I do not know you. That is not an insult. It is a list, and you are not on it.', 'Somebody has to say that you are all right. Somebody I like.'][n % 3]; // prettier-ignore
    }
    if (o.as === 'pass')
      return 'I have a pass too many. My brother has seen a doctor. Three coin, and you have a brother.';
    return null;
  }

  // ---------------------------------------------------------------- every frame in the city
  update(dt) {
    const { p, city, g } = this;
    if (!p) return;
    const { eye } = city.stage,
      { rooms } = g.vale,
      far = hypot(p.d.x - eye.x, p.d.z - eye.z);
    if (far < 90 && !p.w) p.w = rooms.add(p.way, null, () => this.#in());
    if (far > 130 && p.w && !rooms.now) {
      rooms.drop(p.w);
      p.w = null;
    }
    if (far < 400) this.#looks(4);
    if (far < 90 && this.great) spare.work('pit crowd', 3, () => this.#ways().step());
    // nobody gets past whoever stands at the door
    const { st } = g;
    if (!rooms.now && far < 20 && !g.flight?.on) {
      const [x, z] = this.local(st.x, st.z);
      if (
        abs(x) < 1.1 &&
        z > DOOR.z - 0.1 &&
        z < DOOR.z + DOOR.z0 + 0.2 &&
        abs(st.y - p.d.y) < 2 &&
        !this.may()
      ) {
        const [X, Z] = this.world(x, DOOR.z - 0.35);
        st.x = X;
        st.z = Z;
        if (!(this.held > g.stage.U.uTime.value - 4)) {
          this.held = g.stage.U.uTime.value;
          g.hint(this.open ? 'An arm like a gatepost is laid across the door. “Pass?”' : 'It is shut. Somebody inside is sweeping sand.', 5); // prettier-ignore
        }
      }
    }
  }
  get open() {
    return this.hour > OPEN && this.hour < SHUT && !!this.rules?.s.night?.bouts.length;
  }
  may() {
    if (this.rules?.s.you.lives) return true; // it is where they sleep
    return this.open && !!(this.rules.way() || this.bribed === floor(this.g.date()));
  }
  // The movements of those who only stand there, gone through before anybody opens the door.
  #ways() {
    return (this.g.stage.packed ??= new Ways(this.g.stage.moves));
  }
  // Looks for a bout that goes as this one would have gone unseen. Returns whether there is one.
  #looks(ms) {
    const P = this.rules,
      N = P?.s.night;
    if (!N || N.day !== floor(this.g.date()) || this.now?.bout) return false;
    const b = N.bouts.find(b => b.won === undefined);
    if (!b || b.a === 'you' || b.b === 'you') return false;
    const key = N.day + b.a + b.b + b.k;
    let F = this.next;
    if (F?.key !== key) F = this.next = { key, b, n: 0, told: P.foretold(b), try: null, seed: null }; // prettier-ignore
    if (F.seed !== null) return true;
    // the last one is to be over before the people go home, and whoever has just seen one sees the next from its beginning
    const last = !N.bouts.some(o => o.k > b.k && o.won === undefined),
      from = this.now?.saw === N.day ? max(b.at, this.hour) : b.at,
      long = last ? max(200, min(560, (SHUT - from) * DAY)) : 430;
    const step = () => {
      F.try ??= this.#makes(b.seed + F.n, b, N.great);
      for (let i = 0; i < 40 && !F.try.over; i++) {
        F.try.step(0.1);
        F.try.news.length = 0;
      }
      const { over, t } = F.try;
      if (!over && t < (b.run ? 1500 : 700)) return false;
      const fits =
        over &&
        over.won === F.told.won &&
        (b.run ? over.beaten === F.told.beaten : (over.how === 'cheated') === (F.told.how === 'cheated'));
      if (fits) F.any ??= F.n;
      if (fits && (b.run || (t > (b.with ? 45 : 110) && t < long))) F.seed = b.seed + F.n;
      else if (++F.n > 14) F.seed = b.seed + (F.any ?? F.n);
      F.try = null;
      return F.seed !== null;
    };
    return ms === Infinity ? (() => { while (!step()); return true; })() : spare.work('pit', ms, step); // prettier-ignore
  }

  // ---------------------------------------------------------------- behind the door
  #in() {
    const { homes } = this.city,
      { p } = this,
      b = new Mason(p.k),
      { great } = this;
    let V;
    const c = new Mason(p.k);
    rough(
      b,
      p.k,
      o => rough(c, p.k, back => (V = inside(o, { k: p.k, dyes: this.city.kind.dyes, great, back })), 0.008),
      0.008,
    );
    this.#ready(great);
    const m = new THREE.Mesh(b.geometry(), homes.deep),
      group = new THREE.Group();
    group.add(m);
    const back = new THREE.Mesh(c.geometry(), homes.deep);
    group.add(back);
    this.behind.is.clear();
    this.behind.lit = false;
    this.now = {
      V,
      great,
      seats: null,
      look: 0,
      heat: 0.25,
      bout: null,
      b: null,
      t: 0,
      calm: 0,
      called: 0,
      back,
      front: m,
    };
    this.g.stage.scene.add(this.group);
    this.beasts.ahead(this.rules?.s.night);
    return {
      group,
      solids: [...b.solids, ...c.solids],
      floor: V.floor,
      club: this,
      still: true,
      bright: 1.05,
      near: { x: 0, y: 0, z: 0, w: DOOR.w },
      back: 2.9, // the eye, or it would be left behind in the passage
      far: null,
      ambient: [0.05, 0.037, 0.028],
      fog: [0.035, 0.026, 0.017],
      thick: 0.016,
      lamps: V.lamps,
      left: () => {
        m.geometry.dispose();
        back.geometry.dispose();
        this.group.removeFromParent();
        this.crowd.show([], 0);
        this.list = [];
        if (this.you?.man) this.you = null;
        this.mat = null;
        this.toils(null);
        this.board?.el.remove();
        if (this.rules) this.rules.watched = null;
        this.now = null;
      },
    };
  }
  #ready(great) {
    const had = ((this.sorts ??= {})[great] ??= {});
    if (!had.crowd) {
      const { homes } = this.city,
        { U } = homes;
      had.group = new THREE.Group();
      had.crowd = new Crowd(this.g.stage, { max: (great ? FULL : MOST) + 20, uFolk: U.uFolk, uFire: U.uFire, uBounce: U.uBounce, mat: homes.deep, into: had.group, packed: great }); // prettier-ignore
    }
    Object.assign(this, had);
  }
  // Who is in there now, and where each of them stands: whoever came first has the best place.
  #seat() {
    const { now, city, rules: P } = this,
      { spots } = now.V,
      date = this.g.date(),
      day = floor(date),
      G = this.who(day),
      { folk } = city,
      mix = (l, n) => l.map((q, i) => [hash(i + n * 97, day, 2346) + (q.back ? 0.6 : 0), q]).sort((a, b) => a[0] - b[0]).map(e => e[1]), // prettier-ignore
      here = l => l.filter(m => !m.p.dead && city.where(m, date, {}).hid && m.B?.place === 'pit'),
      l = [],
      put = (ms, qs, as) => ms.slice(0, qs.length).forEach((m, i) => l.push({ m, q: qs[i], as }));
    if (now.great && now.seats && now.day === day) return this.#sides(now.seats); // they stay where they are
    if (now.seats && now.bout && (now.day !== day || this.hour > SHUT - 0.03)) return this.#sides(now.seats); // nobody goes home before it is decided
    now.day = day;
    if (P && now.great) this.#packs(l, here(G.low), here(G.mid), here(G.high));
    else if (P) {
      const low = [...mix(spots.rail, 1), ...mix(spots.floor, 2)];
      put(here(G.low), low, 'low');
      put(here(G.mid), mix(spots.mid, 3), 'mid');
      put(here(G.high), mix(spots.high, 4), 'high');
    }
    if (P) {
      const staff = [
        ['bar', spots.serve[0]],
        ['book', spots.book[0]],
        ['second', spots.second[0]],
      ];
      for (const [n, [as, q]] of staff.entries()) if (q && this.hour > OPEN - 0.05 && this.hour < SHUT && folk[KEEPER + 1 + n]) l.push({ m: folk[KEEPER + 1 + n], q, as }); // prettier-ignore
    }
    now.seats = this.beasts.owners(this.#lords(l));
    this.#sides(now.seats);
  }
  // Whom they have coin on, if anybody asks them.
  #sides(l) {
    const { now, city } = this,
      { day } = now,
      b = now.b,
      { name } = this.rules?.back ?? {},
      // whoever has nothing on it shouts for whom they like
      lean = b && name && !b.run ? 0.35 * (name.loved(b.a) - name.loved(b.b)) : 0;
    for (const e of l) {
      if (!e.q) continue;
      const bet = b?.bets.find(o => o[0] === city.thousand.mind(e.m.i));
      e.on = bet ? bet[1] : hash(e.m.i, day * 3 + (b?.k ?? 0), 2347) < 0.5 + lean ? 0 : 1;
      e.fire = hash(e.m.i, 5, 2348); // how soon they shout
    }
  }
  // A great night: every place there is has somebody in it. The city's own come first; whoever is behind them has walked in for this, and nobody knows them.
  #packs(l, low, mid, high) {
    const { now, city } = this,
      { spots } = now.V,
      { folk } = city,
      { day } = now,
      ways = this.#ways(),
      few = globalThis.matchMedia?.('(pointer:coarse)').matches ? LITE : 1,
      // further back there is more air; under a balcony one only hears it
      keeps = (l, f) => l.filter((q, i) => hash(i, l.length, 2352) < f(q.row)),
      places = [
        ['ring', spots.ring, low],
        ['ring2', spots.ring2, low],
        ['bar', keeps(spots.bar, () => 1).map(q => ({ ...q, row: 0 })), low],
        ['rail', spots.rail, low],
        ['mid', keeps(spots.mid, r => (r < 6 ? 1 : r < 6.5 ? 0.95 * few : r < 7 ? 0.5 * few : 0.12)), mid],
        [
          'high',
          keeps(spots.high, r => (r < 6 ? 1 : r < 6.5 ? 0.85 * few : r < 7 ? 0.35 * few : 0.08)),
          high,
        ],
        ['low', keeps(spots.floor, r => (r < 5.3 ? few : r < 5.8 ? 0.85 * few : r < 6.3 ? 0.4 * few : 0.16 * few)), low], // prettier-ignore
      ],
      men = folk.filter(m => m.i >= 420 && m.i < 990 && sexOf(m.p) !== 1),
      women = folk.filter(m => m.i >= 104 && m.i < 990 && m.job !== 'child' && sexOf(m.p) === 1);
    let n = 0;
    for (const [as, qs, own] of places) {
      const list = as === 'mid' || as === 'high' || as === 'low' ? qs.map((q, i) => [hash(i, day, 2353) + (q.back ? 0.5 : 0), q]).sort((a, b) => a[0] - b[0]).map(e => e[1]) : qs; // prettier-ignore
      for (const q of list) {
        if (n >= FULL - 8) return;
        n++;
        const h = i => hash(n * 7 + i, day, 2354),
          // nobody puts a woman into the wall: they would have to ask her first
          at = as === 'ring' ? own.findIndex(m => sexOf(m.p) !== 1) : 0,
          m = own.length && at >= 0 && (h(1) < 0.75 || as === 'ring') ? own.splice(at, 1)[0] : null,
          of = h(2) < { high: 0.8, mid: 0.3, low: 0.08, rail: 0.05 }[as] ? women : men,
          like = m ?? of[floor(h(3) * of.length)],
          e = { m: like, q, as, i: n, stranger: !m };
        if (!like) continue;
        l.push(e);
        if (as === 'ring' || as === 'bar') continue; // these do have something to do
        const u = h(4),
          rail = q.row < 6 && (as === 'mid' || as === 'high'),
          side = h(5) < 0.72 ? 1 : -1,
          has = as === 'ring2' ? 0.12 : as === 'high' ? 0.4 : 0.62;
        e.by = new Packed(ways, n * 31 + 9, {
          calm: rail || as === 'rail' ? 'overrail' : 'sways',
          loud: rail || as === 'rail' ? 'railroars' : h(6) < 0.4 ? 'jeers' : 'cheers',
          holds: u > has ? null : { thing: u < has * 0.5 ? 'mug' : u < has * 0.8 ? 'slip' : 'purse', side, along: u >= has * 0.5 && u < has * 0.8 }, // prettier-ignore
        });
      }
    }
  }
  // Somebody who only stands there, as the crowd wants to have them: the same thing again every time, since hardly anything about it is new.
  #stander(e, look, at) {
    const { q, i, by, stranger } = e,
      o = look(e.m),
      h = k => hash(i, k, 2355);
    if (stranger) Object.assign(o, { id: 3000000 + i, tall: o.tall * (0.96 + 0.08 * h(1)), tone: h(2), build: (o.build ?? 0) * 0.5 + h(3) - 0.5 }); // prettier-ignore
    return Object.assign(o, { x: at.x + q.x, y: at.y + q.y, z: at.z + q.z, yaw: q.yaw, x0: at.x + q.x, z0: at.z + q.z, packed: by }); // prettier-ignore
  }
  // The bout that is on by the clock, if it is time.
  #bill(dt) {
    const { now, rules: P, g } = this,
      N = P?.s.night;
    if (this.show || !N || N.day !== floor(g.date())) return;
    if (now.bout || this.mat) return;
    if (now.sport) return void this.#looks(3);
    now.calm -= dt;
    if (now.calm <= 0 && this.hour < SHUT && this.beasts.due(N, this.hour))
      return this.beasts.begins(N.sport);
    const b = N.bouts.find(b => b.won === undefined);
    if (this.you && !this.you.man && this.you.b.won !== undefined) this.you = null; // they shouted the name, and nobody came
    if (!b || this.hour < b.at || this.hour > SHUT || now.calm > 0) return;
    const yours = [b.a, b.b].indexOf('you');
    if (yours >= 0) {
      // they wait for whoever has signed on, as long as the evening lasts
      this.you ??= { b, does: { on: 0, by: 0, next: null, guard: false }, man: null, ready: b.called };
      if (!this.you.ready) {
        if (!now.asked)
          g.hint('Somebody shouts a name, and it is meant to be yours. Go round to the gate.', 6);
        now.asked = true;
        return;
      }
    }
    const helped = this.toil?.what === 'corner' && [b.a, b.b].includes(this.toil.id);
    if (yours < 0 && !helped && !this.#looks(6)) return;
    now.b = b;
    // somebody stands in a corner and does something there: then nobody knows beforehand how it ends
    now.bout = this.#makes(yours < 0 && !helped ? this.next.seed : b.seed, b, now.great);
    this.#pair();
    now.behind = yours < 0 && now.saw !== N.day ? max(0, (this.hour - b.at) * DAY - 6) : 0; // they did not wait for whoever has just come in
    now.saw = N.day;
    now.seats = null;
    now.count = 0;
    P.watched = b;
    b.begun = true;
    if (yours >= 0) this.#enters(now.bout.men[yours]);
  }
  #makes(seed, b, great) {
    const { rules: P } = this,
      is = id => (id === 'you' ? this.yours() : P.dials(id)),
      how = { rounds: ROUNDS, wall: great && 'people' };
    if (!b.run) return new Bout(seed, ...P.sets(b, [b.a, b.b, ...(b.with ?? [])].map(id => id && is(id)), how)); // prettier-ignore
    const [one, , more] = P.sets(b, [is(b.a), {}], how);
    return new Gauntlet(seed, one, b.run.map(is), more);
  }
  // Who the two in the ring are, once more whenever one of five has had enough and the next one gets up.
  #pair() {
    const { now } = this,
      { b, bout } = now,
      had = now.men;
    now.at = bout.n;
    now.ids = [b.a, b.run?.[bout.n] ?? b.b, ...(b.with ?? [])].filter(Boolean);
    now.men = now.ids.map(id => (id === 'you' ? null : this.city.folk[this.city.thousand.at(id)]));
    now.stripped = [bout.n && had ? now.stripped[0] : undefined];
    now.marks = [];
  }
  // A bout for its own sake, instead of what is on the bill: bout does what a Bout does, men are two of the city's people. null: no more of them.
  shows(bout, men) {
    const { now } = this;
    if (!bout) this.show = null;
    if (!now) return;
    Object.assign(now, {
      bout,
      men,
      ids: null,
      stripped: [],
      behind: 0,
      done: null,
      b: null,
      fell: null,
      calm: 0,
      heat: 0.3,
    });
  }
  // What somebody brings along who has never been asked: hands that have learned something in the arena, or have not.
  yours() {
    const { st, rules: P } = { st: this.g.st, rules: this.rules },
      d = P.back.dials; // and what they have learned there, and what the last bout has left of them
    return { ...d, skill: max(d.skill, min(0.75, 0.3 + 0.05 * (P.s.you.won ?? 0) + 0.02 * min(12, st.kills ?? 0))) }; // prettier-ignore
  }
  // Whoever plays is in the ring: seen from behind, and turned to the other one by themselves, so that the stick alone is enough.
  #enters(man) {
    const { you, g } = this,
      { st } = g;
    man.you = you.does;
    man.worn = max(man.worn, 0.45 * (1 - st.hp)); // whatever they came with
    Object.assign(you, { man, was: { first: st.first, back: st.back, high: st.high }, n: 0, felt: 0 });
    st.back = 3;
    g.view(false);
    st.yaw = man.yaw;
    st.pitch = -0.1;
    if (this.mat) return; // there somebody says it
    // they have not forgotten what was the last time
    const said = this.rules && GREETS[this.rules.back.name.says('you')];
    if (said && this.rules.back.name.s.greeted !== floor(g.date())) {
      this.rules.back.name.s.greeted = floor(g.date());
      this.now.heat = 0.9;
      return void g.hint(said, 7);
    }
    const { had } = this.rules?.calls.s ?? {},
      pal = had?.shows && this.behind.back?.lives.find(id => id !== 'you' && this.behind.back.likes(id, 'you') > 0.3); // prettier-ignore
    if (pal) return void g.hint(`“Let them miss,” somebody shouts behind you, and it is ${this.rules.name(pal).replace(/,.*$/, '')}. “And then hit. And BREATHE.”`, 7); // prettier-ignore
    g.hint('Strike hits, Push hits hard and slowly. Block covers up; with the stick to one side, back or forwards, it is a slip, a lean or a duck. Every blow costs breath: strike when they have missed.', 10); // prettier-ignore
  }
  // Above the ring, for whoever is in it: how much breath both have, and what hurts.
  #board() {
    const { toil } = this,
      on = this.boxing ? this.bouts.bout.men : toil?.wind !== undefined && [Object.assign((toil.man ??= { i: 0, hurt: {} }), { bars: toil.wind * 10 })], // prettier-ignore
      { board } = this;
    if (!on) return void (board?.el.isConnected && board.el.remove());
    if (!board) {
      const el = document.createElement('div'),
        corners = [new Corner('#c9803f'), new Corner('#8d98a3', true)];
      el.id = 'ring';
      el.append(...corners.map(c => c.el));
      this.board = { el, corners };
    }
    const { el, corners } = this.board,
      me = this.boxing ? this.you.man.i : 0,
      two = this.boxing && !this.mat?.L.alone;
    corners[1].el.style.visibility = two ? '' : 'hidden';
    if (!el.isConnected) document.body.append(el);
    (two ? [on[me], on[me].other] : [on[me]]).forEach((m, i) => {
      if (corners[i].of !== m) {
        corners[i].of = m;
        corners[i].is(i ? this.#called(m.i) : 'You', this.boxing ? LEVEL[level(m.o.skill)] : '');
      }
      corners[i].now(m);
    });
  }
  // Whoever is the ith in the ring, by name.
  #called(i) {
    const ids = this.mat?.ids ?? this.now.ids,
      n = ids?.[i] && this.rules?.name(ids[i]);
    return n ? n.replace(/,.*$/, '') : (this.now.men?.[i]?.p.name ?? 'Somebody');
  }
  // Their own bout, if it is the next one and only the clock is in the way: then they need not wait for it.
  get early() {
    const N = this.rules?.s.night,
      { now } = this;
    if (!N || N.day !== floor(this.g.date()) || now.bout || now.sport || this.beasts.due(N, this.hour)) return null; // prettier-ignore
    const b = N.bouts.find(b => b.won === undefined);
    return b && !b.run && !N.great && this.hour < b.at && [b.a, b.b].includes('you') ? b : null;
  }
  #leaves() {
    const { you, g } = this,
      { st } = g,
      { at } = g.vale.rooms.now,
      [x, y, z] = this.now.V.spots.gate[1];
    this.you = null;
    if (!you?.man) return;
    Object.assign(st, {
      ...(!this.mat && { x: at.x + x, y: at.y + y, z: at.z + z }),
      back: you.was.back,
      high: you.was.high,
    });
    g.view(you.was.first);
  }
  get boxing() {
    return !!(this.you?.man && this.bouts);
  }
  // What whoever plays would be in, if they are in it: { bout, ring: [x, y, z] its middle }.
  get bouts() {
    const { mat, now } = this;
    return mat ?? (now?.bout ? { bout: now.bout, ring: now.V.ring } : null);
  }
  // On to the sand in the yard with one of those who live there (lesson.js). done(over): what comes of it.
  spars(id, kind, done, o, make) {
    const { now, g, behind, rules: P } = this,
      { st } = g;
    if (!now || this.boxing || this.mat) return false;
    this.toils(null);
    const { at } = g.vale.rooms.now,
      ring = o?.ring ?? behind.plan.spots.sand,
      q = behind.is.get(id) ?? { x: 0, z: ring[2] + 1, yaw: 0 },
      does = { on: 0, by: 0, next: null, guard: false },
      L = make?.(does) ?? new Lesson({ seed: floor(1e6 * hash(floor(g.date() * 977), num(id), 2359)), you: this.yours(), other: P.dials(id), from: [{ x: st.x - at.x, z: st.z - at.z - ring[2], yaw: st.yaw }, { x: q.x, z: q.z - ring[2], yaw: q.yaw }], kind, holds: g.shell.holds, does, ...o }); // prettier-ignore
    this.signed = this.you; // for the evening
    this.you = { does, man: null };
    this.mat = { L, bout: L.bout, ring, ids: ['you', id], men: [null, id ? this.city.folk[this.city.thousand.at(id)] : null], stripped: [], marks: [], done }; // prettier-ignore
    this.#enters(L.bout.men[0]);
    return true;
  }
  // One thing done with one's own hands (pittoil.js), or null: it is left off.
  toils(T) {
    const { g, toil: O } = this,
      { st } = g;
    if (O === T) return;
    this.toil = T;
    if (O && !O.over) O.ends();
    if (this.toil !== T) return; // it has led to something else
    if (T && !this.was) {
      this.was = { first: st.first, back: st.back, high: st.high };
      g.view(false);
    }
    if (T) {
      st.back = T.back ?? (T.held ? 2.8 : 3.3);
      if (T.held) Object.assign(st, { yaw: T.yaw + T.look[0], pitch: T.look[1], high: T.look[2] });
      if (T.held) g.one.yaw = T.yaw;
    } else if (this.was) {
      Object.assign(st, { back: this.was.back, high: this.was.high });
      if (!this.boxing) g.view(this.was.first);
      this.was = null;
    }
  }
  // It goes on for so long.
  #mats(dt) {
    const { mat, g } = this,
      { L, bout } = mat,
      me = this.you.man.i;
    L.step(dt);
    for (const n of L.news.splice(0)) g.hint(n.text, n.secs);
    for (const n of bout.news.splice(0)) {
      if (n.what === 'hit') g.sound.thud?.(0.22 + 0.5 * n.hard);
      else if (n.what === 'blocked') g.sound.thud?.(0.15);
      else if (n.what === 'down') g.sound.thud?.(1);
      if (n.what === 'hit' && n.who !== me) this.you.felt = max(this.you.felt ?? 0, n.hard);
    }
    if (!L.over) return;
    // whoever lies there is given the time to
    if (L.over.how === 'down' && (mat.lies = (mat.lies ?? 0) + dt) < 4) return void bout.step(dt);
    this.#leaves();
    this.mat = null;
    this.you = this.signed ?? null;
    g.life.now?.told?.(`On the sand (${L.kind}): ${L.over.how}`);
    mat.done?.(L.over, bout, L);
  }
  // In place of walking, and of the buttons. want: { x: to the right, z: backwards }. Returns whether it was for the ring.
  walks(dt, want) {
    if (this.toil) return this.toil.walks(dt, want);
    if (!this.boxing) return false;
    const { you, g } = this,
      { st, body } = g,
      { at } = g.vale.rooms.now,
      { ring } = this.bouts,
      { man: M, does } = you,
      n = st.yaw - M.yaw + 0.3; // a little from the side, so that one's own back is not in the way
    // the stick goes by what is seen, and they box by where the other one is
    does.on = -want.z * cos(n - 0.3) + want.x * sin(n - 0.3);
    does.by = want.x * cos(n - 0.3) + want.z * sin(n - 0.3);
    Object.assign(st, { x: at.x + ring[0] + M.x, y: at.y + ring[1], z: at.z + ring[2] + M.z });
    body.vx = body.vz = body.vy = 0;
    if (M.mode === 'box') st.yaw -= (n - 2 * PI * Math.round(n / (2 * PI))) * (1 - exp(-2.2 * dt));
    if (you.felt) {
      body.dip = max(body.dip, 0.3 * min(1, you.felt));
      you.felt = 0;
    }
    return true;
  }
  strike() {
    if (this.toil) return (this.toil.press(), true);
    if (!this.boxing) return false;
    const { does, man: M } = this.you,
      near = (M.D ?? 2) < 0.92,
      l = M.o.style === 'sticks' ? (does.guard ? ['poke', 'lowstick'] : ['stick', 'poke', 'stick', 'lowstick']) : does.guard ? (near ? ['dig', 'bodycross'] : ['bodyjab', 'bodycross']) : near ? ['hook', 'cross', 'hook', 'uppercut'] : ['jab', 'cross', 'jab', 'jab', 'cross']; // prettier-ignore
    does.next = l[this.you.n++ % l.length];
    return true;
  }
  push() {
    if (this.toil) return true;
    if (!this.boxing) return false;
    const { does, man: M } = this.you;
    // with the stick back it is a foot into the belly, to one side one into the thigh
    does.next = M.o.style === 'sticks' ? 'stick' : does.on < -0.45 ? 'frontkick' : abs(does.by) > 0.55 ? 'legkick' : (M.D ?? 2) < 0.8 ? 'uppercut' : 'swing'; // prettier-ignore
    return true;
  }
  guard(on) {
    if (this.toil) return true;
    if (!this.boxing) return false;
    const { does } = this.you;
    does.guard = on;
    if (on) does.dodge = true;
    return true;
  }
  #over() {
    const { now, rules: P, g } = this,
      { over } = now.bout,
      { b } = now;
    if (this.show || (now.done && !now.order?.ends)) return;
    if (b.kind === 'order' && !now.order) return void Object.assign(now, { done: Infinity, order: { t: 0, won: over.won === 0 }, heat: 0.5 }); // prettier-ignore
    if (now.order) over.spared = now.order.spared;
    now.done = 9; // they lie there and are carried, he goes round with his arms up
    const s = P.settle(b, over);
    if (this.you?.man) g.life.now?.told?.(`The bout, ${floor(now.bout.t / 60)} minutes: ${over.won === this.you.man.i ? 'won' : 'lost'}, ${over.how}`); // prettier-ignore
    P.watched = null;
    if (this.you?.man) P.back.comes(this.you.man);
    else for (const id of [b.a, b.b]) P.back.name.saw(id); // and one has seen how they do it
    now.heat = now.order ? 0.02 : 1;
    if (now.order) return void (now.order = null);
    if (!s) return;
    const mine = P.s.you.bets.filter(o => o.day === P.s.night.day && o.k === b.k),
      got = mine.reduce((n, o) => n + (o.got ?? 0), 0);
    if (this.you) {
      const won = s.won === 'you';
      if (over.beaten) P.s.you.won = (P.s.you.won ?? 0) + over.beaten;
      g.hint(
        over.how === 'cheated' && !won
          ? 'They throw you out by the door for barrels. Do not come back this week, they say, or next.'
          : over.beaten !== undefined
            ? won
              ? `Five. They do not shout, for a moment. Then they do. ${s.prize} coin at the slate, and nobody is ever going to believe you.`
              : `${over.beaten ? `You got as far as number ${over.beaten + 1}` : 'It was to have been five'}. There is something for each at the slate.`
            : won
              ? `They shout a name. It is nearly yours. ${s.prize} coin at the slate.`
              : 'The sand is cooler than one would think.',
        8,
      );
      if (!won) g.st.hp = max(0.12, g.st.hp - 0.35);
      this.you.over = won ? 'won' : 'lost';
    } else if (mine.length)
      g.hint(got ? `${P.name(s.won)} wins. There are ${got} coin for you at the slate.` : `${P.name(s.won)} wins. Yours was the other one.`, 7); // prettier-ignore
    else g.hint(`${P.name(s.won)} wins it.`, 5);
  }
  // For whoever lives there and never goes out: the ropes come down for a great night, and are put up again.
  again() {
    const { g, now } = this;
    if (!now || now.bout || now.great === this.great) return;
    g.vale.rooms.again();
    g.camera.snap?.();
  }
  // One of the two lies there, up there somebody waits, and it is very quiet. Whoever stands does it, or does not.
  #order(dt) {
    const { now, g, rules: P } = this,
      { order: o, bout } = now,
      { s } = P.order,
      friend = P.name(s.friend).replace(/,.*$/, ''),
      says = (t, text) => o.t >= t && o.t - dt < t && g.hint(text, 7);
    o.t += dt;
    if (o.does) {
      if (bout.last !== 'done' || bout.since < 5) return;
      o.ends = true;
      this.#over();
    } else if (o.won) {
      says(0.5, `${friend} does not get up. Something falls into the sand beside you, and it is a knife.`);
      says(13, `“Well?” says ${s.name}, up there. It is not loud. It does not have to be.`);
      if (o.t > 34) this.#spares();
    } else {
      says(1, `You hear ${friend} breathe. You hear the knife come down into the sand.`);
      if (o.t < 7) return;
      // whoever would have gone a long way does not go that way
      if (P.back.likes(s.friend, 'you') > 0.8) return this.#spares();
      ((o.does = true), bout.finishes());
    }
  }
  #spares() {
    const { order: o } = this.now;
    if (o.does) return;
    o.spared = o.ends = true;
    this.#over();
    this.now.done = 1.5;
  }
  // Those who have come for that evening alone: whoever ordered it, at the rail, and two who see to it.
  #lords(l) {
    const { now, city, rules: P } = this,
      O = P?.order;
    if (!O?.s || !P.s.night?.bouts.some(b => b.kind === 'order') || P.s.night.day !== now.day) return l;
    const { s } = O,
      court = this.g.roads.trade.courts[s.side],
      who = court?.who(s.by);
    if (!who) return l;
    now.lords ??= [0, 1, 2].map(i => {
      const p = { ...city.folk[900 + i].p, id: 930001 + i, health: 1, dead: false, ...(i ? { job: 'guard', kit: { gear: GEAR.spear, wear: WEAR.helmet | WEAR.plates } } : { name: who.name, born: -court.age(who), grows: who.grows, rank: 1, trade: 'landlord', sex: who.sex }) }; // prettier-ignore
      if (!i) (city.world.style ??= { set: {}, own: [] }).set[p.id] = court.fashion.set(who);
      return { i: 1901 + i, p, q: () => 0.5 };
    });
    const { V } = now,
      rail = V.spots.high.filter(q => !(q.row > 6) && !q.back && !q.seat),
      d = (a, b) => hypot(a.x - b.x, a.z - b.z),
      // where one sees them from the gate
      gate = { x: V.spots.gate[1][0], z: V.spots.gate[1][2] },
      at = rail.sort((a, b) => abs(a.x) * 0.5 + d(b, gate) - abs(b.x) * 0.5 - d(a, gate))[0],
      side = i => ({ ...at, x: at.x + i * cos(at.yaw) * 0.75, z: at.z - i * sin(at.yaw) * 0.75 });
    if (!at) return l;
    return [...l.filter(e => !e.q || abs(e.q.y - at.y) > 1 || d(e.q, at) > 1.5), ...now.lords.map((m, i) => ({ m, q: i ? side(2 * i - 3) : at, as: i ? 'guard' : 'lord' }))]; // prettier-ignore
  }
  inside(dt) {
    const { now, g, city } = this,
      { rooms } = g.vale;
    if (!now || rooms.now?.club !== this) return;
    g.life.now?.there?.();
    if (now.great !== this.great && !now.bout && !this.turns) {
      this.turns = true;
      g.shell.blink(() => ((this.turns = false), this.again()));
    }
    const { deep } = g.stage,
      { at } = rooms.now,
      { V } = now;
    if (deep && !deep.objects.includes(this.group)) {
      deep.objects.push(this.group);
      deep.before = () => this.crowd.settle();
    }
    if (dt > 0) {
      this.#bill(dt);
      if (now.bout) this.#goes(dt);
      if (this.mat) this.#mats(dt);
      if (this.toil) {
        this.toil.t += dt;
        this.toil.step(dt);
      }
    }
    this.beasts.update(dt);
    if ((now.look -= dt) < 0 || !now.seats) {
      now.look = 6;
      this.#seat();
    }
    const t = g.stage.U.uTime.value,
      { bout, b } = now,
      l = [],
      look = (m, o) => ({ ...city.people.look(city.world, m.p, { gear: GEAR.none, plain: true, ...o }) });
    // whoever is in the ring sees themselves from behind, which on a great night is from among the people: nobody's head is in the way
    const { eye } = g.stage,
      hides = (this.boxing || this.show) && now.great,
      clear = o => !hides || abs(o.y + 1.4 - eye.y) > 1.2 || hypot(o.x - eye.x, o.z - eye.z) > 1.5;
    this.behind.lamps();
    this.behind.keeps();
    // from the one one does not see much of the other, and nothing of it from far away
    const { z } = this.behind;
    now.back.visible = z > -9 && !(this.boxing && !this.mat);
    now.front.visible = z < 7;
    for (const e of z > 1.5 ? [] : now.seats) {
      if (e.by) {
        const o = (e.body ??= this.#stander(e, look, at));
        e.by.up = this.#minds(e, t);
        this.#yields(o, g.st, dt);
        if (clear(o)) l.push(o);
        continue;
      }
      if (e.as === 'ring') {
        const o = this.#wall(e, look, at, t, dt);
        if (clear(o)) l.push(o);
        continue;
      }
      const { m, q, as } = e,
        a = this.#does(e, t);
      if (as === 'second' && this.toil?.what === 'corner' && this.toil.i === 0) continue; // they have made room
      l.push({
        ...(e.look ??= look(m)),
        x: at.x + q.x,
        y: at.y + q.y,
        z: at.z + q.z,
        yaw: q.yaw + (as === 'low' || as === 'mid' ? 0.12 * sin(t * (0.5 + 0.4 * e.fire) + m.i) : 0),
        act: a,
        seat: a === 'cheers' || a === 'shakesfist' ? undefined : q.seat,
        high: q.high,
        d: hypot(at.x + q.x - g.st.x, at.z + q.z - g.st.z),
      });
    }
    this.crowd.also = [];
    if (bout?.blade) {
      const { x, y, z, way, lies } = bout.blade;
      this.#knife([at.x + V.ring[0] + x, at.y + V.ring[1] + y, at.z + V.ring[2] + z], lies ? [way[0], 0, way[2]] : way, lies ? 0 : (t * 9) % 1); // prettier-ignore
    }
    if (this.toil?.body && dt >= 0) this.#busy(l, look);
    for (const w of [
      bout && {
        bout,
        ring: V.ring,
        men: now.men,
        ids: now.ids,
        stripped: now.stripped,
        marks: (now.marks ??= []),
      },
      this.mat,
    ])
      // prettier-ignore
      w?.bout.men.forEach((M, i) => {
        if (i && w.L?.alone) return; // a sack, which hangs there anyway
        const o = M.look,
          m = w.men[i],
          // bare to the waist, and marked where something has got through
          gore = (w.marks[i] = beaten(M.wounds, w.bout.t, 0.23 + 0.41 * i, w.marks[i])),
          clothed = w !== this.mat && b?.kind === 'women',
          worn = clothed ? 0 : WEAR.bare,
          who = m
            ? (w.stripped[i] ??= (clothed ? this.#rags : this.#strips)(look(m, { worn: 0 }), M.team))
            : (w.stripped[i] ??= w.ids?.[i] === 'you' ? shirt(look(city.folk.find(m => !m.p.dead)), true) : this.#strips(
                {
                  id: -7 - i,
                  tall: 1,
                  folk: 0,
                  // whoever plays, or somebody from another city
                  tone: w.ids?.[i] && w.ids[i] !== 'you' ? hash(b.seed % 65521, 3, 2355) : 0.67,
                  hood: 0,
                  work: 0,
                  sit: 0,
                  stoop: 0,
                  gear: GEAR.none,
                  fit: look(w.men.find(Boolean) ?? city.folk.find(m => !m.p.dead)).fit,
                },
                M.team,
              ));
        this.#blade(M, i, who.id);
        l.push({ ...who, wear: worn, gore, ...o, x: at.x + w.ring[0] + o.x, y: at.y + w.ring[1], z: at.z + w.ring[2] + o.z, d: hypot(at.x + o.x - g.st.x, at.z + w.ring[2] + o.z - g.st.z), boxes: i + 1 }); // prettier-ignore
      });
    if (now.back.visible && dt >= 0) this.behind.people(l, look, dt, t);
    this.#board();
    this.list = l;
    this.crowd.show(l, dt);
  }
  // Whoever plays, at what they do there.
  #busy(l, look) {
    const { toil: T, g, city } = this,
      { st } = g,
      { at } = g.vale.rooms.now,
      { up = 0, ...o } = T.body(),
      near = hypot(st.x - g.stage.eye.x, at.y + up + 1.4 - g.stage.eye.y, st.z - g.stage.eye.z) < 0.75,
      wears = ((this.worn ??= {})[+T.bare] ??= shirt(look(city.folk.find(m => !m.p.dead)), T.bare));
    if (near) return; // nobody is seen from the inside
    l.push({ ...wears, yaw: T.held ? T.yaw : g.one.yaw, ...o, x: st.x, y: T.held ? at.y + T.y + up : st.y, z: st.z, d: 0, boxes: 1 }); // prettier-ignore
  }
  // A knife, by where its point is and which way that goes; turned over once in every way it flies.
  #knife([x, y, z], way, turn = 0, deep = 0) {
    const l = hypot(...way) || 1,
      Y = way.map(v => v / l),
      h = hypot(Y[0], Y[2]) || 1,
      X = [Y[2] / h, 0, -Y[0] / h],
      Z = [X[1] * Y[2] - X[2] * Y[1], X[2] * Y[0] - X[0] * Y[2], X[0] * Y[1] - X[1] * Y[0]],
      [c, s] = [cos(2 * PI * turn), sin(2 * PI * turn)],
      U = Y.map((v, i) => c * v + s * Z[i]),
      W = Z.map((v, i) => c * v - s * Y[i]),
      back = turn ? 0.05 : 0.15 - deep;
    this.crowd.also.push({
      thing: 'knife',
      T: { at: [x, y, z].map((v, i) => v - U[i] * back), X, Y: U, Z: W },
    });
  }
  // The one that has stayed in somebody goes where they go.
  #blade(M, i, id) {
    if (!M.knife) return;
    const s = this.crowd.stuck(id, { part: PART.chest, ...M.knife });
    if (s) this.#knife([s.x, s.y, s.z], s.way, 0, 0.09);
  }
  // Whether it matters to them just now, 0 or 1.
  #minds({ i, as, on, fire }, t) {
    const { heat, fell, bout = null, sport } = this.now;
    if (!bout && !sport) return 0;
    if (fell && t - fell.t < 5 + 4 * fire) return on !== fell.who ? 1 : 0;
    const u = hash(i, floor(t / (1.8 + 2.4 * fire) + 9 * fire), 2356),
      loud = as === 'high' ? 0.6 : as === 'mid' ? 0.9 : 1;
    return u < heat * loud * (0.35 + 0.8 * fire) ? 1 : 0;
  }
  // There is no way through them, except that everybody makes one: whoever plays comes past with their shoulder first.
  #yields(o, st, dt) {
    const dx = o.x0 - st.x,
      dz = o.z0 - st.z,
      d = hypot(dx, dz);
    o.d = d;
    const near = d < 0.75 && abs(o.y - st.y) < 1.2 && !this.boxing ? 0.75 - d : 0;
    if (!near && !o.gives) return;
    const k = 1 - exp(-7 * dt),
      f = d || 1e-6;
    o.gives = true;
    o.x += (o.x0 + (dx / f) * near - o.x) * k;
    o.z += (o.z0 + (dz / f) * near - o.z) * k;
    if (!near && hypot(o.x - o.x0, o.z - o.z0) < 0.01) ((o.gives = false), (o.x = o.x0), (o.z = o.z0));
  }
  // One of those who are the ropes tonight. They have eyes only for the two in the middle, make room for whoever lies at their feet, and shove.
  #wall(e, look, at, t, dt) {
    const { now, g } = this,
      { V, bout, heat } = now,
      { q, i, fire } = e,
      [cx, , cz] = V.ring;
    if (!e.look) {
      e.look = look(e.m, { plain: true });
      if (e.stranger) Object.assign(e.look, { id: 3000000 + i, tone: hash(i, 2, 2355) });
      e.shoved = -9;
    }
    let x = q.x,
      z = q.z,
      yaw = q.yaw,
      back = 0;
    if (bout) {
      const [a, b] = bout.men.map(m => m.look);
      // where the two are, but nobody turns their back on the ring
      const to = atan2(x - cx - (a.x + b.x) / 2, z - cz - (a.z + b.z) / 2),
        off = to - yaw;
      yaw += max(-0.7, min(0.7, off - 2 * PI * Math.round(off / (2 * PI))));
      for (const m of bout.men)
        if (m.mode === 'down') back = max(back, 0.42 * min(1, max(0, 1.6 - hypot(x - cx - m.look.x, z - cz - m.look.z)))); // prettier-ignore
    }
    e.back = (e.back ?? 0) + (back - (e.back ?? 0)) * (1 - exp(-4 * dt));
    x += sin(q.yaw) * e.back;
    z += cos(q.yaw) * e.back;
    const u = hash(i, floor(t / (1.4 + 2 * fire) + 7 * fire), 2357),
      s = t - e.shoved,
      body = { ...e.look, x: at.x + x, y: at.y + q.y, z: at.z + z, yaw, d: hypot(at.x + x - g.st.x, at.z + z - g.st.z) }; // prettier-ignore
    if (s >= 0 && s < 1.3) body.plays = { name: 'shovesin', t: s, mirror: !!(i & 1) };
    else if (now.order || (now.done && now.b?.kind === 'order')) body.act = 'idle-listening';
    else body.act = u < 0.55 * heat * (0.5 + fire) ? (u < 0.22 * heat ? 'cheers' : 'jeers') : 'braces';
    return body;
  }
  // Somebody has come flying at the wall, or been thrown off it: those it was do it, none of them quite when the others do.
  #shoves(x, z, hard, t) {
    const { now } = this,
      [cx, , cz] = now.V.ring;
    for (const e of now.seats)
      if (e.as === 'ring' && hypot(e.q.x - cx - x, e.q.z - cz - z) < 0.72 + 0.25 * hard && t - e.shoved > 0.9)
        e.shoved = t - 0.3 + 0.16 * hash(e.i, floor(t * 3), 2358);
  }
  // Hose, a rope to hold them up, and rags round the shins: one of them in something red, so that people know whom they are shouting at.
  #strips(o, i) {
    const fit = [...(o.fit ?? [0, 0, 0, 0, 0, 0, 0, 0])];
    fit[0] = KIT.strips | KIT.rope | KIT.stripped;
    fit[1] = i ? 0x59626b : 0x8a3325;
    fit[2] = 0x9a8a6a;
    fit[5] = 0;
    return { ...o, fit, hood: 0 };
  }
  // The women keep on what they came in, with the sleeves up and something tied over the hair; and one side has it in red.
  #rags(o, i) {
    const fit = [...(o.fit ?? [0, 0, 0, 0, 0, 0, 0, 0])];
    fit[0] = (fit[0] & ~(KIT.shawl | KIT.cloak | KIT.cowl | KIT.apron)) | KIT.rope | KIT.kerchief;
    if (!i) fit[1] = 0x8a3325;
    return { ...o, fit, hood: 0 };
  }
  // The fight goes on for so long, and the house with it.
  #goes(dt) {
    const { now, g } = this,
      { bout, V } = now,
      { at } = g.vale.rooms.now;
    if (now.order) this.#order(dt);
    if (now.done) {
      bout.step(dt);
      bout.news.length = 0;
      now.heat = max(now.b?.kind === 'order' ? 0.02 : 0.35, now.heat - 0.06 * dt);
      if ((now.done -= dt) <= 0) {
        if (this.you?.man) this.#leaves();
        now.bout = now.done = now.b = null;
        now.calm = 14;
        now.seats = null;
      }
      return;
    }
    if (now.behind > 0) {
      const until = performance.now() + 7;
      while (now.behind > 0 && !bout.over && performance.now() < until) {
        bout.step(0.1);
        now.behind -= 0.1;
        bout.news.length = 0;
      }
    } else bout.step(dt);
    const far = this.show ? 2.5 : hypot(at.x - g.st.x, at.z + V.ring[2] - g.st.z);
    for (const n of bout.news) {
      if (n.what === 'hit') {
        now.heat = min(1, now.heat + 0.1 + 0.3 * n.hard);
        g.sound.thud?.((0.25 + 0.6 * n.hard) / (1 + (far / 5) ** 2));
      } else if (n.what === 'shoved') {
        now.heat = min(1, now.heat + 0.12);
        this.#shoves(...n.part, n.hard, g.stage.U.uTime.value);
        g.sound.thud?.((0.2 + 0.25 * n.hard) / (1 + (far / 5) ** 2));
      } else if (n.what === 'blocked') g.sound.thud?.(0.16 / (1 + (far / 5) ** 2));
      else if (n.what === 'missed') now.heat = min(1, now.heat + 0.03);
      else if (n.what === 'down') {
        now.heat = 1;
        now.fell = { who: bout.men[n.who].team, t: g.stage.U.uTime.value };
        g.sound.thud?.(1.2 / (1 + (far / 6) ** 2));
      } else if (n.what === 'over') now.heat = 1;
      else if (n.what === 'up') now.heat = min(1, now.heat + 0.4);
      else if (n.what === 'round' && this.you?.man && bout.round > 1)
        g.hint(`Round ${bout.round}. Up to the line.`, 3);
      if (n.what === 'found' || n.what === 'stabbed' || n.what === 'sliced') now.heat = 1;
      this.#foul(n);
      if (this.you?.man && n.who === this.you.man.i && n.what === 'broken') g.hint('Something in your hand goes, like a dry stick. It will not hit any more.', 5); // prettier-ignore
      if (this.you?.man && (n.what === 'down' ? n.who === this.you.man.i : n.what === 'hit' && n.who !== this.you.man.i)) this.you.felt = max(this.you.felt ?? 0, n.hard); // prettier-ignore
    }
    bout.news.length = 0;
    if (this.you?.man && bout.stage === 'rests' && now.helped !== bout.round) ((now.helped = bout.round), this.behind.helps(bout, this.you.man.i)); // prettier-ignore
    now.heat += ((bout.stage === 'boxes' ? 0.3 : 0.15) - now.heat) * (1 - exp(-0.22 * dt));
    if (bout.over) return this.#over();
    if (bout.n === undefined || bout.n === now.at) return;
    this.#pair();
    now.heat = 1;
    now.fell = null;
    const left = 5 - bout.n;
    if (this.you?.man) {
      Object.assign(this.you, { man: bout.men[0] });
      bout.men[0].you = this.you.does;
    }
    g.hint(`${['', 'One', 'Two', 'Three', 'Four'][bout.n]} down. ${left === 1 ? 'The last one gets up, and has been watching.' : `There are ${left} left, and the next one is not tired.`}`, 5); // prettier-ignore
  }
  // What is against the rules, as far as whoever looks on or stands there can tell.
  #foul({ what, who, part }) {
    if (who === undefined || this.show) return;
    const { now, g } = this,
      me = this.you?.man?.i,
      name = this.#called(who),
      says = {
        found: who === me ? '“What have you got there? WHAT HAS HE GOT THERE?” Everybody can see it.' : `Somebody shouts, and then everybody. ${name} has ${part === 'club' ? 'a club in the belt' : 'brass in that rag'}.`, // prettier-ignore
        stabbed: who === me ? 'Something hits you from behind the lamps. There is a handle in you.' : `A knife has come out of the crowd. It is in ${name}. Nobody stops the bout.`, // prettier-ignore
        sliced: who === me ? 'Something cold goes past, and you are open from there to there.' : `A knife has come out of the crowd. ${name} is cut, and still stands.`, // prettier-ignore
        pulled: who === me ? '“This will hurt,” says whoever holds you, when it already has. The knife is out.' : null, // prettier-ignore
        foul: who === 1 - me && part === 'club' ? 'That was no hand.' : who === me && now.bout.men[me].noticed > 0.55 * now.bout.eyes ? 'Some of those at the rail are looking at your hand, and not at him.' : null, // prettier-ignore
      }[what];
    if (says) g.hint(says, 5);
  }
  // What somebody in the crowd does just now. It goes in waves, but nobody does it at the same moment as the next.
  #does(e, t) {
    const { now } = this,
      { m, as, q, on, fire } = e,
      u = hash(m.i, floor(t / (2.6 + 3.5 * m.q(33)) + 9 * m.q(34)), 2349);
    if (e.mug > t) return q.seat ? 'drink' : 'quaff';
    if (e.thirsty) return u < 0.65 ? 'cheers' : 'idle-listening';
    if (as === 'bar') return u < 0.6 ? 'interact' : 'idle-subtle';
    if (as === 'book') return u < 0.5 ? 'idle-listening' : 'idle-talking';
    if (as === 'second' || as === 'guard') return 'idle-listening';
    if (as === 'owner') return now.fell && t - now.fell.t < 6 ? (now.fell.who === e.side ? 'gawks' : 'cheers') : u < 0.5 ? 'shakesfist' : 'gawks'; // prettier-ignore
    if (as === 'lord') return u < 0.5 ? 'idle-foldarms' : 'idle-subtle';
    const { heat, fell } = now,
      bout = now.bout ?? now.sport,
      felt = fell && t - fell.t < 5 + 3 * fire;
    if (bout && felt) {
      // their man is on his back, or the other one's
      if (on !== fell.who) return as === 'high' && u < 0.4 ? 'clapping' : 'cheers';
      return u < 0.4 ? 'shakesfist' : u < 0.75 ? 'gawks' : 'idle-listening';
    }
    const loud = as === 'low' ? 1 : as === 'mid' ? 0.7 : 0.4;
    if (bout && u < heat * loud * (0.4 + 0.8 * fire))
      return u < 0.35 * heat ? 'cheers' : u < 0.5 * heat ? 'shakesfist' : 'clapping';
    if (q.seat) return u < 0.3 ? 'drink' : u < 0.55 ? 'sitting-talking' : 'sitting-idle';
    if (u > 0.8 && as !== 'high') return 'quaff';
    if (!bout) return u < 0.55 ? 'idle-talking' : 'idle-listening';
    return u < 0.68 ? 'idle-listening' : 'idle-talking';
  }

  // ---------------------------------------------------------------- what can be done
  hands(st, l) {
    const { p, city, g } = this,
      P = p && this.rules;
    if (!P) return;
    let least = null;
    for (const o of city.people.list)
      if (o.d < 1.7 && !o.dead && o.world === city.world && (!least || o.d < least.d)) least = o;
    if (least) this.meets(least, l);
    this.#market(st, l);
    if (abs(st.y - p.d.y) > 2) return;
    const [x, z] = this.local(st.x, st.z),
      { spots } = p.plan;
    if (hypot(x + 2.35, z - DOOR.z + 0.7) < 1.5)
      l.push({ d: 0.7, label: 'Read the bill', act: () => booth(g, this).bill() });
    const D = city.folk[KEEPER];
    if (hypot(x - spots.doorman[0].x, z - spots.doorman[0].z) < 1.9 && D?.B?.place === 'pit')
      l.push({ d: 0.5, label: 'Talk to whoever keeps the door', act: () => booth(g, this).door() });
  }
  // Whoever plays has beaten one of the city's people so that they will not box for so many days.
  beaten(p, days) {
    const P = this.rules,
      m = P && this.city.folk[p.id - 1];
    if (m?.p !== p || !P.hurts(this.city.thousand.mind(m.i), days, 'you')) return;
    this.g.hint(
      `${P.name(this.city.thousand.mind(m.i))} was to box tonight. Somebody will be one short.`.replace(
        ',,',
        ',',
      ),
      6,
    );
  }
  // Whoever has been sent for barley finds it where everything is sold.
  #market(st, l) {
    const { city, g } = this,
      { work } = this.rules.back,
      E = work.errand;
    if (!E || E.got || this.hour > 0.62) return;
    const d = min(...city.stalls.map(s => hypot(city.at.x + s.x - st.x, city.at.z + s.z - st.z)));
    if (d > 3.4) return;
    l.push({ d: d * 0.3, label: `Buy barley for the pit, ${E.price} coin`, act: () => {
      if (work.buys()) g.hint(E.coin ? '“For the pit? Then you will have been told not to pay four.” A sack, as heavy as somebody small. There is a coin left in your hand.' : 'A sack, as heavy as somebody small. It has cost everything they gave you.', 7); // prettier-ignore
    } }); // prettier-ignore
  }
  // Those one meets anywhere in the city: a word about the pit, a pass, an offer. o: a body of city.people's list. Pushes onto l what there is.
  meets(o, l) {
    const P = this.rules,
      m = P && this.city.folk[o.p.id - 1];
    if (!m || m.p !== o.p) return;
    const id = this.city.thousand.mind(m.i),
      pass = P.s.passes.find(q => q.id === id && this.hour < OPEN + 0.07);
    if (pass) l.push({ d: o.d * 0.8, label: 'Ask about the pass', act: () => booth(this.g, this).pass(id) });
    else if (P.has(id)) l.push({ d: o.d * 1.02, label: 'Ask about the pit', act: () => booth(this.g, this).word(id) });
    else if ((P.s.you.known >= 0.5 || this.looking === floor(this.g.date())) && P.fits(id) && !m.p.dead) l.push({ d: o.d * 1.15, label: 'Ask whether they would box', act: () => booth(this.g, this).asks(id) }); // prettier-ignore
  }
  within(st) {
    const { now, g } = this,
      { at } = g.vale.rooms.now,
      P = this.rules,
      l = [];
    if (!now) return l;
    if (this.toil) {
      this.toil.within(l);
      if (this.toil.held && !l.length)
        l.push({ d: 0, label: 'Enough for now', act: () => this.toil?.ends() });
      return l;
    }
    if (this.mat) {
      if (this.mat.L.kind !== 'meant' && !this.mat.L.over) {
        // twice, for it is easily pressed by whoever is hitting everything there is
        const { mat } = this,
          sure = mat.L.t < (mat.sure ?? -1);
        l.push({ d: 0, label: sure ? 'Yes, enough' : 'Enough for now', act: () => (sure ? mat.L.ends('left') : (mat.sure = mat.L.t + 3)) }); // prettier-ignore
      }
      return l;
    }
    if (this.boxing) {
      const { stage, over } = now.bout;
      if (now.order?.won && !now.order.does && now.order.t > 2) {
        l.push({ d: 0, label: 'Take the knife', act: () => ((now.order.does = true), now.bout.finishes()) });
        l.push({ d: 0.1, label: 'Let it lie', act: () => this.#spares() });
      }
      if (stage === 'rests' && !over && now.b?.kind !== 'order') l.push({ d: 0, label: 'Give up', act: () => now.bout.yields(this.you.man.i) }); // prettier-ignore
      if (stage === 'boxes' && this.you.man.hides === 'club') l.push({ d: 0, label: 'Out with the club', act: () => (this.you.does.next = 'club') }); // prettier-ignore
      return l;
    }
    const { spots } = now.V,
      near = (q, r, label, act) => {
        const d = hypot(at.x + q.x - st.x, at.z + q.z - st.z);
        if (d < r && abs(at.y + q.y - st.y) < 1.2) l.push({ d: d * 0.4, label, act });
      };
    if (P) this.behind.within(l);
    if (P && this.open) {
      near(
        spots.book.find(q => q.ask),
        1.3,
        'Go to the slate',
        () => booth(g, this).bets(),
      );
      for (const q of spots.bar) near(q, 0.9, 'Ask for a beer', () => this.#beer(st));
      if (this.behind.lives) this.behind.evening(l);
      const [x, y, z] = spots.gate[1];
      if (this.you && !this.you.ready && now.asked)
        near({ x, y, z }, 1.8, 'Climb down into the ring', () => (this.you.ready = true)); // prettier-ignore
      else if (this.early)
        near({ x, y, z }, 1.8, 'Say that you are ready', () => (Object.assign(this.early, { at: this.hour, called: true }), (now.calm = min(now.calm, 1)), this.g.hint('“Then get in,” they say. “Nobody here has ever complained that it was too soon.”', 4))); // prettier-ignore
      else near({ x, y, z }, 1.5, 'Offer to box', () => booth(g, this).ring());
    }
    // whoever is nearest, or in a full house there would be twenty of them to choose from
    let least = null;
    for (const o of this.list)
      if (o.d < 1.5 && !o.boxes && abs(o.y - st.y) < 1 && !(o.d >= least?.d)) least = o;
    // after everything else there is to do
    if (!Friends.wanted() && this.behind.z < 0)
      l.push({ d: 1.6, label: 'Watch fight after fight', act: () => g.watch.fights(this) });
    if (least && this.behind.z < 0) l.push({ d: least.d, label: 'Talk', act: () => this.#talk(now.seats.find(e => (e.body ?? e.look)?.id === least.id)) }); // prettier-ignore
    return l;
  }
  #talk(e) {
    const T = e && !e.stranger && this.rules?.back.s.takers.find(T => this.city.thousand.at(T.id) === e.m.i);
    if (T) return booth(this.g, this).takes(T);
    const s = SAYS[e?.as] ?? SAYS.low;
    this.g.hint(
      `${(!e?.stranger && e?.m.p.name) || 'Somebody'}: “${s[((e?.m.i ?? 0) + (this.said = (this.said ?? 0) + 1)) % s.length]}”`,
      5,
    );
  }
  #beer(st) {
    if (st.bag.coin < 1) return this.g.hint('“This is a house of business.”', 4);
    st.bag.coin--;
    this.rules.s.house.coin++;
    st.hp = min(1, st.hp + 0.03);
    this.g.hint('Half of it is in the mug. The other half is on somebody’s back.', 4);
  }
  spots() {
    const { p, now, g } = this,
      { rooms } = g.vale;
    if (now && rooms.now?.club === this) {
      const { at } = rooms.now,
        n = min(1, this.list.length / 60);
      return [
        {
          kind: 'crowd',
          x: at.x,
          y: at.y + 1,
          z: at.z + SIZE.ZC,
          loud: n * (0.45 + 0.75 * now.heat),
          near: 7,
        },
      ];
    }
    if (!p?.d || rooms.now || !this.open) return [];
    // from the street: a wall that shouts now and then
    const t = g.stage.U.uTime.value;
    return [{ kind: 'crowd', x: p.d.x, y: p.d.y + 6, z: p.d.z, loud: 0.3 + 0.35 * max(0, sin(t * 0.31) * sin(t * 0.83)) ** 2, near: 6 }]; // prettier-ignore
  }

  // The way in, whether or not anybody has come near enough yet for there to be one.
  opens() {
    if (!this.p) this.#stands();
    return (this.p.w ??= this.g.vale.rooms.add(this.p.way, null, () => this.#in()));
  }
  // For the menu and the tools.
  stops() {
    const { city, g } = this;
    if (!this.p && !this.#stands()) return []; // a city far away is not built yet, but it is known where everything will stand
    const see = (x, z, X, Z) => {
        const [a, b] = this.world(x, z),
          [c, d] = this.world(X, Z);
        return { x: a, z: b, yaw: atan2(a - c, b - d), pitch: 0.12 };
      },
      late = h => {
        g.st.T = floor(g.st.T) + h;
        this.bribed = floor(g.date());
      };
    return [
      [`${city.title}, before the fighting pit`, () => see(-3.4, DOOR.z - 2.1, 0.4, DOOR.z + 0.3)],
      [
        `${city.title}, in the fighting pit`,
        () => {
          late(0.6);
          return { inside: 0, z: 5.2, from: see(0, DOOR.z - 1.2, 0, 0), door: () => this.p.w };
        },
      ],
      [
        `${city.title}, a great night in the fighting pit`,
        () => {
          // the next evening on which nobody has come yet is made one
          g.st.T = floor(g.st.T) + (g.st.T % 1 > OPEN - 0.03 ? 1 : 0) + 0.5;
          g.living.advance(g.date());
          this.rules?.makes();
          late(0.6);
          g.living.advance(g.date());
          return { inside: 0, z: 5.2, from: see(0, DOOR.z - 1.2, 0, 0), door: () => this.p.w };
        },
      ],
    ];
  }
}
