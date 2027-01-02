// The yard behind a fighting pit (base/pityard.js), as one sees it: who lives there (base/pitlife.js), what each of them does at this hour, and what whoever plays can do
// there. The great room in front is pit.js; this is asked by it, each frame, for whom to draw and what is in reach. Where they are matters to nobody but the eye.
import { ENOUGH } from 'base/practice.js';
import { GIVES, GROWN, LACKS } from './pitwords.js';
import { lifted } from 'base/acts.js';
import { Bout } from 'base/boxing.js';
import { KIT } from 'base/clothes.js';
import { GEAR, WEAR } from 'base/crowd.js';
import { OPEN, SHUT } from 'base/pit.js';
import { way } from 'base/pityard.js';
import { hash } from 'base/random.js';
import { behind } from './game/behind.js';
import { Bag, BagWork } from 'base/training.js';
import { Callers } from './pitcallers.js';
import { talk } from './pittalk.js';
import { EVENING } from './pitevening.js';
import { KINDS, heap, much, patches } from './pittoil.js';

const KEEPER = 737; // as in pit.js, which asks this one
const { hypot, floor, ceil, max, sin, cos, abs, atan2, PI } = Math,
  PACE = 1.15,
  LONG = 55, // seconds they stay at one thing
  BLOWS = ['jab', 'straight', 'jab', 'hook', 'jab', 'straight', 'uppercut', 'hook'];

