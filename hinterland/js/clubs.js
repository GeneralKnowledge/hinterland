// Pubs with three seats, tucked into a lane, and what is behind one: of an evening the great cask by the counter rolls aside for those who belong there, and a
// wee hallway and some stairs lead to a vault under the houses. How it is built is in base/backroom.js; here is where one stands, who goes there and when,
// and what can be done. Nobody says that it is there. It is seen: people go in, one after the other, and the three stools stay empty.
// One for each city (city.js): city.clubs. Where they stand comes as { kind: 'snug', x, z, yaw } from the middle of the city, yaw looking out to the lane, as a
// plan of the city gives it; until every city has a plan of its own, wedge() makes room for one in a row of Meridian.
// Which society it is (SORTS) is drawn from the world's own seed for now. Who may join, what it costs and what they are up to waits for the people (review and tidy).
import * as THREE from 'base/vendor/three.module.min.js';
import { Mason } from 'base/blocks.js';
import { Crowd, GEAR } from 'base/crowd.js';
import { lightHall } from 'base/hall.js';
import { rough } from 'base/handmade.js';
import { hash } from 'base/random.js';
import { snug, tun, vault, TUN, DOOR, SORTS } from 'base/backroom.js';

const { sin, cos, abs, hypot, floor, min, max, atan2, PI } = Math,
  NEAR = 40, // from how far one sees what is inside
  OPEN = 0.64, // when the first come, and when the last go home
  LATE = 0.93,
  MEMBERS = 42,
  AT = { meridian: { r: 160.5, lane: 5, i: 1, wide: 4.6 } }; // in which row, and which of its houses gives up half its ground
const SAYS = {
  day: [
    'Three seats. Two, if you do not trust that one.',
    'It is a small place. People like a small place.',
    'My mother had it before me. It was smaller then.',
    'That one is empty. It has been empty for years. It holds the wall up.',
  ],
  night: [
    'We are full.',
    'I am only washing up.',
    'You will have seen how late it is.',
    'Thin walls. You hear the whole street in here, some nights.',
  ],
  dice: ['Never play with somebody who counts for you.', 'I am winning. Ask me again in an hour.', 'The house takes one in twenty. The house has to eat.'], // prettier-ignore
  feast: ['Whose birthday is it? Nobody knows. We have stopped asking.', 'Mind the step. Everybody finds the step.', 'I carry stones all day. I am not carrying anything tonight.'], // prettier-ignore
  faith: ['Speak softly. She hears you anyway.', 'My children think I play dice.', 'We used to do this in the open, with bells.'], // prettier-ignore
  goods: ['It fell off a cart. It has been falling off carts all year.', 'The gate counts sacks. It does not count what is in them.', 'You have not seen that one. Nor that one.'], // prettier-ignore
  plot: ['Who sent you down?', 'We are talking about the price of bread. Always the price of bread.', 'Sit where I can see your hands.'], // prettier-ignore
};

