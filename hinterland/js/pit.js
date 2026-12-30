// The fighting pit of a city as one meets it: where it stands, who is let in, who stands where in it of an evening, what they shout, and the bout itself, blow by blow.
// The house is base/pithouse.js, its people and its money base/pit.js, the boxing base/boxing.js. One for each city that has one (city.js): city.pit.
// From the street it is a front with somebody before the door. Behind the door it is a room of its own (base/rooms.js): nothing of the city is drawn meanwhile, and that
// is what pays for a hundred people. They are the city's own; who has nothing to lose stands below, and whoever has something, higher up.
// A bout that is really seen is fought out by boxing.js. Which one it will be is looked for beforehand, in spare moments: one that ends as it would have ended
// with nobody there, so that a city is the same whether somebody has looked or not. Only whoever gets into the ring themselves changes how it goes.
import * as THREE from 'base/vendor/three.module.min.js';
import { Mason } from 'base/blocks.js';
import { Bout } from 'base/boxing.js';
import { KIT, sexOf } from 'base/clothes.js';
import { Crowd, GEAR, WEAR } from 'base/crowd.js';
import { rough } from 'base/handmade.js';
import { OPEN, SHUT, SLOT, ROUNDS } from 'base/pit.js';
import { front, inside, DOOR, SIZE } from 'base/pithouse.js';
import { hash } from 'base/random.js';
import { spare } from 'base/spare.js';
import { DESKS } from './desks.js';
import { booth } from './game/booth.js';

const { sin, cos, abs, hypot, floor, min, max, atan2, PI, exp } = Math,
  DAY = 1800,
  MOST = 172, // bodies in there
  KEEPER = 737, // the four who work there: at the door, at the barrels, at the slate, in the corners. They are at home nowhere else in the city's day
  SAYS = {
    low: ['Hit him! No, the other one!', 'I had him at two to one. I had a house, once.', 'Do not lean on the plank. The plank is new. It is always new.', 'Mind my beer. Mind my BEER.', 'He bit me, in the spring. Lovely man otherwise.', 'My wife thinks I am at church. My wife is up there.'], // prettier-ignore
    mid: ['You see the feet from here. It is all in the feet.', 'He drops the left when he is tired. Watch.', 'I only come for the company.', 'They say one of them is paid. They always say that.'], // prettier-ignore
    high: ['The air is better up here. It could hardly be worse.', 'I do not look when they fall. I look directly afterwards.', 'My husband owns half of the one on the left.', 'One of them bowed to me once. He had no teeth. It was charming.'], // prettier-ignore
    door: { known: 'You are all right. In you go.', pass: 'That is Tuesday’s. But it is a good pass. In.', boxes: 'They are waiting for you. Do you want a stool, or a priest?', 'one short': 'We are one short tonight. If you have two hands you can come in.' }, // prettier-ignore
  };

