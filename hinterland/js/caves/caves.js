// The caves of the valley, for the one who plays: their mouths outside, the space behind each (base/under.js), made while somebody is still
// coming nearer, and what can be asked about them by whoever looks for a place to live: near(). plan.js says how each is laid out,
// where.js where they are and what they do to the ground. ../../CAVES.md says why they are as they are.
import { Mason, VOID, ROCK, PALE } from 'base/blocks.js';
import { Cavern } from 'base/cavern.js';
import { egg, skin, all } from 'base/forms.js';
import { hash, noise3, smooth } from 'base/random.js';
import { caves, mouthsNear } from './where.js';
import { bears, behind, camps, curled, hanging, COLOURS as SKINS } from './dwellers.js';
import { Lodgers } from './lodgers.js';

const SEEN = 420, // how far off a mouth is built
  MAKE = 140, // how near somebody is before the inside is begun
  WOOD = 101,
  ASH = 102,
  STRAW = 103,
  BONE = 104,
  COLOURS = { [WOOD]: [0.2, 0.14, 0.09], [ASH]: [0.05, 0.048, 0.045], [STRAW]: [0.36, 0.27, 0.13], [BONE]: [0.62, 0.57, 0.45], ...SKINS },
  d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); // prettier-ignore

// The rock round a mouth, and the dark in it. In the mouth's own frame: its front to -z.
// lived: a bear goes in and out there.
function rockface(m, lived) {
  const { d, c } = m,
    b = new Mason(c.seed + Math.round(d.z)),
    { w, tall } = d,
    h = i => hash(c.seed + Math.round(d.x * 3), i, 2210),
    rock = (x, y, z, W, H, D, o) =>
      b.block(x, y, z, W, H, D, { mat: ROCK, course: 0, tx: 0.74, tz: 0.8, ...o });
  const open = c.kind === 'shelter',
    seed = c.seed + Math.round(d.z),
    deep = open ? 2 : 9, // how far in the hole goes before there is a wall
    H = tall + (open ? 1.9 : 2.8) + 0.8 * h(1),
    W = w + 2.4 + 1.2 * h(2),
    lean = 0.5 * (h(3) - 0.5),
    out = { c: [0, tall / 2, 1.8], r: 1.35 * Math.max(W, H) + 0.8 },
    lumps = [
      egg([lean, tall * 0.35, 2.7], [W, H - tall * 0.35, 2.9 + 0.4 * h(4)]),
      egg([(h(6) < 0.5 ? -1 : 1) * W * 0.7, tall * 0.2, 2.2], [W * 0.62, H * 0.62, 2.7]),
      egg([(h(6) < 0.5 ? 1 : -1) * W * 0.35, H * 0.75, 3], [W * 0.75, H * 0.42, 2.8]),
    ];
  b.skin(
    all(
      skin({
        seed: h(5),
        cell: open ? 0.34 : 0.27,
        melt: 0.5,
        most: 0.5,
        floor: -0.6,
        rough: (x, y, z) =>
          0.34 * noise3(x * 0.6, y * 0.9, z * 0.6, seed) + 0.12 * noise3(x * 1.7, y * 2.2, z * 1.7, seed + 2) + 0.09 * Math.sin(y * 4.6 + 1.3 * noise3(x * 0.4, y * 0.4, z * 0.4, seed + 1)), // prettier-ignore
        parts: [
          {
            ...out,
            d(x, y, z) {
              // a lump of the cliff, and what was washed out of it: wider low down, never quite even
              const u = Math.abs(x) / (w * (1.04 - 0.1 * Math.max(0, z))),
                v = Math.max(0, y) / tall,
                hole = Math.max(
                  (Math.sqrt(u * u * u * u + v * v * v * v) ** 0.5 - 1) * Math.min(w, tall),
                  z - deep,
                );
              return Math.max(Math.min(...lumps.map(e => e.d(x, y, z))), -hole);
            },
          },
        ],
        mark: () => ({ mat: ROCK }),
      }),
    ).geometry,
  );
  const side = (x0, x1, y0, y1, z0, z1) => b.solidOnly([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], ROCK); // prettier-ignore
  side(-W * 0.85, -w - 0.3, -1, H * 0.7, 0.55, 3);
  side(w + 0.3, W * 0.85, -1, H * 0.7, 0.55, 3);
  side(-W * 0.6, W * 0.6, tall + 0.1, H * 0.9, 0.55, 3);
  for (let i = 0; i < 9; i++) {
    const s = i % 2 ? 1 : -1,
      q = 0.2 + 0.6 * h(i + 20) ** 2;
    rock(s * (w + 0.1 + 1.7 * h(i + 30)), -0.25 * q, 0.2 - 3 * h(i + 40), q * 1.4, q * 0.8, q, { yaw: 6 * h(i + 50), roll: 0.4 * (h(i + 60) - 0.5) }); // prettier-ignore
  }
  if (lived)
    // what it has eaten, before the door
    for (let i = 0; i < 16; i++)
      b.block((h(i + 70) - 0.5) * 3.4, -0.01, -1.2 - 2.6 * h(i + 90), 0.05 + 0.05 * h(i + 110), 0.05, 0.16 + 0.3 * h(i + 130), { mat: PALE, course: 0, yaw: 6 * h(i + 150), solid: false }); // prettier-ignore
  if (!open) {
    const dark = (...o) => b.box(...o, { mat: VOID, course: 0 });
    dark(-w - 0.4, w + 0.4, -0.5, tall + 0.3, 0.95, 1.3);
    dark(-w, w, -0.5, 0.012, 0.7, 1.3);
  }
  return b;
}
// What lies about inside, as one Mason in the cave's own numbers.
function litter(p, under) {
  const b = new Mason(p.seed),
    h = (i, k) => hash(p.seed + i, k, 2211),
    ground = (x, y, z) => under.floor(x, y + 0.9, z);
  (p.boulders ?? []).forEach(([x, y, z, r, n, s], k) => {
    for (let i = 0; i < n; i++) {
      const a = 6.283 * h(i, k * 9 + 1),
        d = r * Math.sqrt(h(i, k * 9 + 2)),
        X = x + Math.cos(a) * d,
        Z = z + Math.sin(a) * d,
        f = ground(X, y, Z);
      if (f === null) continue;
      const q = s * (0.25 + 1.0 * h(i, k * 9 + 3) ** 2.2);
      // the way through stays open
      if (
        q > 0.3 &&
        p.links.some(l => l.pts.some((v, j) => j && near(l.pts[j - 1], v, X, f, Z) < 0.75 + q * 0.6))
      )
        continue;
      b.block(X, f - 0.18 * q, Z, q * 1.5, q * (0.5 + 0.5 * h(i, k * 9 + 4)), q * 1.1, { mat: ROCK, course: 0, tx: 0.8, tz: 0.75, yaw: 6 * h(i, k * 9 + 5), roll: 0.5 * (h(i, k * 9 + 6) - 0.5), solid: q > 0.35 }); // prettier-ignore
    }
  });
  for (const [x, y, z] of p.bones ?? [])
    for (let i = 0; i < 11; i++) {
      const X = x + 1.3 * (h(i, 92) - 0.5),
        Z = z + 1.3 * (h(i, 93) - 0.5),
        f = ground(X, y, Z);
      if (f !== null) b.block(X, f, Z, 0.04 + 0.03 * h(i, 94), 0.04, 0.12 + 0.28 * h(i, 95), { mat: BONE, course: 0, yaw: 6 * h(i, 96), solid: false }); // prettier-ignore
    }
  return b;
}
const lies = c => (c.litter ??= litter(c.plan, c.plan.under));
// What the last who slept there left behind.
function left(p, under) {
  const b = new Mason(p.seed + 1),
    h = (i, k) => hash(p.seed + i, k, 2211),
    ground = (x, y, z) => under.floor(x, y + 0.9, z);
  const {
      at: [x, y, z],
      yaw,
    } = p.camp,
    f = ground(x, y, z) ?? y,
    to = (a, c) => [x + a * Math.cos(yaw) + c * Math.sin(yaw), z - a * Math.sin(yaw) + c * Math.cos(yaw)],
    put = (a, c, ...o) => {
      const [X, Z] = to(a, c);
      b.block(X, (ground(X, y, Z) ?? f) + o[3], Z, ...o.slice(0, 3), { course: 0, solid: false, ...o[4] });
    };
  for (let i = 0; i < 9; i++) {
    const [X, Z] = to(0.42 * Math.cos(i * 0.7), 0.42 * Math.sin(i * 0.7));
    b.block(X, (ground(X, y, Z) ?? f) - 0.03, Z, 0.24, 0.15 + 0.06 * h(i, 90), 0.18, { mat: ROCK, course: 0, yaw: i * 0.7, solid: false }); // prettier-ignore
  }
  put(0, 0, 0.62, 0.035, 0.62, 0, { mat: ASH, tx: 0.8, tz: 0.8 });
  for (let i = 0; i < 3; i++) put(0.05 * i, 0, 0.09, 0.07, 0.5, 0.03, { mat: ASH, yaw: yaw + i * 1.1 });
  put(1.5, 0.3, 0.95, 0.1, 1.9, 0, { mat: STRAW, yaw, tx: 0.92, tz: 0.94 });
  put(1.5, 1.05, 0.7, 0.09, 0.3, 0.09, { mat: STRAW, yaw: yaw + 0.1, tx: 0.8 });
  for (let i = 0; i < 6; i++) put(-1.3 + 0.11 * (i % 3), -0.6, 0.09, 0.09, 0.7, 0.09 * Math.floor(i / 3), { mat: WOOD, yaw: yaw + 0.1 * h(i, 91) }); // prettier-ignore
  return b;
}
const near = (a, b, x, y, z) => {
  const v = b.map((q, i) => q - a[i]),
    t = Math.max(0, Math.min(1, ((x - a[0]) * v[0] + (y - a[1]) * v[1] + (z - a[2]) * v[2]) / (v[0] ** 2 + v[1] ** 2 + v[2] ** 2 || 1))); // prettier-ignore
  return Math.hypot(a[0] + v[0] * t - x, a[1] + v[1] * t - y, a[2] + v[2] * t - z);
};