export class Clubs {
  constructor(city) {
    this.city = city;
    this.all = [];
    this.list = [];
  }
  get g() {
    return this.city.g;
  }
  // A house of a row is about to be built, W wide at the angle `at`: it keeps what is left when one of these has been squeezed in beside it.
  wedge(r, lane, i, at, W, wide) {
    const q = AT[this.city.name];
    if (!q || q.r !== r || q.lane !== lane || q.i !== i) return null;
    const a = at + (wide - q.wide) / 2 / r,
      R = r - 1; // its front in line with the others
    this.all.push({ kind: 'snug', x: cos(a) * R, z: sin(a) * R, yaw: atan2(-cos(a), -sin(a)), street: 150 });
    return { at: at - q.wide / 2 / r, W: W - q.wide };
  }
  raise(thing, list, rise) {
    for (const [n, p] of this.all.entries()) {
      const r = hypot(p.x, p.z),
        a = atan2(p.z, p.x);
      Object.assign(p, { n, k: hash(n, this.city.kind.look, 2302), turn: p.yaw + PI, plan: snug.plan(), open: 0, wait: 0 }); // prettier-ignore
      thing(r, a, p.turn, rise(r, a), b => snug.shell(b, { gable: !!this.city.kind.gable, k: p.k }), {
        fine: true,
        askew: { seed: p.k, years: 1, means: 0.25, much: 0.3, W: snug.W, D: snug.D, H: 2.4, top: 6 },
      });
      p.shell = list.at(-1);
      p.d = p.shell.d;
      p.shell.rooms = [{ c: p.plan.hall.c, h: p.plan.hall.h }];
      const [x, z] = this.world(p, DOOR.x, DOOR.z);
      p.way = { x, y: p.d.y, z, yaw: p.turn, z0: DOOR.z0, w: DOOR.w, tall: DOOR.tall };
    }
  }
  world(p, x, z) {
    const c = cos(p.turn),
      s = sin(p.turn);
    return [p.d.x + x * c + z * s, p.d.z - x * s + z * c];
  }
  local(p, X, Z) {
    const c = cos(p.turn),
      s = sin(p.turn),
      x = X - p.d.x,
      z = Z - p.d.z;
    return [c * x - s * z, s * x + c * z];
  }
  polar(p, x, z) {
    const [X, Z] = this.world(p, x, z);
    return [hypot(X - this.city.at.x, Z - this.city.at.z), atan2(Z - this.city.at.z, X - this.city.at.x)];
  }
  // What is behind it in this world.
  sort(p) {
    const l = Object.keys(SORTS);
    return p.want ?? l[floor(hash(this.g.st.seed, p.n + this.city.kind.look, 2303) * l.length)];
  }
  get hour() {
    return ((this.g.date() % 1) + 1) % 1;
  }
  get late() {
    return this.hour > OPEN && this.hour < LATE;
  }