export class PitHouse {
  constructor(city) {
    this.city = city;
    this.p = null;
    this.list = [];
    this.now = null;
    this.next = null; // the bout that is being looked for
    this.you = null;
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
      key = `${day}/${N ? N.bouts.map(b => b.a + b.b).join() + N.came : ''}/${P?.s.passes.length}`,
      had = this.guests;
    if (had?.key === key && had.folk === folk) return had;
    const of = new Map(),
      G = (this.guests = { key, folk, of, day, men: [], low: [], mid: [], high: [] });
    if (!folk.length) return G;
    for (let n = 0; n < 4; n++) of.set(KEEPER + n, { as: ['door', 'bar', 'book', 'second'][n], n });
    if (!N?.bouts.length) return G;
    const ids = N.bouts.flatMap(b => [b.a, b.b]);
    for (const id of ids) {
      const i = thousand.at(id);
      if (i >= 0 && !of.has(i)) (of.set(i, { as: 'man', id }), G.men.push(i));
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
      if (G[up].length >= { low: 96, mid: 36, high: 38 }[up]) return;
      G[up].push(m);
      of.set(m.i, { as: up, sure, late: hash(m.i, day, 2343) });
    };
    for (const q of P.s.regs) {
      const m = folk[thousand.at(q.id)];
      if (m && (N.came ? N.bouts.some(b => b.bets.some(e => e[0] === q.id)) : hash(m.i, day, 2344) < 0.7))
        come(m, true);
    }
    for (const m of folk) if (m.i >= 104 && m.i < 990 && !city.clubs.of?.is.has(m.i) && hash(m.i, day, 2345) < (sexOf(m.p) === 1 ? 0.17 : 0.34)) come(m); // prettier-ignore
    return G;
  }
  // Where one of them is in the kth stretch of the day, if it is here.
  spot(m, k, part) {
    const { p } = this;
    if (!p || (part < 0.3 && m.i !== KEEPER) || part > SHUT || !this.city.folk.length) return null;
    const o = this.who(floor((k * 6) / 100)).of.get(m.i);
    if (!o) return null;
    const { spots, door } = p.plan,
      at = (q, act, more = {}) => {
        const [x, z] = this.on(q.x, q.z);
        return { x, z, act, yaw: q.yaw + p.turn, gear: GEAR.none, place: 'pit', ...more };
      },
      into = () => at({ ...spots.doorman[0], x: 0, z: door.at(-1)[1] }, 'in', { in: true, via: (p.in ??= door.map(q => this.on(...q))) }); // prettier-ignore
    if (o.as === 'door') return part > 0.36 ? at(spots.doorman[0], 'idle-foldarms') : null;
    if (['bar', 'book', 'second'].includes(o.as)) return part > OPEN - 0.06 ? into() : null;
    if (o.as === 'pass') return part > 0.36 && part < OPEN + 0.07 ? at(spots.wait[o.n % spots.wait.length], 'idle-subtle') : null; // prettier-ignore
    if (o.as === 'man') return part > OPEN - 0.04 ? into() : null;
    return part > OPEN - 0.05 + 0.06 * (o.late ?? 0) && part < SHUT - 0.05 * m.q(36) ? into() : null;
  }
  says(m, n) {
    const o = this.p && this.guests?.of.get(m.i);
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
    return this.open && !!(this.rules.way() || this.bribed === floor(this.g.date()));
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
    if (F?.key !== key) F = this.next = { key, b, n: 0, told: P.foretold(b), men: [b.a, b.b].map(id => P.dials(id)), try: null, seed: null }; // prettier-ignore
    if (F.seed !== null) return true;
    const step = () => {
      F.try ??= new Bout(b.seed + F.n, ...F.men, { rounds: ROUNDS, throws: b.throws });
      for (let i = 0; i < 40 && !F.try.over; i++) {
        F.try.step(0.1);
        F.try.news.length = 0;
      }
      const { over, t } = F.try;
      if (!over && t < 700) return false;
      const fits = over && over.won === F.told.won;
      if (fits) F.any ??= F.n;
      if (fits && t > 110 && t < 430) F.seed = b.seed + F.n;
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
      b = new Mason(p.k);
    let V;
    rough(b, p.k, o => (V = inside(o, { k: p.k, dyes: this.city.kind.dyes })), 0.008);
    this.#ready();
    const m = new THREE.Mesh(b.geometry(), homes.deep),
      group = new THREE.Group();
    group.add(m);
    this.now = { V, seats: null, look: 0, heat: 0.25, bout: null, b: null, t: 0, calm: 0, called: 0 };
    this.g.stage.scene.add(this.group);
    return {
      group,
      solids: b.solids,
      floor: V.floor,
      club: this,
      still: true,
      bright: 1.05,
      near: { x: 0, y: 0, z: 0, w: DOOR.w },
      far: null,
      ambient: [0.05, 0.037, 0.028],
      fog: [0.035, 0.026, 0.017],
      thick: 0.016,
      lamps: V.lamps,
      left: () => {
        m.geometry.dispose();
        this.group.removeFromParent();
        this.crowd.show([], 0);
        this.list = [];
        if (this.you?.man) this.you = null;
        if (this.rules) this.rules.watched = null;
        this.now = null;
      },
    };
  }
  #ready() {
    if (this.crowd) return;
    const { homes } = this.city,
      { U } = homes;
    this.group = new THREE.Group();
    this.crowd = new Crowd(this.g.stage, { max: MOST + 12, uFolk: U.uFolk, uFire: U.uFire, uBounce: U.uBounce, mat: homes.deep, into: this.group }); // prettier-ignore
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
    now.day = day;
    if (P) {
      const low = [...mix(spots.rail, 1), ...mix(spots.floor, 2)];
      put(here(G.low), low, 'low');
      put(here(G.mid), mix(spots.mid, 3), 'mid');
      put(here(G.high), mix(spots.high, 4), 'high');
      const staff = [
        ['bar', spots.serve[0]],
        ['book', spots.book[0]],
        ['second', spots.second[0]],
      ];
      for (const [n, [as, q]] of staff.entries()) if (this.hour > OPEN - 0.05 && this.hour < SHUT && folk[KEEPER + 1 + n]) l.push({ m: folk[KEEPER + 1 + n], q, as }); // prettier-ignore
    }
    // whom they have coin on, if anybody asks them
    for (const e of l) {
      const b = now.b,
        bet = b?.bets.find(o => o[0] === city.thousand.mind(e.m.i));
      e.on = bet ? bet[1] : hash(e.m.i, day * 3 + (b?.k ?? 0), 2347) < 0.5 ? 0 : 1;
      e.fire = hash(e.m.i, 5, 2348); // how soon they shout
    }
    now.seats = l;
  }
  // The bout that is on by the clock, if it is time.
  #bill(dt) {
    const { now, rules: P, g } = this,
      N = P?.s.night;
    if (!N || N.day !== floor(g.date())) return;
    if (now.bout) return;
    now.calm -= dt;
    const b = N.bouts.find(b => b.won === undefined);
    if (!b || this.hour < b.at || now.calm > 0) return;
    const yours = [b.a, b.b].indexOf('you');
    if (yours >= 0) {
      // they wait for whoever has signed on, as long as the evening lasts
      this.you ??= { b, does: { on: 0, by: 0, next: null, guard: false }, man: null };
      if (!this.you.ready) {
        if (!now.asked)
          g.hint('Somebody shouts a name, and it is meant to be yours. Go round to the gate.', 6);
        now.asked = true;
        return;
      }
    }
    if (yours < 0 && !this.#looks(6)) return;
    const men = [b.a, b.b].map(id => (id === 'you' ? this.yours() : P.dials(id)));
    now.b = b;
    now.bout = new Bout(yours < 0 ? this.next.seed : b.seed, ...men, { rounds: ROUNDS, throws: b.throws });
    now.men = [b.a, b.b].map(id => (id === 'you' ? null : this.city.folk[this.city.thousand.at(id)]));
    now.stripped = [];
    now.behind = yours < 0 ? max(0, (this.hour - b.at) * DAY - 6) : 0; // they did not wait for whoever has just come in
    now.seats = null;
    now.count = 0;
    P.watched = b;
    b.begun = true;
    if (yours >= 0) this.#enters(now.bout.men[yours]);
  }
  // What somebody brings along who has never been asked: hands that have learned something in the arena, or have not.
  yours() {
    const { st } = this.g;
    return { skill: min(0.75, 0.3 + 0.05 * (this.rules.s.you.won ?? 0) + 0.02 * min(12, st.kills ?? 0)), strong: 0.55, tough: 0.55, quick: 0.55, heart: 0.8, bold: 0.6, tall: 1 }; // prettier-ignore
  }
  // Whoever plays is in the ring: seen from behind, and turned to the other one by themselves, so that the stick alone is enough.
  #enters(man) {
    const { you, g } = this,
      { st } = g;
    man.you = you.does;
    man.worn = 0.45 * (1 - st.hp); // whatever they came with
    Object.assign(you, { man, was: { first: st.first, back: st.back, high: st.high }, n: 0, felt: 0 });
    st.back = 3;
    g.view(false);
    st.yaw = man.yaw;
    st.pitch = -0.1;
    g.hint('Strike hits, Push hits hard and slowly. Block covers up; with the stick to one side, back or forwards, it is a slip, a lean or a duck.', 9); // prettier-ignore
  }
  #leaves() {
    const { you, g } = this,
      { st } = g,
      { at } = g.vale.rooms.now,
      [x, y, z] = this.now.V.spots.gate[1];
    this.you = null;
    if (!you?.man) return;
    Object.assign(st, { x: at.x + x, y: at.y + y, z: at.z + z, back: you.was.back, high: you.was.high });
    g.view(you.was.first);
  }
  get boxing() {
    return !!(this.you?.man && this.now?.bout);
  }
  // In place of walking, and of the buttons. want: { x: to the right, z: backwards }. Returns whether it was for the ring.
  walks(dt, want) {
    if (!this.boxing) return false;
    const { you, g } = this,
      { st, body } = g,
      { at } = g.vale.rooms.now,
      { ring } = this.now.V,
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
    if (!this.boxing) return false;
    const { does, man: M } = this.you,
      near = (M.D ?? 2) < 0.92,
      l = does.guard ? (near ? ['dig', 'bodycross'] : ['bodyjab', 'bodycross']) : near ? ['hook', 'cross', 'hook', 'uppercut'] : ['jab', 'cross', 'jab', 'jab', 'cross']; // prettier-ignore
    does.next = l[this.you.n++ % l.length];
    return true;
  }
  push() {
    if (!this.boxing) return false;
    const { does, man: M } = this.you;
    does.next = (M.D ?? 2) < 0.8 ? 'uppercut' : 'swing';
    return true;
  }
  guard(on) {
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
    if (now.done) return;
    now.done = 9; // they lie there and are carried, he goes round with his arms up
    const s = P.settle(b, over);
    P.watched = null;
    now.heat = 1;
    if (!s) return;
    const mine = P.s.you.bets.filter(o => o.day === P.s.night.day && o.k === b.k),
      got = mine.reduce((n, o) => n + (o.got ?? 0), 0);
    if (this.you) {
      const won = s.won === 'you';
      if (won) P.s.you.won = (P.s.you.won ?? 0) + 1;
      g.hint(
        won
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
  inside(dt) {
    const { now, g, city } = this,
      { rooms } = g.vale;
    if (!now || rooms.now?.club !== this) return;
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
    }
    if ((now.look -= dt) < 0 || !now.seats) {
      now.look = 6;
      this.#seat();
    }
    const t = g.stage.U.uTime.value,
      { bout } = now,
      l = [],
      look = (m, o) => ({ ...city.people.look(city.world, m.p, { gear: GEAR.none, plain: true, ...o }) });
    for (const e of now.seats) {
      const { m, q, as } = e,
        a = this.#does(e, t);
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
    if (bout)
      bout.men.forEach((M, i) => {
        const o = M.look,
          m = now.men[i],
          // bare to the waist, and marked by what has got through
          worn = WEAR.bare | (M.face > 0.45 ? WEAR.face : 0),
          who = m
            ? (now.stripped[i] ??= this.#strips(look(m, { worn: 0 }), i))
            : (now.stripped[i] ??= this.#strips(
                {
                  id: -7,
                  tall: 1,
                  folk: 0,
                  tone: 0.31,
                  hood: 0,
                  work: 0,
                  sit: 0,
                  stoop: 0,
                  gear: GEAR.none,
                  fit: look(now.men[1 - i]).fit,
                },
                i,
              ));
        l.push({ ...who, wear: worn, ...o, x: at.x + V.ring[0] + o.x, y: at.y + V.ring[1], z: at.z + V.ring[2] + o.z, d: hypot(at.x + o.x - g.st.x, at.z + V.ring[2] + o.z - g.st.z), boxes: i + 1 }); // prettier-ignore
      });
    this.list = l;
    this.crowd.show(l, dt);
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
  // The fight goes on for so long, and the house with it.
  #goes(dt) {
    const { now, g } = this,
      { bout, V } = now,
      { at } = g.vale.rooms.now;
    if (now.done) {
      bout.step(dt);
      bout.news.length = 0;
      now.heat = max(0.35, now.heat - 0.06 * dt);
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
    const far = hypot(at.x - g.st.x, at.z + V.ring[2] - g.st.z);
    for (const n of bout.news) {
      if (n.what === 'hit') {
        now.heat = min(1, now.heat + 0.1 + 0.3 * n.hard);
        now.last = 1 - n.who; // who has landed it
        g.sound.thud?.((0.25 + 0.6 * n.hard) / (1 + (far / 5) ** 2));
      } else if (n.what === 'blocked') g.sound.thud?.(0.16 / (1 + (far / 5) ** 2));
      else if (n.what === 'missed') now.heat = min(1, now.heat + 0.03);
      else if (n.what === 'down') {
        now.heat = 1;
        now.fell = { who: n.who, t: g.stage.U.uTime.value };
        g.sound.thud?.(1.2 / (1 + (far / 6) ** 2));
      } else if (n.what === 'up') now.heat = min(1, now.heat + 0.4);
      else if (n.what === 'round' && this.you?.man && bout.round > 1)
        g.hint(`Round ${bout.round}. Up to the line.`, 3);
      if (this.you?.man && n.who === this.you.man.i && (n.what === 'hit' || n.what === 'down')) this.you.felt = max(this.you.felt ?? 0, n.hard); // prettier-ignore
    }
    bout.news.length = 0;
    now.heat += ((bout.stage === 'boxes' ? 0.3 : 0.15) - now.heat) * (1 - exp(-0.22 * dt));
    if (bout.over) this.#over();
  }
  // What somebody in the crowd does just now. It goes in waves, but nobody does it at the same moment as the next.
  #does(e, t) {
    const { now } = this,
      { m, as, q, on, fire } = e,
      u = hash(m.i, floor(t / (2.6 + 3.5 * m.q(33)) + 9 * m.q(34)), 2349);
    if (as === 'bar') return u < 0.6 ? 'interact' : 'idle-subtle';
    if (as === 'book') return u < 0.5 ? 'idle-listening' : 'idle-talking';
    if (as === 'second') return 'idle-listening';
    const { heat, fell, bout } = now,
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
    if (this.boxing) {
      const { stage, over } = now.bout;
      if (stage === 'rests' && !over) l.push({ d: 0, label: 'Give up', act: () => now.bout.yields(this.you.man.i) }); // prettier-ignore
      return l;
    }
    const { spots } = now.V,
      near = (q, r, label, act) => {
        const d = hypot(at.x + q.x - st.x, at.z + q.z - st.z);
        if (d < r && abs(at.y + q.y - st.y) < 1.2) l.push({ d: d * 0.4, label, act });
      };
    if (P && this.open) {
      near(
        spots.book.find(q => q.ask),
        1.3,
        'Go to the slate',
        () => booth(g, this).bets(),
      );
      for (const q of spots.bar) near(q, 0.9, 'Ask for a beer', () => this.#beer(st));
      const [x, y, z] = spots.gate[1];
      if (this.you && !this.you.ready && now.asked)
        near({ x, y, z }, 1.8, 'Climb down into the ring', () => (this.you.ready = true)); // prettier-ignore
      else near({ x, y, z }, 1.5, 'Offer to box', () => booth(g, this).ring());
    }
    for (const o of this.list)
      if (o.d < 1.5 && !o.boxes && abs(o.y - st.y) < 1) {
        const e = now.seats.find(e => e.m.p === o.p || e.look?.id === o.id);
        l.push({ d: o.d, label: 'Talk', act: () => this.#talk(e) });
      }
    return l;
  }
  #talk(e) {
    const s = SAYS[e?.as] ?? SAYS.low;
    this.g.hint(
      `${e?.m.p.name ?? 'Somebody'}: “${s[((e?.m.i ?? 0) + (this.said = (this.said ?? 0) + 1)) % s.length]}”`,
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
          return { inside: 0, z: 3.4, from: see(0, DOOR.z - 1.2, 0, 0), door: () => this.p.w };
        },
      ],
    ];
  }
}