export class Behind {
  #does = null; // what each of them is at
  constructor(house) {
    this.house = house;
    this.is = new Map(); // of those who are there: { x, z, yaw, goal, path }
    this.spar = null;
    this.callers = new Callers(this);
    this.bag = new Bag({ high: 3, long: 1.85 }); // the sack, which swings for everybody
    this.stands = null; // whoever stands before the straw of whoever plays, in the night
  }
  get g() {
    return this.house.g;
  }
  get back() {
    return this.house.rules?.back;
  }
  get plan() {
    return this.house.now?.V.yard;
  }
  // Whoever keeps the slate, by the name they have in the city. In the evening they sit at the other one, in the great room.
  get keeper() {
    const { thousand, folk } = this.house.city,
      i = KEEPER + 2;
    return folk[i] && !folk[i].p.dead ? thousand.mind(i) : null;
  }
  get lives() {
    return !!this.house.rules?.s.you.lives;
  }
  // Which of the six rooms is whose. That of whoever plays is the last one, by the wall.
  cell(id) {
    const { cells } = this.plan.spots,
      l = this.back.lives.filter(o => o !== 'you');
    return id === 'you' ? cells.at(-1) : cells[l.indexOf(id)];
  }
  // Whether whoever plays is in there, and how far, from the middle of the door.
  get z() {
    const { st, vale } = this.g,
      { at } = vale.rooms.now ?? {};
    return at ? st.z - at.z - this.plan.door[1] : -9;
  }
  hour() {
    const h = this.house.hour;
    return h > SHUT || h < 0.03 ? 'night' : h > OPEN - 0.02 ? 'evening' : h > 0.27 && h < 0.35 ? 'eats' : h < 0.27 ? 'trains' : 'rests'; // prettier-ignore
  }
  // What somebody is at before the day has begun for them: each gets up when they do. i: their number there. Null once it has.
  #rises(id, i, day) {
    const { spots } = this.plan,
      u = (this.house.hour - 0.03 - 0.03 * hash(i, day, 3336)) / 0.05,
      cell = this.cell(id);
    if (u > 1) return null;
    if (u < 0.1) return { ...cell.bed, does: 'sleeps' };
    if (u < 0.3) return { ...cell.sits, does: 'rises' };
    // one after the other at the tub, and the others eat first
    if (floor(((u - 0.3) / 0.7) * 6) === i && !this.#mine(spots.wash))
      return { ...spots.wash, does: 'washes' };
    const seat = spots.table[i % spots.table.length];
    return this.#mine(seat) ? { ...spots.leans[i % 4], does: 'leans' } : { ...seat, does: 'bread' };
  }
  // Where somebody is who works: in the yard, or on the other side of the door.
  #works(id, what) {
    const { work } = this.back,
      { spots, door } = this.plan,
      q = (x, z, to, o) => ({ x, z, yaw: atan2(x - to[0], z - to[1]), ...o }),
      out = [[door[0], door[1] + 0.7], [door[0], door[1] - 0.8]], // prettier-ignore
      { V } = this.house.now;
    if (what === 'pot') return { ...spots.pot, does: 'stirs' };
    if (what === 'market') return q(0, 0.9, [0, 0], { y: 0, does: 'gone', via: out });
    if (what === 'water') {
      // back with two full ones, and there with two empty ones
      const b = this.barrels;
      return this.is.get(id)?.full ? q(spots.butt.x, spots.butt.z, spots.butt.is, { does: 'pours' }) : { ...b, y: 0, does: 'fills', via: out }; // prettier-ignore
    }
    const l = patches(what, floor(this.g.date()), this.plan, V.ring),
      i = max(0, ceil(work.left[what] * l.length) - 1),
      p = l[i],
      a = 2.4 * i + 1;
    return q(p.x + 0.75 * sin(a), p.z + 0.75 * cos(a), [p.x, p.z], what === 'ring' ? { y: V.ring[1], does: 'sweeps', via: [...out, ...V.spots.gate] } : { does: 'sweeps' }); // prettier-ignore
  }
  // The barrels with water in them, on the other side of the door: where one stands before them.
  get barrels() {
    const { door } = this.plan,
      far = s => hypot(s.x - door[0], s.z - door[1]);
    return this.house.now.V.spots.bar.reduce((a, s) => (far(s) < far(a) ? s : a));
  }
  // What each of them does now, so that no two want the same place: Map of id to { x, y, z, yaw, act.. }.
  #wants(t) {
    const { spots } = this.plan,
      l = this.back.lives.filter(id => id !== 'you'),
      hour = this.hour(),
      out = new Map(),
      free = {
        eats: spots.table,
        rests: [spots.bath, ...spots.table.slice(0, 4), ...spots.leans, spots.wash],
        trains: [spots.sack, spots.stones, spots.dummy, 'spar', 'spar', spots.leans[1], spots.leans[2], spots.rope], // prettier-ignore
        evening: [...spots.leans, ...spots.table],
      }[hour],
      day = floor(this.g.date());
    if (hour === 'night') {
      for (const id of l) out.set(id, { ...this.cell(id).bed, does: 'sleeps' });
      const { bed } = this.cell('you');
      if (this.stands) out.set(this.stands, { x: bed.x, z: bed.z - 1.75, yaw: PI, does: 'stands' });
      return out;
    }
    // whoever has a broken hand or worse stays on the straw
    const lame = id => this.house.rules.man(id)?.hurt > this.g.date(),
      used = new Set();
    for (const [i, id] of l.entries()) {
      const rises = this.#rises(id, i, day),
        what = !rises && hour !== 'evening' && this.back.work.at(id, this.house.hour);
      if (rises || what) {
        out.set(id, rises ?? this.#works(id, what));
        continue;
      }
      if (lame(id)) {
        out.set(id, { ...this.cell(id).sits, does: 'sits' });
        continue;
      }
      const n = floor(t / LONG + hash(i, day, 3331)),
        from = floor(hash(i * 7 + n, day, 3332) * free.length);
      for (let k = 0; k < free.length; k++) {
        const j = (from + k) % free.length;
        if (used.has(j)) continue;
        used.add(j);
        const q = free[j];
        if (this.#mine(q)) continue;
        out.set(id, q === 'spar' ? { does: 'spar' } : { ...q, does: q === spots.sack || q === spots.dummy ? 'hits' : q === spots.stones ? 'lifts' : q === spots.bath ? 'bathes' : q === spots.rope ? 'waits' : q === spots.wash ? 'waits' : q.seat ? 'table' : 'leans' }); // prettier-ignore
        break;
      }
    }
    // and whoever keeps the slate goes about among them, and has seen everything
    const { keeper } = this;
    if (keeper && this.house.hour > 0.07 && hour !== 'evening') {
      const k = floor(hash(floor(t / 80), day, 3338) * 3),
        { slate, pot, sand } = spots;
      out.set(keeper, k ? { x: slate.x + 0.75 * Math.sign(sand[0] - slate.x || 1), z: slate.z + 0.25, yaw: slate.yaw + PI, does: k > 1 ? 'leans' : 'looks' } : { x: pot.x + 0.9 * Math.sign(sand[0] - pot.x || 1), z: pot.z + 0.5, yaw: PI, does: 'looks' }); // prettier-ignore
    }
    const { toil } = this.house;
    if (toil?.what === 'shakes' && this.is.has(toil.id)) out.set(toil.id, toil.other);
    // nobody spars with nobody
    const two = [...out].filter(e => e[1].does === 'spar');
    if (two.length === 1 || this.house.mat) two.forEach(([id], i) => out.set(id, { ...spots.leans[i ? 1 : 3], does: 'leans' })); // prettier-ignore
    return out;
  }
  // Whether whoever plays has that place.
  #mine(q) {
    const { toil: T, mat } = this.house,
      o = T?.held ? T : mat?.L.alone ? mat.at : null;
    return !!o && o.x === q.x && o.z === q.z;
  }
  // What lies, hangs and stands about there, and is not always the same.
  #things() {
    const { house, plan, back } = this,
      { at } = this.g.vale.rooms.now,
      { toil } = house,
      { work } = back,
      { spots } = plan,
      put = (thing, [x, y, z], X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1]) => house.crowd.also.push({ thing, T: { at: [at.x + x, at.y + y, at.z + z], X, Y, Z } }), // prettier-ignore
      { Y } = this.bag,
      l = hypot(Y[0], Y[1]),
      X = [Y[1] / l, -Y[0] / l, 0];
    put('punchbag', spots.hook, X, Y, [X[1] * Y[2], -X[0] * Y[2], X[0] * Y[1] - X[1] * Y[0]]);
    const { is, from, to } = spots.butt;
    put('waterround', [is[0], from + (to - from) * work.water, is[1]]);
    for (const what of ['sand', 'ring', 'night'])
      if (toil?.what !== what)
        patches(what === 'night' ? 'ring' : what, floor(this.g.date()), plan, house.now.V.ring).forEach(
          (p, i) => {
            const n = much(work.left[what], i);
            if (n > 0.05) heap(put, { ...p, n });
          },
        );
    // the broom leans there unless somebody has it
    if (!this.sweeps && !toil?.places) {
      const q = spots.broom,
        a = 0.16 * q.lean;
      put('broom', [q.is[0] - 0.1 * q.lean, 0.64, q.is[1]], [cos(a), -sin(a), 0], [-sin(a), -cos(a), 0], [0, 0, -1]); // prettier-ignore
    }
    toil?.things(put);
  }
  // Those who are there, on l. look: how somebody of the city looks.
  people(l, look, dt, t) {
    if (!this.plan || !this.back) return;
    const { house } = this,
      { now, city, g } = house,
      { at } = g.vale.rooms.now,
      { sand } = this.plan.spots,
      wants = (this.#does = this.#wants(t)),
      ring = new Set([...(now.bout ? (now.ids ?? []) : []), ...(house.mat?.ids ?? [])]);
    if (house.mat?.L.kind !== 'sack') this.bag.step(dt);
    this.sweeps = false;
    this.callers.update(dt);
    this.callers.wants(wants);
    for (const id of this.is.keys()) if (!wants.has(id)) this.is.delete(id);
    const two = [...wants].filter(e => e[1].does === 'spar').map(e => e[0]);
    if (two.length === 2) this.#spars(two, dt);
    else this.spar = null;
    for (const q of wants.values()) this.sweeps ||= q.does === 'sweeps';
    this.#things();
    for (const [id, q] of wants) {
      const m = city.folk[city.thousand.at(id)];
      if (!m || ring.has(id)) continue;
      let o = this.is.get(id);
      if (!o) this.is.set(id, (o = q.does === 'spar' ? { x: 0, z: sand[2], yaw: 0 } : { x: q.x, z: q.z, yaw: q.yaw })); // prettier-ignore
      const bare = /spar|hits|lifts|bathes|washes/.test(q.does),
        base = (o[bare] ??= bare ? this.#bare(look(m)) : look(m)),
        put = more => l.push({ ...base, y: at.y + (o.y ?? 0), d: hypot(at.x + o.x - g.st.x, at.z + o.z - g.st.z), ...more, x: at.x + (more?.x ?? o.x), z: at.z + (more?.z ?? o.z), ...(bare && { wear: WEAR.bare }) }); // prettier-ignore
      if (q.does === 'spar' && this.spar) {
        const M = this.spar.b.men[two.indexOf(id)],
          p = M.look;
        if (o.goal !== 'spar')
          ((o.goal = 'spar'), (o.path = way(this.plan, o, { x: M.x, z: sand[2] + M.z })));
        if (!this.#walks(o, dt)) {
          Object.assign(o, { x: p.x, z: sand[2] + p.z, yaw: p.yaw });
          put({ ...p, x: p.x, z: sand[2] + p.z });
        } else put({ yaw: o.yaw });
        continue;
      }
      const key = `${q.x},${q.z}`;
      if (o.goal !== key) ((o.goal = key), (o.path = o.goal && hypot(o.x - q.x, o.z - q.z) > 0.1 ? this.#way(o, q) : []), (o.since = 0)); // prettier-ignore
      const has = { sweeps: 'has-broom', fills: 'buckets', pours: 'buckets' }[q.does];
      if (this.#walks(o, dt)) {
        put({ yaw: o.yaw, ...(has && { act: has }) });
        continue;
      }
      if (q.does === 'gone') continue; // out by the front, and back with a sack
      o.y = o.out ? (q.y ?? 0) : 0;
      o.since += dt;
      const n = q.yaw - o.yaw;
      o.yaw += (n - 2 * PI * Math.round(n / (2 * PI))) * Math.min(1, 6 * dt);
      const u = t + 7 * hash(m.i, 3, 3333),
        y = at.y + (q.y ?? 0);
      if (q.does !== 'pours' && q.does !== 'fills') o.full = false;
      if (q.does === 'sleeps') put({ act: 'sleeping', y, yaw: q.yaw });
      else if (q.does === 'rises')
        put({ act: 'sit-ground-idle', y, yaw: q.yaw, ...(u % 9 < 3.6 && { plays: { name: u % 18 < 9 ? 'yawns' : 'stretches', t: u % 9 } }) }); // prettier-ignore
      else if (q.does === 'washes') put({ act: 'rub', yaw: o.yaw });
      else if (q.does === 'bread') put({ act: 'bread', seat: q.seat, yaw: q.yaw });
      else if (q.does === 'shakes') {
        const { secs } = house.toil ?? {};
        put({ act: 'idle-subtle', yaw: q.yaw, ...(secs > 0 && { plays: { name: 'shakeshands', t: secs } }) });
      } else if (q.does === 'sweeps') put({ act: 'sweep', yaw: o.yaw });
      else if (q.does === 'stirs') put({ act: 'pot', yaw: o.yaw });
      else if (q.does === 'fills' || q.does === 'pours') {
        const fills = q.does === 'fills';
        put({ act: fills ? 'scoop' : 'pour', time: o.since, yaw: o.yaw });
        if (o.since > 4.5) o.full = fills;
      } else if (q.does === 'sits') put({ act: 'sit-ground-idle', y, yaw: q.yaw });
      else if (q.does === 'bathes') put({ act: 'sitting-idle', seat: [0.2, 0.1], y, yaw: q.yaw });
      else if (q.does === 'table')
        put({
          act: this.hour() === 'eats' && hash(m.i, floor(u / 21), 3334) < 0.7 ? (this.back.work.cooked ? 'sup' : 'bread') : hash(m.i, floor(u / 6), 3334) < 0.45 ? 'drink' : 'sitting-idle', // prettier-ignore
          seat: q.seat,
          yaw: q.yaw,
        });
      else if (q.does === 'hits') {
        const s = u % 1.5,
          name = BLOWS[floor(u / 1.5) % BLOWS.length];
        if (s < 0.95) put({ plays: { name, t: s }, yaw: o.yaw });
        else put({ plays: { name: 'boxguard', t: s }, yaw: o.yaw });
        const hit = s > 0.42 && s - dt <= 0.42;
        if (hit && q.x === this.plan.spots.sack.x) this.bag.push(-sin(o.yaw), -cos(o.yaw), 0.45);
        if (hit && this.z > 0) g.sound.thud?.(0.22 / (1 + (hypot(at.x + o.x - g.st.x, at.z + o.z - g.st.z) / 4) ** 2)); // prettier-ignore
      } else if (q.does === 'lifts') {
        const [up, on] = lifted(u),
          k = base.tall ?? 1;
        put({ plays: { name: 'liftsstone', t: u }, yaw: o.yaw });
        house.crowd.also.push({ thing: 'boulder', T: { at: [at.x + o.x - sin(o.yaw) * (on + 0.03) * k, at.y + up * k, at.z + o.z - cos(o.yaw) * (on + 0.03) * k], X: [cos(o.yaw), 0, -sin(o.yaw)], Y: [0, 1, 0], Z: [sin(o.yaw), 0, cos(o.yaw)] } }); // prettier-ignore
      } else
        put({ act: { leans: 'idle-foldarms', says: 'idle-talking' }[q.does] ?? 'idle-subtle', yaw: o.yaw });
    }
  }
  // From where they are to where they want to be, and through the door if that is on the other side of it. via: [[x, z] or [x, y, z]]
  #way(o, q) {
    const [x, z] = this.plan.door,
      inn = { x, z: z + 0.7 },
      flat = l => l.map(p => (p.length > 2 ? [p[0], p[2], p[1]] : p));
    if (!o.out && !q.via) return way(this.plan, o, q);
    if (o.out && q.via) return [[q.x, q.z, q.y]];
    if (q.via)
      return ((o.out = q.via), [...way(this.plan, o, inn), ...flat(q.via.slice(1)), [q.x, q.z, q.y]]);
    const back = flat(o.out.slice(1).reverse());
    o.out = null;
    return [...back, [inn.x, inn.z, 0], ...way(this.plan, inn, q)];
  }
  #bare(o) {
    const fit = [...(o.fit ?? [0, 0, 0, 0, 0, 0, 0, 0])];
    fit[0] = KIT.strips | KIT.rope | KIT.stripped;
    fit[2] = 0x9a8a6a;
    fit[5] = 0;
    return { ...o, fit, hood: 0 };
  }
  // Whether they are still on their way.
  #walks(o, dt) {
    let far = PACE * dt;
    while (o.path?.length) {
      const [x, z, y = 0] = o.path[0],
        d = hypot(x - o.x, z - o.z);
      o.y = (o.y ?? 0) + (y - (o.y ?? 0)) * Math.min(1, far / max(d, 0.01));
      if (d > 0.02) {
        const n = atan2(o.x - x, o.z - z) - o.yaw;
        o.yaw += (n - 2 * PI * Math.round(n / (2 * PI))) * Math.min(1, 7 * dt);
      }
      if (d > far) {
        o.x += ((x - o.x) / d) * far;
        o.z += ((z - o.z) / d) * far;
        return true;
      }
      far -= d;
      [o.x, o.z] = [x, z];
      o.path.shift();
    }
    return false;
  }
  // Two of them, for practice: nobody is to be hurt, and nobody writes down who was better.
  #spars(ids, dt) {
    const key = ids.join(),
      P = this.house.rules;
    if (this.spar?.key !== key || (this.spar.b.over && (this.spar.rest -= dt) < 0)) {
      const [a, b] = ids.map(id => ({ ...P.dials(id), tough: 0.95, heart: 1 }));
      this.spar = { key, rest: 9, n: (this.spar?.n ?? 0) + 1 };
      this.spar.b = new Bout(floor(1e6 * hash(ids[0].length + this.spar.n, floor(this.g.date()), 3335)), a, b, { rounds: 9 }); // prettier-ignore
    }
    const { b } = this.spar;
    b.step(dt);
    const far = hypot(this.g.st.x - this.g.vale.rooms.now.at.x, this.z - 4);
    for (const n of b.news)
      if (n.what === 'hit' && this.z > 0) this.g.sound.thud?.((0.1 + 0.3 * n.hard) / (1 + (far / 4) ** 2));
    b.news.length = 0;
  }
  // The lamps of the yard instead of those of the great room, as soon as one is through the door.
  lamps() {
    const { rooms } = this.g.vale,
      lit = rooms.now?.lit,
      yard = this.z > 0;
    if (!lit || !this.plan || this.lit === yard) return;
    this.lit = yard;
    const { at } = rooms.now;
    (yard ? this.plan.lamps : this.house.now.V.lamps).forEach((l, i) => Object.assign(lit[i], { ...l, at: l.at.map((v, c) => v + [at.x, at.y, at.z][c]) })); // prettier-ignore
  }
  // Nobody goes through there who does not live there or is known; and whoever lives there and owes does not go out by the street.
  keeps() {
    const { g, house } = this,
      { st, vale } = g,
      { at } = vale.rooms.now,
      { you } = house.rules?.s ?? {};
    if (!you) return;
    if (
      this.z > -0.55 &&
      this.z < 0.4 &&
      abs(st.x - at.x - this.plan.door[0]) < 1.2 &&
      !(you.lives || you.known >= 0.5)
    ) {
      st.z = at.z + this.plan.door[1] - 0.55;
      this.#says('“That is where they sleep. Nobody pays to see that.”');
    }
    const { order } = house.rules;
    // sent for something: then there is a way out, and back
    const E = !order.on && this.back.work.errand;
    if (E && st.z - at.z < 0.5 && !this.let) this.#says(E.got ? 'They look at the sack, and then at you, and move aside.' : `The arm goes up. “Before the lamps are lit,” it says. “I have seen your face. I see it every day.”`); // prettier-ignore
    this.let = !!E && st.z - at.z < 0.9;
    // whoever goes off without saying a word has put it down beside the sack
    if (E?.down && g.shell.playing && !g.shell.sheet) this.brought(this.back.work.delivers(), false);
    else if (E?.got && !E.down && !house.toil && !house.boxing && !house.mat) this.begins('sack');
    if (you.lives && (you.debt > 0 || order.on) && !E && !house.boxing && st.z - at.z < 0.5) {
      st.z = at.z + 0.5;
      this.#says(
        order.on
          ? 'Two of the guard stand there, with their spears crossed. They look over your head.'
          : `An arm like a gatepost. “You? Where to? There are ${you.debt} coin written over your name.”`,
      );
    }
  }
  #says(s) {
    const t = this.g.stage.U.uTime.value;
    if (this.said > t - 4) return;
    this.said = t;
    this.g.hint(s, 4);
  }
  // What can be done there: pushes onto l.
  within(l) {
    const { plan, back, g } = this;
    if (!plan || !back || this.z < 0) return;
    const { st } = g,
      { at } = g.vale.rooms.now,
      { spots } = plan,
      page = behind(g, this),
      near = (q, r, label, act, more) => {
        const d = hypot(at.x + (q.x ?? q[0]) - st.x, at.z + (q.z ?? q[1]) - st.z);
        if (d < r) l.push({ d: d * 0.5, label, act, ...more });
      };
    this.callers.within(l);
    if (this.lives) {
      const { work, you } = back,
        h = this.house.hour,
        day = h < OPEN - 0.02,
        todo = what => day && work.left[what] > 0.03;
      for (const [what, q, label, kind] of [
        ['sack', spots.sack, 'Work at the sack', 'sack'],
        ['sack', spots.dummy, 'Hit the straw man', 'dummy'],
        ['stones', spots.stones, 'Lift the stones'],
        ['rope', spots.rope, 'Climb the rope'],
        ['sand', { x: spots.sand[0], z: spots.sand[2] }, 'Run round the sand'],
      ])
        near(q, what === 'sand' ? 1.9 : 1.15, label, () => page.trains(what, kind));
      if (!you.washed) near(spots.wash, 1.25, 'Wash', () => page.washes());
      near(spots.bath, 1.45, 'Get into the tub', () => page.bathes());
      if (todo('pot') && h > 0.15)
        near(spots.pot, 1.3, this.turn('pot', 'Stir the pot'), () => page.works('pot'));
      else near(spots.pot, 1.2, 'See what is in the pot', () => page.pot());
      const seat = this.#seat();
      // whoever has not eaten sits down before they talk
      const full = you.had?.includes(h < 0.24 ? 'morning' : 'noon');
      if (seat) near(seat, 1.5, full ? 'Sit down' : 'Sit down and eat', () => page.eats(seat), !full && { d: 0.3 * hypot(at.x + seat.x - st.x, at.z + seat.z - st.z) }); // prettier-ignore
      if (todo('sand') || todo('ring')) {
        const l = ['sand', 'ring'].filter(todo),
          mine = l.find(j => work.who[j] === 'you');
        near(spots.broom, 1.3, mine || l.length < 2 ? this.turn(mine ?? l[0], { sand: 'Sweep the yard', ring: 'Sweep the ring' }[mine ?? l[0]]) : 'Take the broom', () => (mine || l.length < 2 ? page.works(mine ?? l[0]) : page.broom())); // prettier-ignore
      }
      if (todo('water')) near(spots.butt, 1.3, this.turn('water', 'Carry water'), () => page.works('water'));
      const c = this.cell('you');
      if (!you.tidy && day) near(c.bed, 1.25, 'Shake up your straw', () => page.tidies());
      near(c.bed, 1.3, 'Your straw', () => page.straw());
      if (!back.s.barred) near(c.into, 0.7, 'Put the bench before the opening', () => page.bars());
    }
    near(spots.slate, 1.3, 'Read the slate', () => page.slate());
    let least = null;
    for (const [id, o] of this.is) {
      if (id === this.keeper && !this.lives) continue;
      const d = hypot(at.x + o.x - st.x, at.z + o.z - st.z);
      if (d < 1.7 && d < (least?.d ?? 9)) least = { id, d };
    }
    if (least) l.push({ d: least.d * 0.45, label: `Talk to ${this.house.rules.name(least.id).replace(/,.*$/, '')}`, act: () => (least.id === this.keeper ? page.keeper(least.id) : page.talks(least.id)) }); // prettier-ignore
  }
  // In the great room, for whoever lives there: what else there is to do in the evening than to look on. Pushes onto l.
  evening(l) {
    const { back, g, house } = this,
      { now } = house,
      { keep, work } = back,
      { st } = g,
      { at } = g.vale.rooms.now,
      { V } = now,
      page = behind(g, this),
      near = (q, r, label, act) => {
        const d = hypot(at.x + q.x - st.x, at.z + q.z - st.z);
        if (d < r && abs(at.y + q.y - st.y) < 1.2) l.push({ d: d * 0.4, label, act });
      };
    if (house.you && (house.you.ready || now.asked)) return; // they are waited for
    for (const q of V.spots.bar) near(q, 1.05, 'Carry mugs', () => page.serves());
    const [x, y, z] = V.spots.gate[1],
      gate = { x, y, z };
    if (!now.bout && work.left.night > 0.03) near(gate, 1.9, 'Rake the sand, before the next two', () => this.begins('sweep', 'night')); // prettier-ignore
    const id = this.behindWhom;
    if (id) near(gate, 2.1, `Stand in ${this.house.rules.name(id).replace(/,.*$/, '')}’s corner`, () => this.begins('corner', id)); // prettier-ignore
  }
  // Whoever is in the ring, or is the next to be, and would like to have whoever plays behind them.
  get behindWhom() {
    const { back, house } = this,
      { keep } = back,
      N = house.rules.s.night,
      b = house.now.b ?? N?.bouts.find(b => b.won === undefined);
    if (!b || (house.now.bout && house.now.done)) return null;
    const ids = [b.a, b.b].filter(id => id !== 'you' && back.lives.includes(id) && keep.bout(id) === b);
    return ids.find(id => id === keep.corner?.id) ?? ids.filter(id => back.likes(id, 'you') > 0.1).sort((a, b) => back.likes(b, 'you') - back.likes(a, 'you'))[0] ?? null; // prettier-ignore
  }
  // Whether somebody is at something just now in which one sees how they box.
  works(id) {
    return !!this.#does?.get(id) && /spar|hits/.test(this.#does.get(id).does);
  }
  // What is offered, with whose turn it is.
  turn(what, label) {
    const id = this.back.work.who[what];
    return id === 'you' ? `${label} (your turn)` : id ? `${label}, for ${this.house.rules.name(id).replace(/,.*$/, '')}` : label; // prettier-ignore
  }
  // A place at the table that nobody has, the nearest.
  #seat() {
    const { st } = this.g,
      { at } = this.g.vale.rooms.now,
      far = q => hypot(at.x + q.x - st.x, at.z + q.z - st.z),
      taken = q => [...this.is.values()].some(o => hypot(o.x - q.x, o.z - q.z) < 0.4 || o.goal === `${q.x},${q.z}`); // prettier-ignore
    return this.plan.spots.table.filter(q => !taken(q)).sort((a, b) => far(a) - far(b))[0];
  }
  // What those at the table have to say, as long as there is somebody.
  talk() {
    const P = this.house.rules,
      seats = this.plan.spots.table.map(q => `${q.x},${q.z}`),
      ids = [...this.is].filter(([, o]) => seats.includes(o.goal)).map(e => e[0]);
    return talk(P, ids, floor(this.g.date()), id =>
      P.name(id)
        .replace(/,.*$/, '')
        .replace(/^./, a => a.toUpperCase()),
    );
  }
  // Begins something there (pittoil.js). what: one of KINDS
  begins(what, ...o) {
    const T = new (KINDS[what] ?? EVENING[what])(this, ...o);
    this.house.toils(T);
    return T;
  }
  // At the sack, or at the straw man: boxing, with somebody who does not hit back. n(L): what is said when it is over
  onSack(kind, n) {
    const { house, plan, back } = this,
      { spots } = plan,
      fixed = kind === 'dummy',
      q = fixed ? spots.dummy : spots.sack,
      { st } = this.g,
      { at } = this.g.vale.rooms.now,
      // where it hangs: the middle of what they box round
      ring = fixed ? [q.x - 0.86 * sin(q.yaw), 0, q.z - 0.86 * cos(q.yaw)] : [spots.hangs[0], 0, spots.hangs[1]], // prettier-ignore
      seed = floor(1e6 * hash(floor(this.g.date() * 977), 5, 3337)),
      from = { x: st.x - at.x - ring[0], z: st.z - at.z - ring[2], yaw: st.yaw };
    let L = null;
    const over = (_, { men: [me] }) => {
      const { hurt } = back.you;
      if (me.hurt.handR > 0.1) hurt.handR = max(hurt.handR ?? 0, me.hurt.handR);
      if (L.landed > 4) this.trained('sack', L.well, n(L), me.did);
    };
    if (!house.spars(null, kind, over, { ring }, does => (L = new BagWork({ seed, you: house.yours(), from, bag: this.bag, does, fixed })))) return false; // prettier-ignore
    house.mat.at = q;
    return true;
  }
  // What came of it: a little, or a little more.
  trained(what, well, words, did) {
    const { back, g } = this;
    if (back.trains(what, null, well)) {
      if (did) back.does(did, 0.8); // nobody hits back
      this.#came(words);
    }
    g.life.now?.told?.(`Trained (${what}), ${Math.round(well * 100)} of 100`);
  }
  // What came of an hour of it, and what of that one notices.
  #came(words) {
    const { back, g } = this,
      { you, grown } = back,
      best = [...grown].sort((a, b) => b.step - a.step)[0];
    if (words) g.hint(words + (you.today === ENOUGH ? ' That is enough for one day.' : ''), 6);
    if (best) g.hint(GROWN[best.what][best.step - 1], 7);
    if (you.strained) g.hint(GIVES[you.strained], 7);
  }
  // The barley is where it belongs, and whoever keeps the slate comes over.
  delivers() {
    const { back, g } = this,
      page = behind(g, this),
      { errand: E } = back.work;
    if (E?.coin > 0) return ((E.down = true), page.change());
    this.brought(back.work.delivers(), false);
  }
  brought(got, keeps) {
    const s = got.late ? 'They had sent somebody else by then. It is put with the other one, and nobody says thank you.' : 'It goes into the chest with the heavy lid.'; // prettier-ignore
    this.g.hint(keeps && got.seen ? `${s} “What did they want for it?” You say: four. “Did they,” they say, and look at you, and write something down that is not a number.` : got.late ? s : `${s} ${got.coin ? 'A coin is put into your hand' : 'They will owe you the coin, they say'}${got.off ? ', and a thumb goes over your name on the slate' : ''}.`, 7); // prettier-ignore
  }
  // Between two rounds of whoever plays: a friend who has nothing better to do that evening is behind them.
  helps(bout, i) {
    const { back, house } = this,
      P = house.rules,
      ids = house.now.ids ?? [],
      id = back.allies('you').find(id => !ids.includes(id) && P.fit(P.man(id)));
    if (!id) return;
    const H = bout.men[i].hurt,
      n = P.name(id).replace(/,.*$/, '').replace(/^./, a => a.toUpperCase()); // prettier-ignore
    bout.helps(i, 'water');
    const shuts = Math.max(H.browL, H.browR) > 0.35 && bout.helps(i, 'shuts');
    this.g.hint(shuts ? `${n} is behind you, with a thumb on your eyebrow. “It is nothing. It is a lot, but it is nothing.”` : `${n} is behind you, and holds the water. “${['Breathe. In. Now out', 'Let them come. They want to come', 'You are doing that well. Do it more often'][bout.round % 3]}.”`, 5); // prettier-ignore
  }
  // One piece of work is done, and somebody has looked at it.
  paid(got, words) {
    const { g, back } = this;
    g.hint(`${words} ${got?.coin ? 'A coin is put into your hand' : 'They will owe you the coin, they say'}${got?.off ? ', and a thumb goes over your name on the slate' : ''}.`, 7); // prettier-ignore
    g.life.now?.told?.(`Worked; the house thinks ${Math.round(back.work.favour * 100)} of 100`);
  }
  #after(kind, n, over, L, times) {
    if (over.how === 'down') return over.won ? `${n} sits there, and laughs, and spits something into the sand. “Good. GOOD. Do that in the evening.”` : `You look at the roof. ${n}’s face comes into it. “Too hard?” they ask, and hold out a hand.`; // prettier-ignore
    if (kind === 'feet') return L.well > 0.85 ? `“I have been running after you the whole time,” says ${n}. “That is the idea.”` : L.well > 0.4 ? `“Half of it you were where you should be,” says ${n}. “That is half of it more than most.”` : `“I could have had you whenever I wanted,” says ${n}. “Again tomorrow.”`; // prettier-ignore
    if (kind === 'drill') return L.well > 0.9 ? `“Now you have got it. Now forget it again, and do it.” ${n} rubs their arms.` : `“It will come,” says ${n}. “Or it will not. It came to me, and I am stupid.”`; // prettier-ignore
    if (kind === 'hard')
      return `You are both bleeding somewhere. ${n} leans against you for a moment, or you against ${n}.`;
    return times > 5 ? `You have both known beforehand what the other one would do, half of the time. ${n} nods, and goes to get water for two.` : `${n} has hit you where you leave yourself open, and then again, and then has told you why. “${LACKS[this.back.lacks]}”`; // prettier-ignore
  }
  // On to the sand with one of them: they show how it is done, or it is for practice, or it is meant (lesson.js). n: their name
  onSand(id, kind, n, what) {
    const { house, back, g } = this,
      { calls } = house.rules,
      foe = calls.foe();
    const done = (over, bout, lesson) => {
      const [me] = bout.men;
      // they stand where it has left them
      const o = this.is.get(id),
        [, they] = bout.men;
      if (o) Object.assign(o, { x: they.x, z: this.plan.spots.sand[2] + they.z, yaw: they.yaw, goal: null });
      if (kind === 'meant') {
        back.comes(me);
        calls.beat(id, over.won);
        g.hint(over.won ? `${n} sits up, and feels for a tooth. Somebody from the house has come running with a bucket. “Not for NOTHING,” they shout. “Tonight! When they have PAID!”` : `You look at the roof for a while. “That was for nothing,” says somebody from the house, and pours a bucket over you. “Do it again tonight, and you get coin for it.”`, 8); // prettier-ignore
        return;
      }
      if (over.how !== 'left' && kind === 'shows') back.trains('spars', id);
      back.turns(id, 'you', 0.06);
      if (kind !== 'shows' && over.how !== 'left') {
        if (kind === 'hard') {
          // as if it were evening: what it has left is still there tomorrow
          back.you.worn = Math.max(back.you.worn, Math.round(70 * me.worn) / 100);
          for (const k in me.hurt) if (me.hurt[k] > 0.15) back.you.hurt[k] = Math.max(back.you.hurt[k] ?? 0, Math.round(60 * me.hurt[k]) / 100); // prettier-ignore
        }
        back.spars(id, lesson.did, { spars: 'light', drill: 'shown' }[kind] ?? kind, lesson.well);
        return this.#came(this.#after(kind, n, over, lesson, back.partner(id).n));
      }
      if (kind !== 'shows') return g.hint(over.how === 'left' ? '“As you like,” says ' + n + '.' : `${n} has hit you where you leave yourself open, and then again, and then has told you why.`, 6); // prettier-ignore
      const f = foe && foe !== id && house.rules.name(foe).replace(/,.*$/, '');
      g.hint(`“You are not hopeless,” says ${n}.${f ? ` “It is ${f} tonight, and you two are the first.` : ' “'} Until the lamps are lit the day is yours: the sack, the stones, the rope. Three times, more does not help. And eat something.”`, 11); // prettier-ignore
    };
    return house.spars(id, kind, done, { what });
  }
  // An hour goes by there, or a night: whoever plays is where they were, and everybody else is somewhere.
  passes(to, words) {
    const { g, house } = this;
    g.shell.blink(() => {
      const { st } = g;
      st.T = to;
      g.living?.advance?.(g.date());
      this.is.clear();
      this.callers.clear();
      this.spar = null;
      house.again();
      if (house.now) house.now.seats = null;
      g.jumped();
      if (words) g.shell.hint(words, 6);
    });
  }
}