  // ---------------------------------------------------------------- who goes there
  // Of the city's people: one who keeps it, two who sit there by day, and those who belong to it. Another world has others.
  #who() {
    const { city, g } = this,
      { folk } = city;
    if (this.of?.folk === folk && this.of.seed === g.st.seed) return this.of;
    const of = (this.of = { folk, seed: g.st.seed, is: new Map() }),
      l = folk
        .filter(m => m.i >= 740 && m.i < 990 && !m.role && !m.moved && m.job === 'townsman')
        .sort((a, b) => hash(a.i, g.st.seed, 2304) - hash(b.i, g.st.seed, 2304));
    for (const p of this.all) {
      const mine = l.splice(0, MEMBERS + 3);
      mine.forEach((m, n) =>
        of.is.set(m.i, { p, n: n - 3, as: n ? (n < 3 ? 'by day' : 'member') : 'keeper' }),
      );
      p.keeper = mine[0];
      p.members = mine.slice(3);
    }
    return of;
  }
  // Where one of them is in the kth stretch of the day (city.js), if it is here.
  spot(m, k, part) {
    if (!this.all.length || m.i < 740 || !this.city.folk.length) return null;
    const o = this.#who().is.get(m.i);
    if (!o) return null;
    const { p, n, as } = o,
      { spots, door } = p.plan,
      h = i => hash(m.i, k, 2305 + i),
      at = (q, act, more = {}) => {
        const [r, a] = this.polar(p, q.x, q.z);
        return { r, a, act, yaw: (q.yaw ?? 0) + p.turn, gear: GEAR.none, street: p.street, place: 'snug' + p.n, via: p.in ??= door.map(q => this.polar(p, ...q)), ...more }; // prettier-ignore
      };
    if (as === 'keeper') return part < 0.95 ? at(spots.keeper[floor(h(1) * 2)], h(2) < 0.5 ? 'idle-listening' : 'idle-subtle') : null; // prettier-ignore
    if (as === 'by day') {
      if (part < 0.12 || part > 0.58 || h(3) < 0.35) return null;
      const q = spots.sit[n + 2];
      return at(q, h(1) < 0.5 ? 'drink' : 'sitting-idle', { seat: q.seat, high: 0.9 });
    }
    // in the evening one after the other, not all of them every time, and gone before it is light
    const night = floor((k * 6) / 100);
    if (part < OPEN + 0.1 * m.q(31) || part > LATE - 0.05 * m.q(32) || hash(m.i, night, 2306) > 0.82)
      return null;
    const [x, z] = spots.through.at(-1);
    return at({ x, z }, 'in', { in: true, place: 'behind' + p.n, via: (p.on ??= [...door, ...spots.through].map(q => this.polar(p, ...q))) }); // prettier-ignore
  }
  says(m, n) {
    const o = this.of?.is.get(m.i);
    if (o?.as !== 'keeper') return null;
    const l = SAYS[this.late ? 'night' : 'day'];
    return l[(n + floor(this.g.date())) % l.length];
  }

  // ---------------------------------------------------------------- the front
  #fit(p) {
    const { stage, homes } = this.city,
      b = new Mason(p.k),
      c = new Mason(p.k);
    rough(b, p.k, o => snug.fit(o, { k: p.k }), 0.009);
    tun(c, p.k);
    const m = new THREE.Mesh(b.geometry(), homes.mat),
      cask = new THREE.Mesh(c.geometry(), homes.mat);
    m.rotation.y = p.turn;
    m.renderOrder = cask.renderOrder = 1;
    cask.rotation.order = 'YXZ';
    const { R, x, y, z } = TUN,
      shut = new Mason(0.5);
    shut.solidOnly([[x - 0.7, y - R, z - 0.1], [x + 0.75, y - R, z - 0.1], [x + 0.75, y - R, z + 0.2], [x - 0.7, y - R, z + 0.2], [x - 0.7, y + R, z - 0.1], [x + 0.75, y + R, z - 0.1], [x + 0.75, y + R, z + 0.2], [x - 0.7, y + R, z + 0.2]]); // prettier-ignore
    p.cask = { m: cask, at: { x: 0, y: 0, z: 0 } };
    p.fit = { on: [stage.put(m, p.d, false), stage.put(cask, p.cask.at, false)], thing: { d: p.d, solids: b.solids, rooms: [], R: 5, reach: 5 }, shut: { d: p.d, solids: shut.solids, rooms: [], R: 5, reach: 5 } }; // prettier-ignore
    this.#roll(p);
  }
  #unfit(p) {
    if (!p.fit) return;
    for (const o of p.fit.on) {
      this.city.stage.take(o);
      o.object.geometry.dispose();
    }
    p.fit = p.cask = null;
  }
  #roll(p) {
    const u = p.open * p.open * (3 - 2 * p.open),
      x = TUN.x - TUN.roll * u,
      { m, at } = p.cask;
    [at.x, at.z] = this.world(p, x, TUN.z);
    at.y = p.d.y + TUN.y;
    m.rotation.set(0, p.turn, (TUN.roll * u) / TUN.R);
  }
  around(x, z, r, o) {
    for (const p of this.all)
      if (p.fit && hypot(p.d.x - x, p.d.z - z) < r + 5) {
        o.push(p.fit.thing);
        if (p.open < 0.6) o.push(p.fit.shut);
      }
  }
  update(dt) {
    const { city, g } = this,
      { stage, people } = city,
      { eye } = stage,
      { rooms } = g.vale;
    let best = null;
    for (const p of this.all) {
      if (!p.way) continue;
      const far = hypot(p.d.x - eye.x, p.d.z - eye.z);
      if (far < NEAR && !p.fit) this.#fit(p);
      if (far > NEAR + 25) this.#unfit(p);
      if (far < 90 && !p.w) p.w = rooms.add(p.way, null, () => this.#down(p));
      if (far > 130 && p.w && !rooms.now) {
        rooms.drop(p.w);
        p.w = null;
      }
      if (!p.fit) continue;
      if (!best || far < best.far) best = { p, far };
      // it goes back by itself, unless somebody is on their way through
      p.wait -= dt;
      const [x, z] = this.local(p, g.st.x, g.st.z),
        thing = (x, z) => x > 0.4 && abs(x - DOOR.x) < 0.75 && z > -0.95 && z < 1.2;
      if (p.open > 0.3 && thing(x, z)) p.wait = max(p.wait, 0.6);
      for (const o of people.list)
        if (o.d < NEAR && this.of?.is.get(o.p.id - 1)?.as === 'member' && o.p.folk === 'city' && thing(...this.local(p, o.x, o.z))) p.wait = max(p.wait, 0.9); // prettier-ignore
      const to = p.wait > 0 ? 1 : 0;
      if (p.open === to) continue;
      if (p.open === 0 || p.open === 1) g.sound.thud?.(0.35 / (1 + (far / 6) ** 2));
      p.open += Math.sign(to - p.open) * min(abs(to - p.open), dt * 1.5);
      this.#roll(p);
    }
    const dim = min(1, 1.3 / (stage.exposure || 1));
    lightHall(stage, this, best && { d: best.p.d, plan: best.p.plan, lamps: [dim, dim, dim] });
  }
  hands(st, l) {
    for (const p of this.all) {
      if (!p.fit || abs(st.y - p.d.y) > 1.5) continue;
      const [x, z] = this.local(p, st.x, st.z),
        { order } = p.plan.spots,
        d = hypot(x - TUN.x, z + 0.75);
      if (abs(x) < 1.9 && z < -0.9 && hypot(x - order.x, z - order.z) < 1.4)
        l.push({ d: 0.9, label: 'Ask for a beer', act: () => this.#beer(st) });
      if (p.open > 0.1) continue;
      if (z > 0.2 && z < 3.6 && abs(x - DOOR.x) < 0.7)
        l.push({ d: 0.3, label: 'Push the cask aside', act: () => (p.wait = 2.5) });
      else if (d < 1.15 && z < 0) l.push({ d: d * 0.5, label: 'Lean on the great cask', act: () => this.#lean(p) }); // prettier-ignore
    }
  }
  #beer(st) {
    if (st.bag.coin < 1) return this.g.hint('“And what were you going to pay with?”', 4);
    st.bag.coin--;
    st.hp = min(1, st.hp + 0.03);
    this.g.hint(this.late ? 'It is drawn from the small cask. It is always drawn from the small cask.' : 'A good beer, and nobody asks you anything.', 5); // prettier-ignore
  }
  // Whether somebody belongs there is not asked yet: that comes with the people. Until then the hour is all that counts.
  #lean(p) {
    if (this.late) return void (p.wait = 3.5);
    this.g.hint('It does not give. It sounds hollow.', 5);
  }

  // ---------------------------------------------------------------- behind it
  #down(p) {
    const { homes } = this.city,
      { stage } = this.g,
      sort = this.sort(p),
      b = new Mason(p.k),
      key = p.k + (hash(this.g.st.seed, p.n, 2307) - 0.5) * 0.2, // the same front, and never the same vault
      k = ((key % 1) + 1) % 1;
    let V;
    rough(b, k, o => (V = vault(o, { k, sort, back: !!p.back })), 0.009);
    this.#ready();
    const m = new THREE.Mesh(b.geometry(), homes.deep),
      group = new THREE.Group();
    group.add(m);
    this.now = { p, V, sort, k, who: null, look: 0 };
    stage.scene.add(this.group);
    return {
      group,
      solids: b.solids,
      floor: V.floor,
      club: this,
      still: true,
      bright: 1.05,
      near: { x: 0, y: 0, z: 0, w: DOOR.w },
      far: null,
      ambient: [0.075, 0.055, 0.04],
      fog: [0.02, 0.014, 0.009],
      thick: 0.012,
      lamps: V.lamps,
      left: () => {
        m.geometry.dispose();
        this.group.removeFromParent();
        this.crowd.show([], 0);
        this.list = [];
        this.now = null;
      },
    };
  }
  #ready() {
    if (this.crowd) return;
    const { homes } = this.city,
      { U } = homes;
    this.group = new THREE.Group();
    this.crowd = new Crowd(this.g.stage, { max: MEMBERS, uFolk: U.uFolk, uFire: U.uFire, uBounce: U.uBounce, mat: homes.deep, into: this.group }); // prettier-ignore
  }
  // Which of its places each of those who are here has tonight: the box, the counter and the music first, then the tables.
  #seat() {
    const { now, city } = this,
      { p, V, k } = now,
      day = this.g.date(),
      here = p.members.filter(m => !m.p.dead && city.where(m, day, {}).hid && m.B.place === 'behind' + p.n),
      { sit, stand, dance, play, serve, watch, drink } = V.spots,
      mix = (l, n) => l.map((q, i) => [hash(i + n * 50, floor(day) + floor(k * 999), 2308), q]).sort((a, b) => a[0] - b[0]).map(e => e[1]), // prettier-ignore
      dice = sit.filter(q => q.dice),
      rest = [mix(dice, 1).slice(0, 7), mix(dance, 2).slice(0, 4), mix(drink, 3).slice(0, 2), mix(watch, 4).slice(0, 3), mix(sit.filter(q => !q.dice && !q.box), 5), mix(stand, 6)], // prettier-ignore
      order = [...sit.filter(q => q.box), ...serve.slice(0, 1), ...play];
    // a few of each in turn, so that a thin evening is thin everywhere
    for (let i = 0; rest.some(l => i < l.length); i++) for (const l of rest) if (l[i]) order.push(l[i]);
    const as = new Map([...serve, ...play].map(q => [q, 1]));
    now.who = here.slice(0, order.length).map((m, i) => [m, order[i], as.has(order[i]), dance.includes(order[i]), drink.includes(order[i])]); // prettier-ignore
  }
  // Every frame while one is down there.
  inside(dt) {
    const { now, g, city } = this,
      { rooms } = g.vale;
    if (!now || rooms.now?.club !== this) return;
    const { deep } = g.stage,
      { at } = rooms.now;
    if (deep && !deep.objects.includes(this.group)) {
      deep.objects.push(this.group);
      deep.before = () => this.crowd.settle();
    }
    if ((now.look -= dt) < 0 || !now.who) {
      now.look = 4;
      this.#seat();
    }
    const t = g.stage.U.uTime.value;
    this.list = now.who.map(([m, q, own, dances, stands]) => {
      const h = hash(m.i, floor(t / (6 + 5 * m.q(33)) + m.q(34)), 2309),
        act = q.act ?? (dances ? (h < 0.75 ? 'dance-simple' : 'clapping') : q.seat ? (q.dice ? (h < 0.5 ? 'sitting-talking' : h < 0.75 ? 'drink' : 'sitting-idle') : h < 0.45 ? 'drink' : h < 0.85 ? 'sitting-talking' : 'sitting-idle') : own ? 'idle-listening' : stands && h < 0.4 ? 'quaff' : h < 0.5 ? 'idle-talking' : h < 0.7 ? 'clapping' : 'idle-listening'); // prettier-ignore
      return {
        ...city.people.look(city.world, m.p, { gear: GEAR.none }),
        x: at.x + q.x,
        y: at.y + q.y,
        z: at.z + q.z,
        yaw: q.yaw + (dances ? 0.5 * sin(t * 0.7 + m.i) : 0),
        act,
        seat: q.seat,
        high: q.high,
        d: hypot(at.x + q.x - g.st.x, at.z + q.z - g.st.z),
      };
    });
    this.crowd.show(this.list, dt);
  }
  // What can be done down there.
  within(st) {
    const l = [];
    for (const o of this.list)
      if (o.d < 1.7)
        l.push({
          d: o.d,
          label: 'Talk',
          act: () => {
            const s = SAYS[this.now.sort];
            this.g.hint(`${o.p.name}: “${s[(o.p.id + (this.said = (this.said ?? 0) + 1)) % s.length]}”`, 5);
          },
        });
    return l;
  }
  // For whoever stands before it of an evening: a murmur, and it is not from the pub.
  spots() {
    const { rooms } = this.g.vale;
    if (rooms.now?.club === this) {
      const { at } = rooms.now,
        { V } = this.now;
      return [{ kind: 'crowd', x: at.x + V.at.x, y: at.y + V.at.y, z: at.z + V.at.z, loud: min(1, this.list.length / 18), near: 5 }]; // prettier-ignore
    }
    if (rooms.now || !this.late) return [];
    return this.all.filter(p => p.fit).map(p => {
      const [x, z] = this.world(p, DOOR.x, 3);
      return { kind: 'crowd', x, y: p.d.y - 1, z, loud: 0.1 + 0.25 * p.open, near: 2 };
    }); // prettier-ignore
  }

  // For the menu and the tools: before it, in it, and behind it.
  stops() {
    const { city, g } = this,
      late = () => (g.st.T = floor(g.st.T) + 0.8),
      see = (p, x, z, X, Z) => {
        const [a, b] = this.world(p, x, z),
          [c, d] = this.world(p, X, Z);
        return { x: a, z: b, yaw: atan2(a - c, b - d), pitch: 0 };
      };
    return this.all.flatMap(p => [
      [`${city.title}, a pub with three seats`, () => see(p, -2.2, -6.2, 0, -2)],
      [`${city.title}, inside the pub with three seats`, () => ({ ...see(p, -0.6, -2.7, 0.6, 0), y: p.d.y })],
      [
        `${city.title}, behind the great cask`,
        () => {
          late();
          return { inside: 0, z: 9.6, from: see(p, -0.6, -2.7, 0.6, 0), door: () => p.w };
        },
      ],
    ]);
  }
}
