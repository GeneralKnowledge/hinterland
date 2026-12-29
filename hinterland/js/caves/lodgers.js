// People who live in a cave: a hearth on the dry floor, a bed for each along the wall, and what they could carry, all of it out of the rain.
// Who they are, what they do all day and what they say is ../outcasts.js's; here is where things are in there, and how it looks by the light of the fire.
import * as THREE from 'base/vendor/three.module.min.js';
import { Mason } from 'base/blocks.js';
import { Crowd } from 'base/crowd.js';
import { Flame } from 'base/flame.js';
import { Puffs } from 'base/water.js';
import { hash } from 'base/random.js';
import { STONE, WOOD, BURNT, GLOW, STRAW, IRON } from 'base/homes.js';
import { bowls, jug, straw } from 'base/furniture.js';
import { billets, bucket, hide, put, rag, sack, stacked, stick, stool, twigs } from 'base/goods.js';
import { woven } from 'base/stores.js';

const turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))),
  no = { solid: false };

// Where everything of n people is in there, in the cave's own metres: { fire: [x, y, z], beds: [{ x, y, z, yaw }] with the head at one end, seats: [{ x, y, z, yaw }] round
// the fire, corners: [{ x, y, z, yaw }] along the wall that are free, way: [[x, y, z], ...] from the mouth to where the fire's light begins }.
// taken: [{ lo, hi }] blocks that lie about. The same cave and as many people is the same home.
export function quarters(plan, n, taken = []) {
  const { under, seed } = plan,
    [X, Y, Z] = plan.places.find(p => p.kind === 'camp').at,
    [d] = plan.doors,
    ground = (x, z, y = Y) => under.floor(x, y + 0.9, z),
    F = ground(X, Z) ?? Y,
    // whether somebody could lie or stand there: level, room above, and no block in the way
    free = (x, z, r = 0.3, tall = 1.25) => {
      const f = ground(x, z);
      return f !== null && Math.abs(f - F) < 0.45 && under.d(x, f + 0.45, z) < -r && (under.roof(x, f + 0.6, z) ?? 0) - f > tall && !taken.some(s => s.hi[1] > f + 0.12 && x > s.lo[0] - r && x < s.hi[0] + r && z > s.lo[2] - r && z < s.hi[2] + r); // prettier-ignore
    },
    at = (a, r) => [X + Math.sin(a) * r, Z + Math.cos(a) * r],
    from = under.way([d.x, d.y, d.z], [X, Y, Z], 0.6, 1.3) ?? [
      [d.x, d.y, d.z],
      [X, Y, Z],
    ],
    way = from.filter(p => Math.hypot(p[0] - X, p[2] - Z) > 1.9),
    [ix, , iz] = way.at(-1),
    shut = [Math.atan2(ix - X, iz - Z)]; // where one comes in, and goes further
  for (const l of under.links)
    for (const p of l.pts) {
      const r = Math.hypot(p[0] - X, p[2] - Z);
      if (r > 1.9 && r < 6 && Math.abs(p[1] - Y) < 1.2) shut.push(Math.atan2(p[0] - X, p[2] - Z));
    }
  // the wall all round, and how far off the fire somebody can lie along it
  const wall = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * 6.283;
    if (shut.some(s => turn(s, a) < 0.42)) continue;
    let best = 0;
    for (let r = 1.75; r < 5.2; r += 0.1) {
      const lies = [-0.85, 0, 0.85].every(k => free(X + Math.sin(a) * r + Math.cos(a) * k, Z + Math.cos(a) * r - Math.sin(a) * k)); // prettier-ignore
      if (lies) best = r;
      else if (best) break;
    }
    if (best) wall.push({ a, r: best - 0.05 - 0.25 * hash(seed + i, 1, 2240), k: hash(seed + i, 2, 2240) });
  }
  const spot = ({ a, r }) => {
      const [x, z] = at(a, r);
      return { x, y: ground(x, z) ?? F, z, a };
    },
    beds = [],
    apart = (o, l, s) => l.every(b => Math.hypot(b.x - o.x, b.z - o.z) > s);
  // nobody lies closer to the next than they have to
  for (const s of [2.9, 2.2, 1.9])
    for (const w of [...wall].sort((p, q) => q.r + q.k - p.r - p.k)) {
      const o = spot(w);
      if (beds.length < n && apart(o, beds, s)) beds.push({ ...o, yaw: w.a + Math.PI / 2 + (w.k < 0.5 ? Math.PI : 0) + 0.24 * (hash(w.k * 999, 3, 2240) - 0.5) }); // prettier-ignore
    }
  const own = beds.length;
  while (own && beds.length < n) {
    // two under one blanket, where there is no more room
    const b = beds[beds.length - own];
    beds.push({ ...b, x: b.x - 0.42 * Math.sin(b.a), z: b.z - 0.42 * Math.cos(b.a), shared: true });
  }
  const corners = wall.map(spot).filter(o => apart(o, beds, 1.35)),
    seats = Array.from({ length: n }, (_, i) => {
      const o = beds[i],
        a0 = o && !o.shared ? o.a : (i / n) * 6.283 + 0.5;
      for (let j = 0; j < 16; j++) {
        const a = a0 + 0.38 * (j % 2 ? -1 : 1) * Math.ceil(j / 2),
          far = [1.75, 1.6, 1.45].find(r => free(...at(a, r), 0.12)),
          [x, z] = at(a, far ?? 0);
        if (far && !shut.some(s => turn(s, a) < 0.3)) return { x, y: ground(x, z), z, yaw: a, a };
      }
      return { x: X + Math.sin(a0) * 1.2, y: F, z: Z + Math.cos(a0) * 1.2, yaw: a0, a: a0 };
    });
  // no two of them in one place
  seats
    .sort((p, q) => p.a - q.a)
    .forEach((s, i) => {
      if (!i || turn(s.a, seats[i - 1].a) > 0.45) return;
      const a = seats[i - 1].a + 0.55,
        [x, z] = at(a, 1.35);
      Object.assign(s, { x, z, a, yaw: a, y: ground(x, z) ?? F });
    });
  return { fire: [X, F, Z], beds, seats, corners, way, own };
}