export class Caves {
  // wild: the bears and bats outside (wilds.js); birds: what draws the bats that leave together (base/birds.js).
  constructor(g, stage, rooms, { wild = null, birds = null } = {}) {
    Object.assign(this, { g, stage, rooms, wild, birds, list: caves });
    this.fronts = new Map();
    this.made = new Map(); // the inside of the last few
    this.looking = 0;
    this.lodgers = new Lodgers(g, stage, lies);
    this.taken = new Map(); // place -> who lives there
  }
  tend(dt, all) {
    const { stage, rooms } = this,
      { eye } = stage;
    if ((this.looking -= dt) > 0 && !all) return;
    this.looking = 0.5;
    if (rooms.now) return;
    const l = mouthsNear(eye.x, eye.z, SEEN),
      keep = new Set(l.map(m => m.d));
    for (const [d, e] of this.fronts)
      if (!keep.has(d) && Math.hypot(e.d.x - eye.x, e.d.z - eye.z) > SEEN + 60) {
        stage.take(e.on);
        e.on.object.geometry.dispose();
        this.fronts.delete(d);
      }
    const at = m => Math.hypot(m.x - eye.x, m.z - eye.z);
    l.sort((a, b) => at(a) - at(b));
    let n = all ? 1e9 : 1;
    for (const m of l) {
      if (this.fronts.has(m.d) || n-- <= 0) continue;
      const lived = !!this.lodgers.in(m.c),
        b = rockface(m, !!this.bear(m.c)),
        d = { x: m.x, y: m.y, z: m.z, yaw: m.d.yaw },
        on = stage.mesh(b, d);
      on.object.rotation.y = d.yaw;
      this.fronts.set(m.d, { d, lived, tall: m.d.tall, c: m.c, on, solids: b.solids, rooms: m.c.kind === 'shelter' ? [{ c: [0, 1, 1], h: [2.6, 2, 1.8] }] : [], r: 8 }); // prettier-ignore
    }
    for (const e of this.fronts.values()) e.lived = !!this.lodgers.in(e.c);
    const m = l.find(m => m.c.kind !== 'shelter');
    if (m && at(m) < MAKE && this.lodgers.in(m.c)) this.lodgers.warm();
    if (m && at(m) < MAKE && !this.making && !this.made.has(m.c)) this.#make(m.c, all === true);
  }
  // Its doors are there from the moment its inside has been begun.
  #make(c, now) {
    const { plan: p } = c,
      { under } = p;
    lies(c);
    c.cavern = new Cavern(this.g.stage, under, {
      drips: p.drips,
      stream: p.stream.map(([x, y, z, w, white]) => ({ at: [x, y, z], w, white })),
      falls: p.falls,
      pools: p.pools,
      blocks: c.litter,
      tint: m => COLOURS[m],
    });
    this.made.set(c, c.cavern);
    c.w = this.rooms.space(c.o, under, () => this.#open(c));
    if (now) c.cavern.build();
    else this.making = c;
    if (this.made.size > 4) {
      const [old] = [...this.made.keys()];
      this.made.get(old).dispose();
      this.made.delete(old);
      this.rooms.drop(old.w);
      old.cavern = old.w = null;
    }
  }
  #open(c) {
    if (window.BASE_TEST || c.cavern.build(250)) c.cavern.build();
    if (!c.cavern.making && this.making === c) this.making = null;
    this.now = c;
    const live = this.lodgers.open(c);
    this.#within(c, !!live);
    return {
      group: c.cavern.group,
      things: [{ d: { x: 0, y: 0, z: 0, yaw: 0 }, solids: c.litter.solids.concat(live?.solids ?? []) }],
      ambient: [0.0035, 0.004, 0.005],
      fog: [0, 0, 0],
      thick: 0.012,
      lamps: [{ at: [0, 1, 0], c: [0, 0, 0], r: 9 }, ...(live ? [live.lamp] : [])],
      left: () => {
        this.now = null;
        this.lodgers.close();
      },
    };
  }
  // ---- who lives there. The bear whose den this is, if it is alive.
  bear(c) {
    const b = c.kind === 'den' && [...bears().values()].find(b => b.c === c);
    return b && !this.wild?.gone(b.id) ? b : null;
  }
  get winter() {
    return this.wild?.season === 3;
  }
  // The bear of a square of 900 m, for base/wild.js: about its den from spring to autumn, and in winter in it, where only whoever goes in meets it.
  den(i, j) {
    const b = !this.winter && bears().get(i + ',' + j);
    return b && this.bear(b.c) ? { ...b, small: this.wild.young(b.k) } : null;
  }
  // The mouth near by that bats come out of at dusk.
  roost(x, z) {
    const m = mouthsNear(x, z, 60)
      .filter(m => this.places(m.c).some(p => p.kind === 'cave'))
      .sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
    return m ? { x: m.x, y: m.y, z: m.z, yaw: m.d.yaw } : null;
  }
  // At dusk all the bats of a cave leave it together. Those of the great cave are many; once an evening, for whoever is near enough to see it.
  #leave() {
    const { g, stage, wild, birds } = this,
      { st } = g,
      sun = stage.sky.sun.y;
    // from sunset until it is too dark to see them
    if (!birds || !wild || this.winter || (g.air?.rain ?? 0) > 0.4) return;
    if (sun > 0.03 || sun < -0.1 || st.T % 1 < 0.4) return;
    const day = Math.floor(st.T);
    if (this.evening !== day) {
      this.evening = day;
      this.flown = new Set();
    }
    for (const { c, d, x, y, z } of mouthsNear(st.x, st.z, 170)) {
      if (this.flown.has(c.id) || d !== c.plan.doors[0] || !this.places(c).some(p => p.kind === 'cave'))
        continue;
      this.flown.add(c.id);
      const many = c.kind === 'river';
      this.pours = { x, y, z, s: birds.stream({ from: { x, y: y + d.tall * 0.6, z }, yaw: d.yaw, w: d.w, n: many ? 620 : 80 + Math.floor(60 * hash(c.seed, 5, 2232)), secs: many ? 13 : 5, high: many ? 22 : 15, r: many ? 20 : 13, size: 0.5 }) }; // prettier-ignore
    }
  }
  // The level ground before each dry cave that people could live in: [[x, z], ...], and which cave that is.
  camps() {
    return camps();
  }
  behind(x, z) {
    return behind(x, z);
  }
  // Where n people have what in there (lodgers.js).
  home(c, n) {
    return this.lodgers.home(c, n);
  }
  // That bear as it walks about outside, or nothing: some are late to bed.
  #abroad({ id }) {
    return [...(this.wild?.bears.values() ?? [])].find(e => e?.b.id === id)?.b;
  }
  // Those who are at home, as somebody comes in: a bear in winter, bats by day and all winter. lived: people live here.
  #within(c, lived) {
    const { cavern, plan: p } = c,
      { under } = p;
    cavern.take(c.guests ?? []);
    c.guests = p.camp && !lived ? cavern.put(left(p, under)) : [];
    this.sleeper = null;
    const b = this.winter && this.bear(c);
    if (b && !this.#abroad(b)) {
      const [x, y, z] = p.places.find(q => q.kind === 'den').at,
        [d] = p.doors,
        X = x + 0.45 * Math.sin(d.yaw),
        Z = z + 0.45 * Math.cos(d.yaw),
        f = under.floor(X, y + 0.8, Z) ?? y,
        on = cavern.put(curled(X, f, Z, d.yaw - 0.25, 1.05 + 0.15 * b.k, c.seed));
      if (b.cubs)
        on.push(
          ...cavern.put(
            curled(X - 0.85 * Math.cos(d.yaw), f, Z + 0.85 * Math.sin(d.yaw), d.yaw - 0.9, 0.42, c.seed + 1),
          ),
        ); // against her belly
      this.sleeper = { on, x: X, y: f, z: Z };
      c.guests.push(...on);
    }
    this.bats = p.places
      .filter(q => q.roof)
      .flatMap((q, i) => cavern.put(hanging(under, q.at, c.kind === 'river' ? 34 : 9, c.seed + i)));
    c.guests.push(...this.bats);
  }
  #guests(p, dark) {
    const { g, sleeper: b } = this;
    for (const m of this.bats) m.visible = this.winter || dark < 0.5;
    if (!b) return;
    // eight breaths a minute
    const k = 1 + 0.022 * Math.sin((g.clock ?? 0) * 0.85);
    for (const m of b.on) {
      m.scale.y = k;
      m.position.y = b.y * (1 - k);
    }
    const d = Math.hypot(p[0] - b.x, p[2] - b.z);
    if (d < 4.5 && !b.told) {
      b.told = true;
      this.wild.hear('huff', { x: g.st.x, z: g.st.z, seed: 0.4 });
      g.hint(
        'A bear, asleep. It breathes about as often as you would like to. Go out the way you came in.',
        6,
      );
    }
    if (d < 1.5 && !b.woken && g.shell?.playing) {
      b.woken = true;
      this.wild.hear('roar', { x: g.st.x, z: g.st.z, seed: 0.4 });
      g.shell.blink(() => this.#thrown());
    }
  }
  // It was awake sooner than whoever came too near it had thought. One blow, never the last one, and they are outside.
  #thrown() {
    const { rooms, g } = this,
      { st } = g;
    if (!rooms.now?.shape) return;
    const [d] = rooms.now.w.ends;
    st.x = d.x - 2.4 * Math.sin(d.yaw);
    st.z = d.z - 2.4 * Math.cos(d.yaw);
    rooms.leave(0);
    g.fight.bitten({ kind: 'bear', x: d.x, z: d.z }, Math.max(0, Math.min(0.2, (st.hp ?? 1) - 0.15)));
    g.hint('You are outside, and you do not remember how. It has stayed in there. Let it sleep.', 7);
  }
  // What can be seen and heard before the door of somebody who should be left alone.
  #signs() {
    const { g } = this,
      { st } = g;
    if (!this.wild || !g.shell?.playing || g.lift?.() > 0) return;
    for (const { c } of mouthsNear(st.x, st.z, 11)) {
      const b = this.bear(c),
        o = b && this.#abroad(b),
        key = c.id + this.winter;
      if (!b || this.warned?.has(key) || (o && Math.hypot(o.x - st.x, o.z - st.z) < 70)) continue; // it can be seen
      (this.warned ??= new Set()).add(key);
      g.hint(
        this.winter
          ? 'Bones before the hole, and warm air coming out of it. Something large is asleep in there.'
          : 'Bones before the hole, and tracks as wide as your hand. Whoever lives here is out, and will be back.',
        7,
      );
    }
  }
  update(dt) {
    const { now, rooms, g } = this;
    if (!now && (this.heed = (this.heed ?? 0) - dt) < 0) {
      this.heed = 0.7;
      this.#signs();
      this.#leave();
      const { pours: b, wild } = this;
      if (b && !b.s.done && b.s.t < 26 && Math.random() < 0.6 && Math.hypot(b.x - g.st.x, b.z - g.st.z) < 40) wild.hear('squeak', { x: b.x, z: b.z, seed: Math.random() }); // prettier-ignore
    }
    if (this.making?.cavern.build(now ? 5 : 3)) this.making = null;
    const c = now?.cavern ?? this.making?.cavern;
    if (!this.warm && c?.tris) {
      this.warm = true; // the graphics card gets its programs before anybody needs them
      g.stage.renderer.compileAsync(c.group, g.stage.cam, g.stage.scene).catch(() => {});
    }
    if (!rooms.now) this.lodgers.signs([...this.fronts.values()]);
    if (!now || !rooms.now) return void (g.fight && (g.fight.dark = 0));
    this.lodgers.update(dt, rooms.now.at, rooms.now.lit[1]);
    // how light it is outside, and with it how light it is in here
    const { sky } = g.stage,
      sun = Math.max(0, Math.min(1, (sky.sun.y + 0.12) / 0.4)),
      day = (0.012 + 1.5 * sun ** 1.4) * (1 - 0.5 * (g.air?.storm ?? 0)) * (1 - 0.35 * (g.air?.rain ?? 0));
    now.cavern.uDay.value.setRGB(day, day * 1.04, day * 1.12);
    // the traveller is lit by the same day, as if by a lamp in the nearest mouth
    const { st } = g,
      { at, lit } = rooms.now,
      p = [st.x - at.x, st.y - at.y + 1, st.z - at.z],
      { under } = now.plan;
    this.#guests([st.x - at.x, 0, st.z - at.z], smooth(0.02, -0.12, sky.sun.y));
    if (!rooms.now) return;
    const y = under.floor(...p) ?? 0;
    // where the light is lost in a great hall the eye opens wider
    rooms.now.bright = 1 + 1.5 * smooth(3.5, 10, (under.roof(...p) ?? 0) - y);
    const d = [...now.plan.doors].sort((a, b) => d3(p, [a.x, a.y, a.z]) - d3(p, [b.x, b.y, b.z]))[0],
      k = (this.dim ??= 0),
      want = now.cavern.day(p, null, under.depth(...p)) * day;
    this.dim += (want - k) * 0.2;
    // where nothing is to be seen they light a torch, if they have a hand free for it (base/fight.js)
    g.fight.dark = this.dim < (g.fight.dark ? 0.05 : 0.02) ? 1 : 0;
    if (!this.told && this.dim < 0.004 && !this.lodgers.now && g.fight.arm.both && g.shell?.playing) {
      this.told = true;
      g.hint('It is too dark to see your own hands. With one of them free you could hold a torch.', 6);
    }
    lit[0].at = [at.x + d.x, at.y + d.y + d.tall * 0.7, at.z + d.z];
    const r = d3(p, [d.x, d.y + d.tall * 0.7, d.z]),
      f = this.dim * 1.6 * (1 + (r * r) / 81);
    lit[0].c = [f, f * 1.04, f * 1.12];
    g.stage.deepU.uLampC.value[0].set(...lit[0].c, 9);
  }
  around(x, z, r) {
    const l = [];
    for (const e of this.fronts.values()) if (Math.hypot(e.d.x - x, e.d.z - z) < e.r + r) l.push(e);
    return l;
  }
  // The water that is heard in there.
  loud() {
    const f = this.now?.plan.falls?.[0],
      { st } = this.g,
      at = this.rooms.now?.at;
    if (!f || !at) return 0;
    return 0.75 / (1 + (d3([st.x - at.x, st.y - at.y, st.z - at.z], f.at) / 15) ** 2);
  }
  spots() {
    const { now, rooms, g } = this,
      l = [];
    if (!now) return l;
    const { at } = rooms.now,
      { st } = g,
      p = [st.x - at.x, st.y - at.y, st.z - at.z],
      out = q => ({ x: at.x + q[0], y: at.y + q[1], z: at.z + q[2] });
    for (const f of now.plan.falls ?? []) l.push({ kind: 'fall', ...out(f.at), loud: 0.6, near: 7 });
    const s = [...now.plan.stream].sort((a, b) => d3(p, a) - d3(p, b))[0];
    if (s) l.push({ kind: 'brook', ...out(s), loud: 0.7 });
    return l;
  }
  // For whoever looks for a place to live, sleep or hide: places of that kind within r of x, z in the world, the nearest first.
  // kinds: 'shelter' (a dry roof, open to the front), 'den' (big enough for a bear), 'camp' (a dry floor where people can stay), 'cave' (dark, still, with a roof for bats to hang from: y is the roof),
  // 'nook' (only for the small), 'lookout' (a hole high in a wall, over a 'camp' or a hall, with a way to a 'nook' behind it), 'water', 'mouth' (standing before a cave).
  // Each: { id, kind, x, y, z, yaw: as its door has it, front to -z at 0, r and w: how much room, dry, wet, dark, hidden (all 0..1), taken, cave, mouth: { x, y, z, yaw } }. y is as if the mountain were
  // solid: somebody who is in there is not seen from outside, only in the cave itself (inside(place)).
  near(kind, x, z, r) {
    const l = [];
    for (const c of caves) {
      if (Math.abs(c.o.x - x) > r + 130 || Math.abs(c.o.z - z) > r + 130) continue;
      for (const o of this.places(c))
        if (o.kind === kind && Math.hypot(o.x - x, o.z - z) < r)
          l.push({
            ...o,
            taken:
              this.taken.get(o.id) ??
              (kind === 'den' && this.bear(c) ? 'bear' : this.lodgers.in(c) ? 'people' : null),
          });
    }
    return l.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
  }
  places(c) {
    if (c.places) return c.places;
    const { o, plan: p } = c;
    if (c.kind === 'shelter') {
      const [d] = p.doors;
      return (c.places = [{ id: c.id + '/0', kind: 'shelter', x: o.x, y: o.y, z: o.z, yaw: d.yaw, r: 2.6, w: 2.6, dry: 0.8, wet: 0.2, dark: 0.2, hidden: 0.25, cave: c.id, mouth: { ...o } }]); // prettier-ignore
    }
    return (c.places = p.places.map((q, i) => {
      const [x, y, z] = q.at,
        d = [...p.doors].sort((a, b) => d3(q.at, [a.x, a.y, a.z]) - d3(q.at, [b.x, b.y, b.z]))[0],
        deep = Math.min(90, p.under.depth(x, y + 0.6, z));
      return { id: c.id + '/' + i, kind: q.kind, r: q.w ?? 1.5, wet: 1 - (q.dry ?? 0.3), x: o.x + x, y: o.y + y, z: o.z + z, yaw: d.yaw, w: q.w ?? 1.5, dry: q.dry ?? 0.3, dark: 1 - Math.exp(-deep / 9), hidden: Math.min(1, 0.35 + deep / 60), roof: !!q.roof, cave: c.id, mouth: { x: o.x + d.x, y: o.y + d.y, z: o.z + d.z, yaw: d.yaw } }; // prettier-ignore
    }));
  }
  take(id, who) {
    if (this.taken.has(id) && this.taken.get(id) !== who) return false;
    this.taken.set(id, who);
    return true;
  }
  leave(id) {
    this.taken.delete(id);
  }
  // The space itself, for whoever moves about in there: { at: [x, y, z] of its own 0, 0, 0 as it is drawn now, or null; under }.
  space(id) {
    const c = caves.find(c => c.id === id);
    return c && { under: c.plan.under, at: this.now === c ? this.rooms.now?.at : null };
  }
}
