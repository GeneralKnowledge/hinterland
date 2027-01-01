// The yard behind a fighting pit (base/pityard.js), as one sees it: who lives there (base/pitlife.js), what each of them does at this hour, and what whoever plays can do
// there. The great room in front is pit.js; this is asked by it, each frame, for whom to draw and what is in reach. Where they are matters to nobody but the eye.
import { lifted } from 'base/acts.js';
import { Bout } from 'base/boxing.js';
import { KIT } from 'base/clothes.js';
import { GEAR, WEAR } from 'base/crowd.js';
import { OPEN, SHUT } from 'base/pit.js';
import { way } from 'base/pityard.js';
import { hash } from 'base/random.js';
import { behind } from './game/behind.js';
import { Callers } from './pitcallers.js';

const { hypot, floor, sin, cos, abs, atan2, PI } = Math,
  PACE = 1.15,
  LONG = 55, // seconds they stay at one thing
  BLOWS = ['jab', 'straight', 'jab', 'hook', 'jab', 'straight', 'uppercut', 'hook'];

export class Behind {
  constructor(house) {
    this.house = house;
    this.is = new Map(); // of those who are there: { x, z, yaw, goal, path }
    this.spar = null;
    this.callers = new Callers(this);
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
  // What each of them does now, so that no two want the same place: Map of id to { x, y, z, yaw, act.. }.
  #wants(t) {
    const { spots } = this.plan,
      l = this.back.lives.filter(id => id !== 'you'),
      hour = this.hour(),
      out = new Map(),
      free = {
        eats: spots.table,
        rests: [spots.bath, ...spots.table.slice(0, 3), ...spots.leans, spots.wash],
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
        out.set(id, q === 'spar' ? { does: 'spar' } : { ...q, does: q === spots.sack || q === spots.dummy ? 'hits' : q === spots.stones ? 'lifts' : q === spots.bath ? 'bathes' : q === spots.rope ? 'waits' : q === spots.wash ? 'waits' : q.seat ? 'table' : 'leans' }); // prettier-ignore
        break;
      }
    }
    // nobody spars with nobody
    const two = [...out].filter(e => e[1].does === 'spar');
    if (two.length === 1 || this.house.mat) two.forEach(([id], i) => out.set(id, { ...spots.leans[i ? 1 : 3], does: 'leans' })); // prettier-ignore
    return out;
  }
  // Those who are there, on l. look: how somebody of the city looks.
  people(l, look, dt, t) {
    if (!this.plan || !this.back) return;
    const { house } = this,
      { now, city, g } = house,
      { at } = g.vale.rooms.now,
      { sand } = this.plan.spots,
      wants = this.#wants(t),
      ring = new Set([...(now.bout ? (now.ids ?? []) : []), ...(house.mat?.ids ?? [])]);
    this.callers.update(dt);
    this.callers.wants(wants);
    for (const id of this.is.keys()) if (!wants.has(id)) this.is.delete(id);
    const two = [...wants].filter(e => e[1].does === 'spar').map(e => e[0]);
    if (two.length === 2) this.#spars(two, dt);
    else this.spar = null;
    for (const [id, q] of wants) {
      const m = city.folk[city.thousand.at(id)];
      if (!m || ring.has(id)) continue;
      let o = this.is.get(id);
      if (!o) this.is.set(id, (o = q.does === 'spar' ? { x: 0, z: sand[2], yaw: 0 } : { x: q.x, z: q.z, yaw: q.yaw })); // prettier-ignore
      const bare = /spar|hits|lifts|bathes/.test(q.does),
        base = (o[bare] ??= bare ? this.#bare(look(m)) : look(m)),
        put = more => l.push({ ...base, y: at.y, d: hypot(at.x + o.x - g.st.x, at.z + o.z - g.st.z), ...more, x: at.x + (more?.x ?? o.x), z: at.z + (more?.z ?? o.z), ...(bare && { wear: WEAR.bare }) }); // prettier-ignore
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
      if (o.goal !== key) ((o.goal = key), (o.path = o.goal && hypot(o.x - q.x, o.z - q.z) > 0.1 ? way(this.plan, o, q) : [])); // prettier-ignore
      if (this.#walks(o, dt)) {
        put({ yaw: o.yaw });
        continue;
      }
      const n = q.yaw - o.yaw;
      o.yaw += (n - 2 * PI * Math.round(n / (2 * PI))) * Math.min(1, 6 * dt);
      const u = t + 7 * hash(m.i, 3, 3333),
        y = at.y + (q.y ?? 0);
      if (q.does === 'sleeps') put({ act: 'sleeping', y, yaw: q.yaw });
      else if (q.does === 'sits') put({ act: 'sit-ground-idle', y, yaw: q.yaw });
      else if (q.does === 'bathes') put({ act: 'sitting-idle', seat: [0.2, 0.1], y, yaw: q.yaw });
      else if (q.does === 'table')
        put({
          act: hash(m.i, floor(u / 6), 3334) < 0.45 ? 'drink' : 'sitting-idle',
          seat: q.seat,
          yaw: q.yaw,
        });
      else if (q.does === 'hits') {
        const s = u % 1.5,
          name = BLOWS[floor(u / 1.5) % BLOWS.length];
        if (s < 0.95) put({ plays: { name, t: s }, yaw: o.yaw });
        else put({ plays: { name: 'boxguard', t: s }, yaw: o.yaw });
        const hit = s > 0.42 && s - dt <= 0.42;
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
      const [x, z] = o.path[0],
        d = hypot(x - o.x, z - o.z);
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
    if (you.lives && (you.debt > 0 || order.on) && !house.boxing && st.z - at.z < 0.5) {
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
      for (const [what, q, label] of [
        ['sack', spots.sack, 'Work at the sack'],
        ['sack', spots.dummy, 'Hit the straw man'],
        ['stones', spots.stones, 'Lift the stones'],
        ['rope', spots.rope, 'Climb the rope'],
        ['sand', { x: spots.sand[0], z: spots.sand[2] }, 'Run round the sand'],
      ])
        near(q, what === 'sand' ? 1.9 : 1.15, label, () => page.trains(what));
      near(spots.wash, 1.3, 'Get into the tub', () => page.bathes());
      near(spots.pot, 1.2, 'See what is in the pot', () => page.pot());
      const c = this.cell('you');
      near(c.bed, 1.3, 'Your straw', () => page.straw());
      if (!back.s.barred) near(c.into, 0.7, 'Put the bench before the opening', () => page.bars());
    }
    near(spots.slate, 1.3, 'Read the slate', () => page.slate());
    let least = null;
    for (const [id, o] of this.is) {
      const d = hypot(at.x + o.x - st.x, at.z + o.z - st.z);
      if (d < 1.7 && d < (least?.d ?? 9)) least = { id, d };
    }
    if (least) l.push({ d: least.d * 0.45, label: `Talk to ${this.house.rules.name(least.id).replace(/,.*$/, '')}`, act: () => page.talks(least.id) }); // prettier-ignore
  }
  // On to the sand with one of them: they show how it is done, or it is for practice, or it is meant (lesson.js). n: their name
  onSand(id, kind, n) {
    const { house, back, g } = this,
      { calls } = house.rules,
      foe = calls.foe();
    return house.spars(id, kind, (over, bout) => {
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
      if (over.how !== 'left') back.trains('spars', id);
      back.turns(id, 'you', 0.06);
      if (kind !== 'shows') return g.hint(over.how === 'left' ? '“As you like,” says ' + n + '.' : `${n} has hit you where you leave yourself open, and then again, and then has told you why.`, 6); // prettier-ignore
      const f = foe && foe !== id && house.rules.name(foe).replace(/,.*$/, '');
      g.hint(`“You are not hopeless,” says ${n}.${f ? ` “It is ${f} tonight, and you two are the first.` : ' “'} Until the lamps are lit the day is yours: the sack, the stones, the rope. Three times, more does not help. And eat something.”`, 11); // prettier-ignore
    });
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