// All that, built: a Mason in the stuff of base/homes.js.
export function furnish(plan, home, n) {
  const b = new Mason(plan.seed + n),
    { under, seed } = plan,
    h = (i, k) => hash(seed + i, k, 2241),
    [X, Y, Z] = home.fire,
    ground = (x, z) => under.floor(x, Y + 0.9, z) ?? Y,
    stones = 7 + Math.floor(3 * h(0, 1));
  for (let i = 0; i < stones; i++) {
    const a = (i + 0.5 * h(i, 2)) * (6.283 / stones),
      r = 0.5 + 0.1 * h(i, 3),
      x = X + Math.sin(a) * r,
      z = Z + Math.cos(a) * r;
    b.block(x, ground(x, z) - 0.06, z, 0.2 + 0.12 * h(i, 4), 0.17 + 0.1 * h(i, 5), 0.18 + 0.08 * h(i, 6), { mat: STONE, course: -1, yaw: a + h(i, 7), tx: 0.8, tz: 0.8, ...no }); // prettier-ignore
  }
  b.block(X, Y - 0.02, Z, 0.8, 0.06, 0.8, { mat: BURNT, yaw: 0.4, tx: 0.8, tz: 0.8, ...no });
  b.block(X, Y + 0.03, Z, 0.34, 0.07, 0.3, { mat: GLOW, yaw: 0.9, tx: 0.7, tz: 0.7, ...no });
  for (let i = 0; i < 5; i++) {
    const a = i * 1.25 + h(i, 8);
    stick(b, [X + 0.42 * Math.sin(a), Y + 0.05, Z + 0.42 * Math.cos(a)], [X - 0.06 * Math.sin(a), Y + 0.24 + 0.1 * h(i, 9), Z - 0.06 * Math.cos(a)], 0.035, { mat: i % 3 ? BURNT : WOOD, ...no }); // prettier-ignore
  }
  // each bed as good as its owner could make it: straw or twigs, a skin or an old blanket, a bundle for the head
  home.beds.forEach((o, i) => {
    const s = put(b, o.x, o.y, o.z, o.yaw),
      dye = [9, 5, 11, 14, 8, 3][Math.floor(6 * h(i, 10))],
      crooked = 0.3 * (h(i, 11) - 0.5);
    if (!o.shared) {
      if (h(i, 12) < 0.3) twigs(put(b, o.x, o.y, o.z, o.yaw), 16, 0.55, i, 1.6);
      straw(s, 1, 1.75, seed + i);
      // what sticks out of it on every side
      for (let j = 0; j < 46; j++) {
        const q = k => hash(seed + i * 60 + j, k, 2243),
          a = 6.283 * q(1),
          x = 0.5 * Math.sin(a) * (0.6 + 0.4 * q(2)),
          z = 1.0 * Math.cos(a) * (0.75 + 0.25 * q(3)),
          t = a + 1.6 * (q(4) - 0.5),
          l = 0.1 + 0.2 * q(5);
        stick(s, [x - Math.sin(t) * l, 0.05 + 0.03 * q(6), z - Math.cos(t) * l], [x + Math.sin(t) * l, 0.01 + 0.06 * q(7), z + Math.cos(t) * l], 0.006 + 0.007 * q(8), { mat: STRAW, ...no }); // prettier-ignore
      }
      s.block(0.05 * h(i, 13), 0.05, 0.12, 0.78, 0.05, 1.35, {
        ...rag(dye),
        yaw: crooked,
        tx: 0.93,
        tz: 0.95,
      });
    }
    // what was thrown off in the morning, and what lies beside it
    s.block(0.3 - 0.6 * h(i, 14), 0.08, -0.62, 0.55, 0.1, 0.42, {
      ...rag(dye),
      yaw: 0.6 * h(i, 15),
      tx: 0.7,
      tz: 0.6,
    });
    s.block(0, 0.05, 0.8, 0.42, 0.13, 0.26, { ...(h(i, 16) < 0.5 ? rag(5 + (i % 4)) : { mat: STRAW, ...no }), yaw: crooked * 2, tx: 0.8, tz: 0.65 }); // prettier-ignore
  });
  const things = [
    q => stacked(q, 1 + 0.6 * h(1, 20), 0.5 + 0.4 * h(2, 20)),
    q => (sack(q, 11), sack(put(q, 0.46, 0, 0.12, 0.7), 14)),
    q => (bucket(q), jug(put(q, 0.32, 0, 0.12), seed), bowls(put(q, -0.3, 0, 0.1), seed)),
    q => (
      woven(q, h(6, 20), { form: 'back' }),
      h(3, 20) < 0.5 && woven(put(q, 0.6, 0, 0.2, 1), h(7, 20), { form: 'bushel', holds: 'nuts', full: 0.5 })
    ),
    q => h(4, 20) < 0.6 && hide(q),
    q => stool(q),
    q => billets(q, 7, 0.4, seed),
  ];
  let k = Math.floor(home.corners.length * h(5, 20));
  const used = [];
  for (const thing of things)
    for (let j = 0; j < home.corners.length; j++) {
      const o = home.corners[(k + j) % home.corners.length];
      if (used.some(u => Math.hypot(u.x - o.x, u.z - o.z) < 1.25)) continue;
      used.push(o);
      thing(
        put(
          b,
          o.x + 0.25 * Math.sin(o.a),
          o.y,
          o.z + 0.25 * Math.cos(o.a),
          o.a + 0.3 * (h(used.length, 21) - 0.5),
        ),
      );
      k += j + 1;
      break;
    }
  // a pot by the fire
  const s = home.seats[0]?.a ?? 0,
    x = X + 0.78 * Math.sin(s + 0.8),
    z = Z + 0.78 * Math.cos(s + 0.8),
    y = ground(x, z);
  b.block(x, y, z, 0.26, 0.2, 0.26, { mat: IRON, tx: 0.86, tz: 0.86, ...no }).block(x, y, z, 0.24, 0.2, 0.24, { mat: IRON, yaw: 0.785, tx: 0.86, tz: 0.86, ...no }); // prettier-ignore
  return b;
}

