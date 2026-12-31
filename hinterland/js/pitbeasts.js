// Two cocks or two dogs on the sand of a fighting pit, between two bouts: when they are let go, how they are drawn in the light of the lamps, what is heard, and the
// feathers. How they fight is base/beastfight.js, whose they are base/beastring.js. house: a PitHouse (pit.js), which has one of these as house.beasts.
import * as THREE from 'base/vendor/three.module.min.js';
import { COATS as RING } from 'base/beastfight.js';
import { Bodies } from 'base/bodies.js';
import { cry } from 'base/calls.js';
import { COATS as YARD } from 'base/farmyard.js';
import { hash } from 'base/random.js';

const { sin, cos, max, min, hypot, floor, atan2, PI } = Math,
  FLUFF = 70;
export class Beasts {
  constructor(house) {
    this.house = house;
  }
  get now() {
    return this.house.now?.sport ?? null;
  }
  get ring() {
    const { at } = this.house.g.vale.rooms.now,
      [x, y, z] = this.house.now.V.ring;
    return [at.x + x, at.y + y, at.z + z];
  }
  // Whether it is their turn: everything that was to come before them is over.
  due(N, hour) {
    const b = N?.sport;
    return (
      !!b && b.won === undefined && hour >= b.at && !N.bouts.some(o => o.at < b.at && o.won === undefined)
    );
  }
  begins(b) {
    const { house } = this,
      { rules: P, g, now } = house;
    b.begun = true;
    P.watched = b;
    now.sport = { b, f: P.beasts.fight(b), stage: 'boxes', done: null };
    Object.assign(now, { b, seats: null, heat: 0.45, fell: null });
    const [x, y] = [b.a, b.b].map(id => P.beasts.called(id));
    g.hint(b.kind === 'dogs' ? `Two are led in on ropes, and the ropes are let go: ${x} and ${y}.` : `Two people climb down with something under one arm each. ${x} and ${y} are put on the sand.`, 6); // prettier-ignore
  }
  // Those who hold them, in two corners: { m, q, as }, in place of whoever stands there otherwise.
  owners(l) {
    const { now, house } = this,
      { spots } = house.now.V;
    if (!now) return l;
    const who = [now.b.a, now.b.b].map(
      id => house.city.folk[house.city.thousand.at(house.rules.beasts.is(id)?.of)],
    );
    return [...l.filter(e => e.as !== 'second' && !who.includes(e.m)), ...who.flatMap((m, i) => (m && spots.second[i] ? [{ m, q: spots.second[i], as: 'owner', side: i }] : []))]; // prettier-ignore
  }
  #ready(kind) {
    const { g, city, group } = this.house,
      made = (this.sets ??= {}),
      k = kind === 'dogs' ? 'dog' : 'gamecock';
    this.fluff ??= this.#feathers(group);
    return (made[k] ??= new Bodies(g.stage, city.homes.U, { [k]: (k === 'dog' ? YARD : RING)[k] }, { many: 2, h: () => (this.house.now ? this.ring[1] : 0), into: group })); // prettier-ignore
  }
  // Made while there is time for it, not when they are let go.
  ahead(N) {
    if (N?.sport && !this.house.now.great) this.#ready(N.sport.kind).draw([]);
  }
  // Every frame in there.
  update(dt) {
    const { now, house } = this,
      { g } = house;
    if (!now) return this.#still();
    const { f, b } = now,
      [X, Y, Z] = this.ring,
      t = g.stage.U.uTime.value;
    if (dt > 0) {
      f.step(dt);
      for (const n of f.news.splice(0)) this.#heard(n, [X, Y, Z], t);
      house.now.heat += ((f.over ? 0.5 : 0.35) - house.now.heat) * (1 - Math.exp(-0.2 * dt));
      if (f.over && now.done === null) this.#over();
      else if (now.done !== null && (now.done -= dt) < 0) {
        Object.assign(house.now, { sport: null, b: null, seats: null, calm: 7 });
        return this.#still();
      }
    }
    this.shown ??= [{}, {}];
    const l = f.men.map((m, i) => Object.assign(this.shown[i], m.look, { id: `${b.seed}/${i}`, x: X + m.x, y: Y + m.y, z: Z + m.z })); // prettier-ignore
    this.#ready(b.kind).draw(l);
    this.#flies(dt, Y);
  }
  #still() {
    for (const k in this.sets) if (this.sets[k].list?.length !== 0) this.sets[k].draw([]);
    if (this.fluff) this.#flies(1 / 60, this.ring[1]);
  }
  #over() {
    const { now, house } = this,
      { rules: P, g } = house,
      { b, f } = now,
      [w, l] = [f.over.won, 1 - f.over.won].map(i => P.beasts.called([b.a, b.b][i])),
      of = [b.a, b.b].map(id => P.beasts.of(id)?.name ?? 'Somebody'),
      loser = of[1 - f.over.won],
      mine = P.s.you.bets.filter(o => o.day === P.s.night.day && o.k === b.k);
    P.settle(b, f.over);
    P.watched = null;
    now.done = b.kind === 'dogs' ? 6 : 7.5;
    house.now.heat = 1;
    house.now.fell = { who: 1 - f.over.won, t: g.stage.U.uTime.value };
    const got = mine.reduce((n, o) => n + (o.got ?? 0), 0),
      how = { dead: `${l} does not get up. ${loser} looks at it for a while, and then at ${w}.`, yielded: `${l} has had enough and says so. ${w} is called off.`, ran: `${l} has remembered something elsewhere. ${loser} does not run after it at once.` }[f.over.how]; // prettier-ignore
    g.hint(how + (got ? ` There are ${got} coin for you at the slate.` : mine.length ? ' Yours was that one.' : ''), 7); // prettier-ignore
  }
  #heard(n, [X, Y, Z], t) {
    const { g, now: N } = this.house,
      { f, b } = this.now,
      m = f.men[n.who],
      { eye } = g.stage,
      [dx, dz] = [X + m.x - eye.x, Z + m.z - eye.z],
      near = 1 / (1 + (hypot(dx, dz) / 7) ** 2),
      own = hash(b.seed % 65521, n.who, 2362),
      says = (what, loud) => cry(g.sound, what, own, near * loud, sin(atan2(dx, -dz) + eye.yaw) * 0.7),
      dogs = b.kind === 'dogs';
    if (n.what === 'hit') {
      N.heat = min(1, N.heat + 0.05 + 0.3 * n.hard);
      g.sound.thud?.((0.08 + 0.2 * n.hard) * near);
      this.#sheds(n, X, Y, Z, dogs ? 3 : 2 + floor(5 * n.hard));
      if (n.hard > 0.8) N.fell = { who: n.who, t: t - 3 };
    } else if (n.what === 'leaps' || n.what === 'beats') says('flap', 0.8);
    else if (n.what === 'snarls' || n.what === 'meets' || n.what === 'snaps')
      says('snarl', n.what === 'snaps' ? 0.5 : 0.9); // prettier-ignore
    else if (n.what === 'yelps') says('yelp', 0.7);
    else if (n.what === 'crows') says('crow', 1);
    else if (n.what === 'barks') says('bark', 1);
  }
  // ---- what comes off them: feathers that take their time, and drops that do not
  #feathers(group) {
    const s = new THREE.Shape().moveTo(0, -1).quadraticCurveTo(0.42, 0, 0, 1).quadraticCurveTo(-0.42, 0, 0, -1),
      mesh = new THREE.InstancedMesh(new THREE.ShapeGeometry(s, 3), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), FLUFF); // prettier-ignore
    mesh.frustumCulled = false;
    mesh.count = 0;
    group.add(mesh);
    mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    return { mesh, l: [] };
  }
  #sheds(n, X, Y, Z, many) {
    const { f, b } = this.now,
      { l } = this.fluff,
      dogs = b.kind === 'dogs',
      coat = (dogs ? YARD.dog : RING.gamecock)[f.men[n.who].look.coat],
      [x, y, z] = n.at ?? [0, 0.3, 0];
    for (let i = 0; i < many; i++) {
      const h = k => hash(floor(f.t * 50), i * 9 + k, 2363),
        a = 2 * PI * h(1),
        drop = dogs ? i > 0 : n.hard > 0.75 && h(2) < 0.3;
      if (l.length >= FLUFF) l.shift();
      l.push({ x: X + x, y: Y + y, z: Z + z, vx: cos(a) * (0.3 + 0.9 * h(3)), vz: sin(a) * (0.3 + 0.9 * h(3)), vy: 0.6 + 1.3 * h(4), drop, big: drop ? 0.006 : dogs ? 0.008 : 0.016 + 0.018 * h(5), k: h(6) * 9, t: 0, c: drop ? 0x5a0806 : coat[h(7) < 0.45 ? 1 : h(8) < 0.5 ? 0 : (coat[5] ? 5 : 0)] }); // prettier-ignore
    }
  }
  #flies(dt, floorY) {
    const { mesh } = this.fluff ?? {};
    if (!mesh) return;
    const { eye } = this.house.g.stage,
      { l } = this.fluff,
      m = (this.m ??= new THREE.Matrix4()),
      q = (this.q ??= new THREE.Quaternion()),
      e = (this.e ??= new THREE.Euler()),
      p = (this.p ??= new THREE.Vector3()),
      s = (this.s ??= new THREE.Vector3()),
      c = (this.c ??= new THREE.Color());
    for (const o of l) {
      o.t += dt;
      const on = o.y <= floorY + 0.012;
      if (on) o.vx = o.vz = o.vy = 0;
      else {
        // a feather is held by the air and rocks on its way down
        const k = o.drop ? 0 : 1 - Math.exp(-3.4 * dt);
        o.vy -= 9.8 * dt;
        o.vy += (-0.42 - o.vy) * k;
        o.vx += (0.35 * sin(o.t * 3.1 + o.k) - o.vx) * k;
        o.vz += (0.35 * cos(o.t * 2.7 + o.k) - o.vz) * k;
      }
      o.x += o.vx * dt;
      o.y = max(floorY + 0.012, o.y + o.vy * dt);
      o.z += o.vz * dt;
      o.lies = on;
    }
    for (let i = l.length; i--;) if (l[i].t > 60) l.splice(i, 1);
    mesh.count = l.length;
    l.forEach((o, i) => {
      e.set(o.lies ? PI / 2 : 1.2 * sin(o.t * 3.1 + o.k), o.k, o.lies ? o.k : 0.9 * sin(o.t * 2.3 + o.k));
      m.compose(p.set(o.x - eye.x, o.y - eye.y, o.z - eye.z), q.setFromEuler(e), s.setScalar(o.big));
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c.setHex(o.c).multiplyScalar(0.55));
    });
    mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
  }
}