export class Lodgers {
  // lies(cave): the blocks that lie about in it, as a Mason.
  constructor(g, stage, lies) {
    Object.assign(this, { g, stage, lies, now: null, list: [], homes: new Map() });
  }
  // Those who live in that cave, or null: { id, x, z, men, cave }.
  in(c) {
    return this.g.outcasts?.camps().find(o => o.cave === c) ?? null;
  }
  home(c, n) {
    const key = c.id + '.' + n;
    let h = this.homes.get(key);
    if (!h) this.homes.set(key, (h = quarters(c.plan, n, this.lies(c).solids)));
    return h;
  }
  #ready() {
    if (this.crowd) return;
    const { g } = this,
      { stage } = g, // a room is drawn by the game's own stage, not by that of the land it lies in
      { homes } = g.roads,
      { U } = homes;
    this.group = new THREE.Group();
    this.stuff = homes.deep;
    this.crowd = new Crowd(stage, { max: 12, uFolk: U.uFolk, uFire: U.uFire, uBounce: U.uBounce, mat: this.stuff, into: this.group }); // prettier-ignore
    this.flame = new Flame(stage, [0.62, 0.8], { bare: true });
    this.group.add(this.flame.mesh);
  }
  // Somebody comes in. Gives back what they bump into and the light of the fire, or null if nobody lives there.
  open(c) {
    const o = this.in(c);
    if (!o) return null;
    this.#ready();
    const n = o.men.length,
      home = this.home(c, n),
      b = furnish(c.plan, home, n);
    this.now = { c, id: o.id, home, mesh: new THREE.Mesh(b.geometry(), this.stuff) };
    this.g.stage.scene.add(this.group);
    c.cavern.group.add(this.now.mesh);
    const [x, y, z] = home.fire;
    return { solids: b.solids, lamp: { at: [x, y + 0.62, z], c: [2.6, 1.15, 0.37], r: 3.2, flicker: 0.09 } };
  }
  close() {
    const { now } = this;
    if (!now) return;
    now.mesh.removeFromParent();
    now.mesh.geometry.dispose();
    this.group.removeFromParent();
    this.flame.out();
    this.list = [];
    this.now = null;
  }
  // at: where the cave's own 0, 0, 0 is drawn; lamp: that of the fire.
  update(dt, at, lamp) {
    const { now, g } = this;
    if (!now) return;
    const { deep } = g.stage;
    if (deep && !deep.objects.includes(this.group)) {
      deep.objects.push(this.group);
      deep.before = () => this.crowd.settle();
    }
    const o = g.outcasts.camps().find(q => q.id === now.id),
      { people } = g.roads,
      { under } = now.c.plan;
    this.list = o
      ? g.outcasts.bodies(o, g.date(), true).map(([p, q]) => {
          const x = q.x - at.x,
            z = q.z - at.z;
          return {
            ...people.look(g.outcasts.world, p, q),
            d: 0,
            y: at.y + (under.floor(x, q.y + 0.9, z) ?? q.y),
          };
        })
      : [];
    this.crowd.show(this.list, dt);
    // built up while somebody sits at it, and only kept in while they sleep or are out
    const up = this.list.filter(q => !q.asleep).length,
      want = !o ? 0 : up ? 1 : 0.45,
      k = (now.big = (now.big ?? want) + (want - (now.big ?? want)) * (1 - Math.exp(-dt * 0.5))),
      s = 0.55 + 0.45 * k,
      [x, y, z] = now.home.fire;
    if (k > 0.02) {
      this.flame.u.uSize.value.set(0.62 * s, 0.8 * s);
      this.flame.burn(at.x + x, at.y + y + 0.1 + 0.42 * s, at.z + z, dt, 1);
    } else this.flame.out();
    if (lamp) lamp.c = [2.6 * k, 1.15 * k, 0.37 * k];
  }
  // What is seen from outside: smoke that finds its way out under the roof of the mouth. near: the mouths that are built.
  signs(near) {
    const { stage } = this,
      { eye } = stage,
      m = near.filter(o => o.d && o.lived).sort((p, q) => Math.hypot(p.d.x - eye.x, p.d.z - eye.z) - Math.hypot(q.d.x - eye.x, q.d.z - eye.z))[0], // prettier-ignore
      t = stage.U.uTime.value,
      w = stage.U.uBreeze?.value;
    if (m && !this.smoke) {
      this.smoke = new Puffs(stage, 14, 9);
      this.smoke.list = Array.from({ length: 14 }, (_, i) => ({ i, x: 0, y: -999, z: 0, w: 1, h: 1, thick: 0, climb: 0, seed: hash(i, 7, 2242) })); // prettier-ignore
    }
    for (const p of this.smoke?.list ?? []) {
      p.thick = 0;
      if (!m) continue;
      const u = (t * 0.035 + p.i / 14) % 1,
        out = Math.min(1, u * 6);
      p.x = m.d.x - Math.sin(m.d.yaw) * (0.9 * out - 0.5) + (w?.x ?? 1) * 6 * u * u + 0.3 * Math.sin(p.i * 2 + u * 5); // prettier-ignore
      p.z = m.d.z - Math.cos(m.d.yaw) * (0.9 * out - 0.5) + (w?.y ?? 0.4) * 6 * u * u;
      p.y = m.d.y + m.tall * 0.86 + u * 11;
      p.w = 0.3 + u * 2.4;
      p.h = 0.35 + u * 2;
      p.thick = 0.4 * Math.min(1, u * 9) * (1 - u);
    }
  }
  // The graphics card gets its programs while somebody is still on the way.
  warm() {
    if (this.warmed) return;
    this.warmed = true;
    this.#ready();
    const b = new Mason(1).block(0, 0, 0, 1, 1, 1, no),
      m = new THREE.Mesh(b.geometry(), this.stuff);
    this.group.add(m);
    const done = () => {
      m.removeFromParent();
      m.geometry.dispose();
    };
    const { stage } = this.g;
    stage.renderer.compileAsync(this.group, stage.cam, stage.scene).then(done, done);
  }
}
