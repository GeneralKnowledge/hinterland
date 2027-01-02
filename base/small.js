// Small life, seen only from close by and only near the walker: rabbits round their burrows, frogs that leap in before one has quite seen them,
// lizards on warm stones, dragonflies, flies; and one that is not small, the crocodile, which lies
// like a log. Each lives where the land has a place for it. How they look is in bodies.js, how they keep together and take fright in kin.js.
// Off until a game makes one.
import { COATS as KEPT } from './farmyard.js';
import { Bodies } from './bodies.js';
import { among, fright, calm, TEMPER, wrap } from './kin.js';
import { hash } from './random.js';
import { within } from './paces.js';
import { own } from './herds.js';

const cap = (v, a, b) => Math.min(b, Math.max(a, v)),
  R = (a, b) => a + (b - a) * Math.random(),
  to = (v, w, k) => v + (w - v) * (1 - Math.exp(-k)),
  family = p => p.warren ?? p.id,
  far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  way = (a, b) => Math.atan2(a.x - b.x, a.z - b.z); // the heading from a to b
export const COATS = {
  squirrel: [[0x6e4128, 0xb9a88c, 0, 0x0b0908], [0x4a3224, 0xb0a084, 0, 0x0b0908]], // prettier-ignore
  fox: [[0x5e331a, 0xa9a090, 0x1a1412, 0x0c0a09]],
  rabbit: [[0x5c4c38, 0xb3a48c, 0x3a2c24, 0x0c0a08], [0x6b5a42, 0xb8aa92, 0x3a2c24, 0x0c0a08]], // prettier-ignore
  frog: [[0x3f4f1f, 0x9a9a62, 0xa88a2a, 0x080806], [0x5a4526, 0x9c8c62, 0xa88a2a, 0x080806]], // prettier-ignore
  lizard: [[0x5a5136, 0x8c8258, 0x2f2a1c, 0x0a0906], [0x46562a, 0x8a8c52, 0x26301a, 0x0a0906], [0x9a7a4c, 0xc4aa7c, 0x5a4428, 0x0a0906]], // prettier-ignore
  dragonfly: [[0x2c5668, 0x6a7a74, 0, 0x14181a], [0x7a3a26, 0x7a6a5c, 0, 0x1a1412]], // prettier-ignore
  fly: [[0x0d0c0b]],
  hare: [[0x604c32, 0xbcae92, 0x3a2c24, 0x0c0a08], [0x6e593a, 0xc2b498, 0x3a2c24, 0x0c0a08]], // prettier-ignore
  badger: [[0x6a665f, 0xd4d0c2, 0x24201c, 0x0c0b0a]],
  otter: [[0x3a2a1c, 0x9a8466, 0x2a1e14, 0x0a0806], [0x46341f, 0xa8906e, 0x2a1e14, 0x0a0806]], // prettier-ignore
  roe: [[0x6e4226, 0xc8ac84, 0x3a2a1c, 0x0c0906, 0x2a1c12]],
  vole: [[0x5c4024]],
  shrew: [[0x38302a]],
  pheasant: [[0x70300f, 0x10301e, 0xc8c2b0, 0x6a5a3a, 0x080606], [0x8a6a44, 0x6a5238, 0xa89070, 0x6a5a3a, 0x080606]], // prettier-ignore
  partridge: [[0x6a5238, 0xa85a24, 0x8a7a68, 0x7a4a30, 0x080606]],
  adder: [[0x6a5c46, 0x8a8068, 0, 0x17120c], [0x5a3a22, 0x8a6c4c, 0, 0x1c100a], [0x100e0d, 0x1a1715, 0, 0x060505]], // prettier-ignore
  grassnake: [[0x3c4224, 0xc4b860, 0, 0x0e0e08]],
  polecat: [[0x2a1d14, 0xb8a47e, 0x1a120c, 0x0a0806]],
  stoat: [[0x7a4a22, 0xe0d4b0, 0x2a1a10, 0x0c0806], [0xc8c4b6, 0xd4d0c2, 0x8a8478, 0x0c0806]], // prettier-ignore
  weasel: [[0x8a5424, 0xe4d8b8, 0x3a2414, 0x0c0806]],
  crayfish: [
    [0x3c2a18, 0x8a6a40, 0, 0x0c0806],
    [0x1c3c78, 0x4a78a8, 0, 0x060a10],
  ], // one in a great many is blue
  hedgehog: [[0x3a2e20, 0x9a8462, 0xc4b290, 0x0c0906]],
  toad: [[0x4a3a22, 0x8a7a52, 0xa8741a, 0x080806]],
  newt: [[0x2a2416, 0xc8701a, 0x14100a, 0x0a0906]],
  marten: [[0x3c2412, 0xd8c488, 0x1c100a, 0x0a0806]],
  wildcat: [[0x5a4c38, 0x9a8a6a, 0x8b9a2c, 0x111111]],
  lynx: [[0x8a6838, 0xc8b490, 0x8a5a44, 0x0e0a08]],
  elk: [[0x4a3222, 0x9a8464, 0x2a1e14, 0x0c0906, 0x6a5440]],
  auroch: [[0x201712, 0x4a3a2c, 0xb9a58a, 0x100c0a], [0x4a2614, 0x6a4a30, 0xb9a58a, 0x100c0a]], // prettier-ignore
  woodpecker: [[0x151312, 0xd8d2c2, 0xa81c12, 0x0a0908]],
  jackal: [[0x9a7a44, 0xd0bc94, 0x5a4428, 0x0e0a08]],
  dog: KEPT.dog,
  crab: [
    [0x6a2e14, 0xa8603a, 0, 0x0a0806],
    [0x3a4426, 0x8a7a52, 0, 0x0a0806],
  ],
  spider: [[0x1c140e], [0x5a4426]],
  moth: [[0xa89c82], [0x6a5c46]],
  turtle: [[0x5a3c1c, 0x9a8458, 0, 0x0a0806]],
  dolphin: [[0x47586a, 0xb4b8b6]],
  whale: [[0x222c36, 0x8c9496]],
  stork: [[0xcac4b6, 0x161616, 0x9a2c14, 0x0a0a0a]],
  cormorant: [[0x121a18, 0x161c1a, 0x9a7a2a, 0x121614, 0x101816, 0x121a18, 0x121a18]],
  cat: KEPT.cat,
  peacock: [[0x0c2a5a, 0x14482a, 0xb08a24, 0x3a3428, 0x060606], [0x6a5a42, 0x8a7a5c, 0x7a6a4c, 0x3a3428, 0x060606]], // prettier-ignore
  scorpion: [[0x8a6a2c, 0x8a6a2c, 0, 0x1a1208]],
  snail: [[0x6a4a26, 0x8a7a5a, 0, 0x1a140c]],
  beetle: [[0x0c100c], [0x141c3a], [0x3a200c]],
  wasp: [[0xc89a10]],
  rat: [[0x4a3a28, 0x9a7468, 0, 0x0a0806], [0x221e1b, 0x7a5c56, 0, 0x060505], [0x57514a, 0x9a7a72, 0, 0x0a0806]], // prettier-ignore
  crocodile: [[0x3a3a2a, 0x8a8260, 0x9a8a2a, 0x080806, 0xc4b890, 0x8a5a48]],
};
// share of the setts' woods, how many more than one, sees, flees, speed
const WOODS = {
  jackal: [0, 2, 26, 12, 13.5],
  roe: [0.4, 2, 32, 16, 16],
  elk: [0.07, 5, 45, 22, 14],
  auroch: [0.06, 6, 24, 9, 11],
  marten: [0.06, 1, 14, 7, 9],
  wildcat: [0.05, 1, 18, 10, 12],
  lynx: [0.03, 1, 35, 18, 16],
};
const pickOf = r => Object.keys(WOODS).find(k => (r -= WOODS[k][0]) < 0);
const MANY = {
  rabbit: 14,
  frog: 8,
  lizard: 6,
  dragonfly: 6,
  fly: 18,
  crocodile: 15,
  rat: 24,
  hare: 8,
  badger: 6,
  otter: 4,
  roe: 6,
  vole: 12,
  shrew: 8,
  pheasant: 6,
  partridge: 16,
  adder: 4,
  grassnake: 4,
  polecat: 3,
  stoat: 3,
  weasel: 4,
  crayfish: 12,
  hedgehog: 4,
  toad: 4,
  newt: 6,
  marten: 2,
  wildcat: 2,
  lynx: 2,
  elk: 6,
  auroch: 8,
  woodpecker: 2,
  crab: 24,
  spider: 16,
  moth: 60,
  turtle: 14,
  dolphin: 6,
  whale: 1,
  stork: 10,
  cormorant: 6,
  dog: 24,
  cat: 24,
  squirrel: 6,
  fox: 2,
  jackal: 4,
  peacock: 4,
  scorpion: 8,
  snail: 16,
  beetle: 12,
  wasp: 24,
};

export class Small {
  // land: { h(x, z), dark(): 0..1, low(): 0..1 how low the sun stands, if anything says so, warm(): 0..1 how warm the day is, summer: true when insects fly, frogs(): how much there is of them, 0..1 (all, if left out),
  //   places(kind, x, z, r): [{ id, x, y, z, yaw, r, ... }], the same each time: 'burrow' (warren: whose hole it is), 'bask' (sun 0..1, sand 0..1: how much of it lies round about),
  //     'reeds' and 'pad' (y: the water), 'bank' (yaw: towards the water), 'marsh' (warm 0..1), 'rats' (where there is something to eat and a hole to hide in), 'forms' (open grass where a hare lies up),
  //     'sett' (a badgers' bank among trees), 'trunk' (r: how thick), 'dunes' (open sand), 'lawn' (where the great keep peacocks),
  //   level(x, z): how high the water stands there, reeks(): [{ x, y, z }] what flies like }
  //   hunters(): [{ x, z, speed }] whatever else rabbits fear
  //   empty(id): whoever lived at that place was taken away not long ago (lift, below), emptied(id): is now }
  // say(what, beast): something is heard; ring(x, z, size): something breaks the water.
  // hunt, for a game where a crocodile hurts: { off(): not now, bite(b, n) }. onCroc(what, beast): 'seen', 'comes'.
  hunt = null;
  onCroc = null;
  constructor(
    stage,
    uniforms,
    land,
    { coats = COATS, share = 1, say = () => {}, ring = () => {}, bodies } = {},
  ) {
    Object.assign(this, { stage, land, say, ring, share });
    this.bodies = bodies ?? new Bodies(stage, uniforms, coats, { many: MANY, h: land.h });
    this.near = new Map(); // the warrens round the walker
    this.frogs = new Map();
    this.lizards = new Map();
    this.crocs = new Map();
    this.rats = new Map();
    this.hares = new Map();
    this.setts = new Map();
    this.otters = new Map();
    this.roes = new Map();
    this.voles = new Map();
    this.game = new Map();
    this.snakes = new Map();
    this.hunting = new Map();
    this.crays = new Map();
    this.hogs = new Map();
    this.peckers = new Map();
    this.crawlers = new Map();
    this.lawns = new Map();
    this.nests = new Map();
    this.dragons = [];
    this.flies = [];
    this.puts = [];
    this.dead = [];
    this.shown = [];
    this.look = 0;
    this.t = 0;
  }
  #beast(kind, x, y, z, yaw = R(0, 6.28), o = {}) {
    return { kind, x, y, z, yaw, v: 0, step: R(0, 9), low: 0, look: 0, size: R(0.88, 1.1), seed: Math.random(), coat: 0, bank: 0, wait: R(0, 3), fear: 0, tail: 0, ...o }; // prettier-ignore
  }
  // For a film: one that stays as it is put, until take(). o: anything draw() of bodies.js knows.
  put(kind, x, y, z, yaw = 0, o = {}) {
    const b = this.#beast(kind, x, y ?? this.land.h(x, z), z, yaw, { size: 1, ...o });
    this.puts.push(b);
    return b;
  }
  take(b) {
    this.puts = this.puts.filter(q => q !== b);
  }
  hide() {
    this.bodies.draw((this.shown = []));
  }
  // What lives at the places round the walker: `make` for each that is new, and those that are left behind are forgotten.
  #keep(map, kinds, who, r, make, id = p => p.id) {
    const seen = new Set();
    for (const kind of kinds)
      for (const p of this.land.places?.(kind, who.x, who.z, r) ?? []) {
        const k = id(p);
        seen.add(k);
        if (!map.has(k)) map.set(k, make(p));
        else if (map.get(k)?.add) map.get(k).add(p);
      }
    for (const [k, e] of map) if (!seen.has(k) && !(e && far(e, who) < r * 1.3)) map.delete(k);
  }
  // who: the walker { x, z }, and how fast it goes. soft: it creeps, and what hears feet lets it come nearer.
  update(dt, who, speed, soft = false) {
    dt = Math.min(dt, 0.1);
    this.t += dt;
    this.soft = soft;
    const { land } = this,
      out = [...this.puts],
      dark = land.dark(),
      warm = land.warm?.() ?? 1,
      threat = [{ x: who.x, z: who.z, speed }, ...(land.hunters?.() ?? [])];
    if ((this.look -= dt) < 0) {
      this.look = 0.7;
      this.#keep(this.near, ['burrow'], who, 90, p => this.#warren(p), family); // prettier-ignore
      const many = 0.4 * (land.frogs?.() ?? 1);
      if (!many) this.frogs.clear(); // asleep in the mud
      this.#keep(this.frogs, many ? ['pad', 'reeds', 'bank'] : [], who, 28, p => (!land.empty?.(p.id) && hash(Math.round(p.x * 7), Math.round(p.z * 7), 990) < many ? this.#sits(hash(Math.round(p.x * 3), Math.round(p.z * 3), 1071) < 0.22 ? 'toad' : 'frog', p) : null)); // prettier-ignore
      this.#keep(this.lizards, ['bask'], who, 26, p => (!land.empty?.(p.id) && p.r < 2.5 && hash(Math.round(p.x * 7), Math.round(p.z * 7), 991) < 0.6 ? this.#sits('lizard', p) : null)); // prettier-ignore
      this.#keep(this.crocs, ['marsh'], who, 130, p => this.#croc(p));
      this.#keep(this.rats, ['rats'], who, 40, p => this.#nest(p));
      this.#keep(this.hares, ['forms'], who, 110, p => this.#form(p));
      this.#keep(this.setts, ['sett'], who, 90, p => this.#sett(p));
      this.#keep(this.otters, ['bank'], who, 70, p => this.#holt(p));
      this.#keep(this.roes, ['sett', 'dunes'], who, 140, p => this.#roes(p));
      this.#keep(this.voles, ['forms'], who, 25, p => this.#runs(p));
      this.#keep(this.game, ['forms'], who, 110, p => this.#covey(p));
      this.#keep(this.snakes, ['bask'], who, 26, p => (land.empty?.(p.id) ? null : this.#snake(p)));
      this.#keep(this.hunting, ['forms', 'sett'], who, 60, p => this.#mustelid(p));
      this.#keep(this.crays, ['bank'], who, 16, p => (land.empty?.(p.id) ? null : this.#cray(p)));
      this.#keep(this.hogs, ['forms', 'burrow'], who, 45, p => this.#hog(p), family);
      this.#keep(this.peckers, ['trunk'], who, 30, p => this.#pecker(p));
      this.#keep(this.crawlers, ['bask', 'reeds', 'burrow', 'dunes'], who, 14, p =>
        land.empty?.(p.id) ? null : this.#crawler(p),
      );
      this.#keep(this.lawns, ['lawn'], who, 90, p => this.#muster(p));
      this.#keep(this.nests, ['trunk'], who, 18, p => this.#wasps(p));
      this.#fliers(who, dark, warm);
    }
    for (const b of this.puts) if (b.noose) this.#tug(b, dt);
    for (const w of this.near.values()) if (w) this.#rabbits(w, dt, who, dark, threat, out);
    for (const f of this.frogs.values()) if (f) this.#frog(f, dt, who, speed, dark, out);
    for (const l of this.lizards.values()) if (l) this.#lizard(l, dt, who, dark, warm, out);
    for (const l of this.crocs.values()) if (l) for (const c of l) this.#lurk(c, l, dt, who, dark, out);
    for (const l of this.rats.values())
      if (l) for (const b of l) this.#rat(b, dt, who, speed, dark, threat, out);
    for (const l of this.hares.values()) for (const b of l) this.#hare(b, l, dt, who, dark, threat, out);
    for (const l of this.setts.values()) for (const b of l) this.#badger(b, dt, who, dark, threat, out);
    for (const b of this.otters.values()) if (b) this.#otter(b, dt, who, dark, out);
    for (const l of this.roes.values()) if (l) for (const b of l) this.#roe(b, dt, who, threat, out);
    for (const l of this.voles.values())
      for (const b of l) this.#rat(b, dt, who, speed, Math.max(dark, 0.4), threat, out);
    for (const l of this.game.values())
      if (l) for (const b of l) this.#bird(b, l, dt, who, dark, threat, out);
    for (const b of this.snakes.values()) if (b) this.#slide(b, dt, who, warm, out);
    for (const b of this.hunting.values()) if (b) this.#scurry(b, dt, who, dark, threat, out);
    for (const b of this.crays.values()) if (b) this.#creep(b, dt, who, out);
    for (const b of this.hogs.values()) if (b) this.#hedgehog(b, dt, who, dark, out);
    for (const b of this.peckers.values()) if (b) this.#drum(b, dt, who, dark, out);
    for (const b of this.crawlers.values()) if (b) this.#crawl(b, dt, dark, warm, out);
    for (const l of this.lawns.values()) for (const b of l) this.#bird(b, l, dt, who, dark, threat, out);
    for (const l of this.nests.values())
      if (l && warm > 0.3 && dark < 0.4) for (const b of l) this.#buzz(b, who, out);
    this.#fly(dt, out);
    for (const b of this.dead) {
      b.gone += dt;
      b.fall = Math.min(1, b.fall + dt * 4);
      if (far(b, who) < 90) out.push(b);
    }
    if (this.dead.length && (this.dead[0].gone > 600 || this.dead.length > 6)) this.dead.shift();
    this.bodies.draw(out);
    this.shown = out;
  }

  // For whoever catches them: those one could lay a hand on near a place, [body]; and one of them is gone. Its place stays empty until the land says otherwise.
  within(x, z, r) {
    const l = [];
    for (const m of [this.frogs, this.lizards, this.snakes, this.crays, this.crawlers])
      for (const b of m.values()) if (b && !b.leap && !(b.away > 0) && !(b.gone > 0) && this.shown.includes(b) && far(b, { x, z }) < r) l.push(b); // prettier-ignore
    for (const b of this.dragons) if (far(b, { x, z }) < r) l.push(b);
    return l;
  }
  lift(b) {
    for (const m of [this.frogs, this.lizards, this.snakes, this.crays, this.crawlers])
      for (const [id, o] of m)
        if (o === b) {
          m.set(id, null);
          this.land.emptied?.(id);
          return true;
        }
    const n = this.dragons.length;
    this.dragons = this.dragons.filter(o => o !== b);
    return this.dragons.length < n;
  }

  // How many a warren has: from its name, less what has been caught there.
  #left(id) {
    return Math.max(0, 4 + Math.floor(5 * own(String(id), 992)) - (this.land.fewer?.(id) ?? 0));
  }
  // For whoever sets snares. The warrens near a place, wherever the walker is: [{ id, x, z, n }]; caught(id): one of its rabbits is no more, false when it
  // has none; snared(x, z, yaw): one in a noose, which tugs at it, lies dead once its `done` is true, and stays until take().
  warrens(x, z, r) {
    const l = new Map();
    for (const p of this.land.places?.('burrow', x, z, r) ?? [])
      if (!l.has(family(p))) l.set(family(p), { id: family(p), x: p.x, z: p.z, n: this.#left(family(p)) });
    return [...l.values()];
  }
  caught(id) {
    if (!this.#left(id)) return false;
    this.land.lost?.(id);
    const w = this.near.get(id);
    if (w)
      w.list.splice(
        Math.max(
          0,
          w.list.findIndex(b => b.in),
        ),
        1,
      );
    return true;
  }
  snared(x, z, yaw = 0) {
    return this.put('rabbit', x, undefined, z, yaw, { noose: { x, z }, sit: 0 });
  }
  #tug(b, dt) {
    if (b.done) {
      b.fall = Math.min(1, (b.fall ?? 0) + dt * 4);
      b.tip = b.hop = 0;
      return;
    }
    // it lies still for a while, and then throws itself about at the end of the cord
    const at = this.t * 0.35 + b.seed * 7,
      pull = Math.max(0, Math.sin(at * 6.28) - 0.55) * 2.2,
      a = b.yaw;
    b.x = b.noose.x - Math.sin(a) * 0.28 * pull;
    b.z = b.noose.z - Math.cos(a) * 0.28 * pull;
    b.y = this.land.h(b.x, b.z);
    b.hop = 0.1 * pull * Math.abs(Math.sin(this.t * 13));
    b.tip = 0.35 * pull * Math.sin(this.t * 13);
    b.yaw += pull * Math.sin(this.t * 5 + b.seed * 9) * dt * 3;
    b.low = 0.4 - 0.4 * pull;
  }

  // ---- rabbits: a dozen or so to a warren. They feed close to the holes, mostly at dusk and in the night. One drums with its foot, and there are none.
  #warren(p) {
    const w = { id: family(p), x: p.x, z: p.z, holes: [p], list: [] },
      n = this.#left(w.id);
    w.add = q => {
      if (!w.holes.some(h => h.id === q.id)) w.holes.push(q);
    };
    // whoever comes to a warren finds them out already
    for (let i = 0; i < n; i++)
      w.list.push(this.#beast('rabbit', p.x, p.y ?? this.land.h(p.x, p.z), p.z, R(0, 6.28), { in: R(0.1, 3), hole: p, coat: +(i % 3 === 0), size: i > n - 3 ? 0.6 : R(0.9, 1.05), eager: (i + 0.5) / n })); // prettier-ignore
    return w;
  }
  #rabbits(w, dt, who, dark, threat, out) {
    const { land } = this,
      T = TEMPER.rabbit,
      // most are out while the sun is low and as it gets dark, some all night, a few by day
      share = dark > 0.05 && dark < 0.95 ? 1 : dark >= 0.95 ? 0.75 : 0.35 + 0.65 * (land.low?.() ?? 0),
      up = w.list.filter(b => !b.in && !b.fall),
      first = fright(up, threat, T, dt);
    if (first) this.say('thump', first);
    for (const b of w.list) {
      if (b.fall) continue;
      if (b.in) {
        b.in = Math.max(0.01, b.in - dt);
        if (b.in > 0.02 || b.eager > share || far(b.hole, who) < T.sees * 1.1) continue;
        b.hole = w.holes[Math.floor(Math.random() * w.holes.length)];
        Object.assign(b, { in: 0, x: b.hole.x, z: b.hole.z, y: land.h(b.hole.x, b.hole.z), yaw: b.hole.yaw ?? b.yaw, fear: 0, goal: null, wait: R(1, 4), sit: 1, v: 0 }); // prettier-ignore
        continue;
      }
      let v = 0,
        yaw = b.yaw,
        sit = 0,
        low = 1;
      if (b.fear > 1 || b.goes) {
        // to the nearest hole that is not behind whoever comes, with sudden turns, the white of its tail up
        if (!b.goes) {
          b.goes = true;
          b.hole = w.holes.reduce((a, h) => (far(h, b) - 0.7 * far(h, who) < far(a, b) - 0.7 * far(a, who) ? h : a)); // prettier-ignore
        }
        v = 12;
        yaw = way(b, b.hole) + (far(b, b.hole) > 4 ? 0.7 * Math.sign(Math.sin(this.t * 5 + b.seed * 9)) : 0);
        low = 0;
        if (far(b, b.hole) < 0.5) {
          b.in = R(35, 110);
          b.goes = false;
          continue;
        }
      } else if (b.fear) {
        sit = 1;
        low = 0;
        yaw = b.yaw + cap(wrap(way(b, who) - b.yaw), -1, 1) * 0.4;
        b.ease = (b.ease ?? 5) - dt;
        if (b.close < T.flees * 1.35 && b.ease < 3) b.fear = 2;
        if (b.ease < 0) {
          b.ease = 5;
          calm([b]);
        }
      } else if (b.goal) {
        const n = among(up, b, T);
        v = 1.5 * +(Math.sin(this.t * 7 + b.seed * 20) > -0.3); // a hop or two at a time
        yaw = Math.atan2(b.x - b.goal.x - n.x, b.z - b.goal.z - n.z);
        low = 0.3;
        if (far(b, b.goal) < 0.4 || (b.wait -= dt) < 0) {
          b.goal = null;
          b.wait = R(2, 9);
          b.up = Math.random() < 0.22;
        }
      } else if ((b.wait -= dt) < 0) {
        const c = far(b, b.hole) > 13 ? b.hole : b,
          a = R(0, 6.28),
          r = R(0.6, 4);
        b.goal = { x: c.x + Math.sin(a) * r, z: c.z + Math.cos(a) * r };
        b.wait = 5;
        if (b.eager > share && Math.random() < 0.3) b.goes = true;
      } else {
        sit = b.up ? 1 : 0;
        low = b.up ? 0 : 0.95 + 0.06 * Math.sin(this.t * 14 + b.seed * 9);
      }
      b.v = within(b, to(b.v, v, dt * (v > 3 ? 7 : 12)), dt);
      b.yaw += wrap(yaw - b.yaw) * (1 - Math.exp(-dt * (v > 3 ? 11 : 6)));
      b.x -= Math.sin(b.yaw) * b.v * dt;
      b.z -= Math.cos(b.yaw) * b.v * dt;
      b.y = land.h(b.x, b.z);
      b.step += dt * (b.v > 3 ? 15 : 9);
      b.hop = b.v > 0.3 ? (b.v > 3 ? 0.13 : 0.06) * Math.abs(Math.sin(b.step)) : 0;
      b.sit = to(b.sit ?? 0, sit, dt * 8);
      b.tip = 1.0 * b.sit + (b.hop ? 0.28 * Math.cos(b.step) : 0);
      b.low = to(b.low, low, dt * 9);
      if (far(b, who) < 85) out.push(b);
    }
  }

  // ---- those that sit in one place, and are there again after a while
  #sits(kind, p) {
    const r = Math.min(p.r ?? 0.2, kind === 'frog' ? 0.2 : 0.7) * 0.6,
      a = R(0, 6.28);
    return this.#beast(kind, p.x + Math.sin(a) * r, p.y, p.z + Math.cos(a) * r, R(0, 6.28), { p, home: { x: p.x + Math.sin(a) * r, z: p.z + Math.cos(a) * r }, coat: p.sand > 0.5 ? 2 : +(Math.random() < 0.4), away: 0 }); // prettier-ignore
  }
  #frog(b, dt, who, speed, dark, out) {
    const { land, t } = this,
      d = far(b, who);
    if (b.away > 0) {
      if ((b.away -= dt) < 0 && d > 6) Object.assign(b, b.home, { y: b.p.y, leap: null, yaw: R(0, 6.28) });
      else if (b.away < 0) b.away = 3;
      return;
    }
    if (b.leap) {
      const L = b.leap,
        u = (L.t += dt / 0.55);
      b.x = L.x + (L.to.x - L.x) * u;
      b.z = L.z + (L.to.z - L.z) * u;
      b.y = L.y + (L.to.y - L.y) * u + 0.42 * 4 * u * (1 - u);
      b.tip = 0.7 - 1.5 * u;
      if (u >= 1) {
        this.ring(b.x, b.z, 0.35);
        this.say('plop', b);
        b.away = R(25, 70);
      }
    } else {
      b.tip = 0.32 + 0.03 * Math.sin(t * 9 + b.seed * 9) * +(Math.sin(t * 0.6 + b.seed * 30) > 0); // its throat goes
      if (d < (this.soft ? 1.2 : speed > 3 ? 3.4 : speed > 0.4 ? 2.3 : 0.7)) {
        // away from whoever it is, and into the water if there is any that way
        let best = null;
        for (let i = 0; i < 9; i++) {
          const a = way(b, who) + Math.PI + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.35,
            q = { x: b.x - Math.sin(a) * 1.1, z: b.z - Math.cos(a) * 1.1, a };
          q.y = land.level?.(q.x, q.z) ?? -1e9;
          if (q.y > land.h(q.x, q.z) + 0.05) {
            best = q;
            break;
          }
          best ??= Object.assign(q, { y: land.h(q.x, q.z) });
        }
        b.yaw = best.a;
        b.leap = { x: b.x, y: b.y, z: b.z, to: best, t: 0 };
      }
    }
    if (d < 26) out.push(b);
  }
  #lizard(b, dt, who, dark, warm, out) {
    const d = far(b, who),
      sun = dark < 0.1 && warm > 0.45 && (b.p.sun ?? 1) > 0.3;
    if (b.away > 0) {
      if ((b.away -= dt) < 0) {
        if (sun && d > 6) Object.assign(b, b.home, { yaw: R(0, 6.28), v: 0, goal: null });
        else b.away = 4;
      }
      return;
    }
    if (!sun) return void (b.away = 3);
    const edge = (b.p.r ?? 0.5) * 0.95;
    if (d < (this.soft ? 1.2 : 3) && !b.bolts) b.bolts = way(b, who) + Math.PI + R(-0.5, 0.5);
    if (b.bolts !== undefined && b.bolts !== null) {
      // so quick that one is only sure afterwards that there was one
      b.yaw += wrap(b.bolts - b.yaw) * (1 - Math.exp(-dt * 25));
      b.v = 2.6;
      if (far(b, b.p) > edge) {
        b.away = R(20, 60);
        b.bolts = null;
      }
    } else {
      if ((b.wait -= dt) < 0) {
        b.wait = R(2, 9);
        b.v = Math.random() < 0.3 ? 0.5 : 0;
        if (b.v) b.turn = far(b, b.p) > edge * 0.5 ? way(b, b.p) : R(0, 6.28);
        b.stop = R(0.15, 0.4);
      }
      if ((b.stop = (b.stop ?? 0) - dt) < 0) b.v = 0;
      if (b.v) b.yaw += wrap((b.turn ?? b.yaw) - b.yaw) * Math.min(1, dt * 14);
      b.low = 0.3 + 0.3 * Math.sin(this.t * 11) * +(b.wait < 1);
    }
    b.x -= Math.sin(b.yaw) * b.v * dt;
    b.z -= Math.cos(b.yaw) * b.v * dt;
    b.y = b.p.y;
    b.tail = 0.25 * Math.sin(this.t * (b.v ? 26 : 0.7) + b.seed * 9);
    b.wag = b.v ? 0.16 * Math.sin(this.t * 26 + 1.5) : 0;
    if (d < 24) out.push(b);
  }

  // ---- those that fly. A dragonfly stands in the air and is then somewhere else; flies go round what they like.
  #fliers(who, dark, warm) {
    const { land } = this,
      on = land.summer !== false && warm > 0.4;
    const wet =
      on && dark < 0.15 ? ['pad', 'reeds'].flatMap(k => land.places?.(k, who.x, who.z, 20) ?? []) : [];
    this.dragons = this.dragons.filter(b => far(b, who) < 26 && on && dark < 0.3);
    if (wet.length && this.dragons.length < Math.min(5, 1 + wet.length / 3) * this.share) {
      const p = wet[Math.floor(Math.random() * wet.length)];
      this.dragons.push(this.#beast('dragonfly', p.x, p.y + 0.6, p.z, R(0, 6.28), { p, coat: +(Math.random() < 0.35), goal: null, rise: 0.05, flap: 0.5, beat: 0, vx: 0, vy: 0, vz: 0 })); // prettier-ignore
    }
    const reek = on ? (land.reeks?.() ?? []).filter(q => far(q, who) < 13).slice(0, 3) : [];
    this.flies = this.flies.filter(b => reek.some(q => far(q, b.p) < 0.5));
    for (const q of reek)
      for (let n = this.flies.filter(b => far(b.p, q) < 0.5).length; n < 6 * this.share; n++) this.flies.push(this.#beast('fly', q.x, q.y + 0.4, q.z, 0, { p: q, vx: 0, vy: 0, vz: 0 })); // prettier-ignore
    for (const b of this.flies) b.p = reek.find(q => far(q, b.p) < 0.5) ?? b.p;
  }
  #fly(dt, out) {
    for (const b of this.dragons) {
      if ((b.wait -= dt) < 0) {
        b.wait = R(0.7, 3);
        const a = R(0, 6.28),
          r = R(0.4, 3);
        b.goal = { x: b.p.x + Math.sin(a) * r, y: b.p.y + R(0.25, 1.1), z: b.p.z + Math.cos(a) * r };
      }
      if (b.goal) this.#dart(b, dt, 7, 5, 0.3);
      b.beat += dt * 90;
      out.push(b);
    }
    for (const b of this.flies) {
      if ((b.wait -= dt) < 0) {
        b.wait = R(0.08, 0.5);
        b.goal = { x: b.p.x + R(-0.5, 0.5), y: b.p.y + R(0, 0.7), z: b.p.z + R(-0.5, 0.5) };
      }
      if (b.goal) this.#dart(b, dt, 9, 2.4, 0);
      out.push(b);
    }
  }
  #dart(b, dt, pull, top, still) {
    const g = b.goal,
      dx = g.x - b.x,
      dy = g.y - b.y,
      dz = g.z - b.z,
      d = Math.hypot(dx, dy, dz) || 1,
      w = d < still ? 0 : Math.min(top, d * 6) / d,
      k = 1 - Math.exp(-dt * pull);
    b.vx += (dx * w - b.vx) * k;
    b.vy += (dy * w - b.vy) * k;
    b.vz += (dz * w - b.vz) * k;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    if (Math.hypot(b.vx, b.vz) > 0.3) b.yaw += wrap(Math.atan2(-b.vx, -b.vz) - b.yaw) * Math.min(1, dt * 14);
  }

  // ---- crocodiles: by day on the bank with the mouth open, which keeps them cool; in the water only eyes and nostrils show. It never chases on land.
  // Those of one marsh: a single one, or several that lie and float together.
  #croc(p) {
    const x = Math.round(p.x),
      z = Math.round(p.z),
      r = p.r ?? 12;
    if ((p.warm ?? 1) < 0.25 || hash(x, z, 994) > 0.75) return null;
    const banks = this.land.places('bank', p.x, p.z, r + 8),
      first = Math.floor(hash(x, z, 995) * banks.length),
      n = hash(x, z, 997) < 0.55 ? 1 : 2 + Math.floor(4 * hash(x, z, 998));
    return Array.from({ length: n }, (_, i) => {
      const k = i < banks.length ? banks[(first + i) % banks.length] : null, // only one to a place on the bank
        a = 6.28 * hash(x + i, z, 999),
        out = i && Math.min(r * 0.5, 1.6 + 2.6 * hash(x, z + i, 999)),
        at = { x: p.x + Math.sin(a) * out, z: p.z + Math.cos(a) * out, r },
        size = 0.85 + 0.35 * hash(x + i, z, 996) - (i ? 0.2 * hash(x, z + i, 996) : 0),
        b = this.#beast('crocodile', k?.x ?? at.x, 0, k?.z ?? at.z, k ? k.yaw + 2.6 : 6.28 * hash(x + i, z, 993), { p: at, k, size, mood: k ? 'bask' : 'float', hp: 3 }); // prettier-ignore
      b.y = this.#lies(b.x, b.z, size);
      return b;
    });
  }
  // The rats of one hole, if it has any: two to six, as its place gives out.
  #nest(p) {
    const x = Math.round(p.x),
      z = Math.round(p.z);
    if (!p.sure && hash(x, z, 1001) > 0.75) return null; // sure: there are some, and not only a hole
    return Array.from({ length: 2 + Math.floor(5 * hash(x, z, 1002)) }, (_, i) => this.#beast('rat', p.x, p.y ?? this.land.h(p.x, p.z), p.z, R(0, 6.28), { p, in: R(0, 6), goal: null, size: 0.75 + 0.45 * hash(x + i, z, 1003), coat: hash(x, z + i, 1004) < 0.65 ? 0 : hash(x, z + i, 1005) < 0.6 ? 1 : 2 })); // prettier-ignore
  }
  // Out after dusk, a few by day: a dash, a stop to sniff or to sit up, another dash, never far from the hole. Whoever comes near sends it home.
  #rat(b, dt, who, speed, dark, threat, out) {
    const { p, seed } = b,
      bold = dark > 0.3 || seed < 0.25;
    if (threat.some(t => far(b, t) < 1.6 + Math.min(4, t.speed ?? 0))) b.fear = 1;
    if (b.in > 0) {
      // down the hole
      if ((b.in -= dt) < 0 && (!bold || far(p, who) < 3)) b.in = R(2, 8);
      return;
    }
    let v = 0;
    if (b.fear > 0 || !bold) {
      b.fear = Math.max(0, b.fear - dt * 0.2);
      b.goal = p;
      v = b.fear > 0 ? 3 : 1.2;
      if (far(b, p) < 0.25) {
        b.in = R(4, 14);
        b.fear = 0;
        b.goal = null;
        return;
      }
    } else {
      if ((b.wait -= dt) < 0) {
        b.wait = R(0.4, 3.5);
        const a = R(0, 6.28),
          r = R(0.3, p.r ?? 2.5);
        b.goal = Math.random() < 0.1 ? p : { x: p.x + Math.sin(a) * r, z: p.z + Math.cos(a) * r };
      }
      if (b.goal && far(b, b.goal) > 0.15) v = 1.1;
    }
    if (v) b.yaw = way(b, b.goal);
    b.v = v;
    b.x -= Math.sin(b.yaw) * v * dt;
    b.z -= Math.cos(b.yaw) * v * dt;
    b.y = this.land.h(b.x, b.z);
    out.push(b);
  }
  // A hare lives in the open, alone, with no hole; in spring two meet and box.
  #form(p) {
    const x = Math.round(p.x),
      z = Math.round(p.z),
      n = this.land.spring?.() && hash(x, z, 1011) < 0.35 ? 2 : 1;
    return Array.from({ length: n }, (_, i) => this.#beast('hare', p.x + i * 0.7, this.land.h(p.x + i * 0.7, p.z), p.z, i ? Math.PI / 2 : -Math.PI / 2, { p: { x: p.x + i * 0.7, z: p.z }, coat: +(hash(x + i, z, 1012) < 0.4), size: 0.92 + 0.16 * hash(x + i, z, 1013), goal: null, run: null, low: 1 })); // prettier-ignore
  }
  // By day it lies flat in the grass and lets one come very close, trusting to be missed; then it is off, faster than anything, turning as it goes. From dusk it
  // is up and feeding, a few hops and a long look round.
  #hare(b, group, dt, who, dark, threat, out) {
    const { land, t } = this,
      d = far(b, who),
      up = dark > 0.05 || (land.low?.() ?? 0) > 0.5,
      boxing = group.length > 1 && up && !b.run && Math.sin(t * 0.21 + b.p.x) > 0.3;
    if (d > 150) return;
    let v = 0,
      yaw = b.yaw,
      sit = 0,
      low = 1;
    const near = threat.find(o => far(b, o) < (up ? 14 : 5) + Math.min(8, o.speed ?? 0) * (up ? 1.5 : 0.6));
    if (near && !b.run) {
      b.run = { from: near, left: R(45, 80) };
      b.goal = null;
    }
    // it cannot do that for long either: after a hundred metres and more it is no faster than a good dog
    b.spent = Math.max(0, (b.spent ?? 0) + dt * (b.run ? b.v : -6));
    if (b.run) {
      v = 19 - Math.min(5, b.spent / 60);
      yaw = way(b, b.run.from) + Math.PI + 0.9 * Math.sign(Math.sin(t * 2.3 + b.seed * 9)) * +(Math.sin(t * 4.1 + b.seed * 20) > 0); // prettier-ignore
      low = 0;
      if ((b.run.left -= v * dt) < 0) {
        b.run = null;
        b.p = { x: b.x, z: b.z };
      }
    } else if (boxing) {
      // up on their hind legs, face to face
      const o = group.find(o => o !== b);
      yaw = way(b, o);
      v = far(b, o) > 0.55 ? 1.5 : 0;
      sit = 1 + 0.25 * Math.max(0, Math.sin(t * 13 + b.seed * 9));
      low = 0;
    } else if (!up) {
      low = 1; // flat, ears down
    } else if (b.goal) {
      v = 1.4 * +(Math.sin(t * 6 + b.seed * 20) > -0.2);
      yaw = way(b, b.goal);
      low = 0.3;
      if (far(b, b.goal) < 0.4 || (b.wait -= dt) < 0) {
        b.goal = null;
        b.wait = R(3, 10);
        b.alert = Math.random() < 0.3;
      }
    } else if ((b.wait -= dt) < 0) {
      const c = far(b, b.p) > 18 ? b.p : b,
        a = R(0, 6.28),
        r = R(1, 6);
      b.goal = { x: c.x + Math.sin(a) * r, z: c.z + Math.cos(a) * r };
      b.wait = 6;
      b.alert = false;
    } else {
      sit = b.alert ? 1 : 0;
      low = b.alert ? 0 : 0.95;
    }
    b.v = within(b, to(b.v, v, dt * (v > 3 ? 6 : 10)), dt);
    b.yaw += wrap(yaw - b.yaw) * (1 - Math.exp(-dt * (v > 3 ? 9 : 5)));
    b.x -= Math.sin(b.yaw) * b.v * dt;
    b.z -= Math.cos(b.yaw) * b.v * dt;
    b.y = land.h(b.x, b.z);
    b.step += dt * (b.v > 3 ? 14 : 8);
    b.hop = b.v > 0.3 ? (b.v > 3 ? 0.26 : 0.09) * Math.abs(Math.sin(b.step)) : 0;
    b.sit = to(b.sit ?? 0, sit, dt * 8);
    b.tip = 1.0 * b.sit + (b.hop ? 0.25 * Math.cos(b.step) : 0);
    b.low = to(b.low, low, dt * 9);
    if (d < 120) out.push(b);
  }
  // Badgers: two to five to a sett, out after dark, each by itself, nose to the ground after worms, and home by daylight.
  #sett(p) {
    const x = Math.round(p.x),
      z = Math.round(p.z);
    return Array.from({ length: 2 + Math.floor(4 * hash(x, z, 1021)) }, (_, i) => this.#beast('badger', p.x, this.land.h(p.x, p.z), p.z, R(0, 6.28), { p, in: R(0.1, 8), goal: null, size: 0.88 + 0.2 * hash(x + i, z, 1022), low: 0 })); // prettier-ignore
  }
  #badger(b, dt, who, dark, threat, out) {
    const { p } = b,
      night = dark > 0.6;
    if (b.in > 0) {
      if ((b.in -= dt) < 0) {
        if (night && far(p, who) > 9) Object.assign(b, { x: p.x, z: p.z, in: 0, goal: null, wait: 1 });
        else b.in = R(3, 9);
      }
      return;
    }
    const scared = threat.some(t => far(b, t) < 4 + Math.min(6, t.speed ?? 0));
    if (scared || !night) b.home = true;
    let v = 0;
    if (b.home) {
      v = scared ? 3.5 : 0.9;
      b.goal = p;
      if (far(b, p) < 0.4) {
        Object.assign(b, { in: R(15, 40), home: false, goal: null });
        return;
      }
    } else if (b.goal) {
      v = 0.45;
      if (far(b, b.goal) < 0.4 || (b.wait -= dt) < 0) {
        b.goal = null;
        b.wait = R(2, 7);
      }
    } else if ((b.wait -= dt) < 0) {
      const a = R(0, 6.28),
        r = R(2, 18);
      b.goal = { x: p.x + Math.sin(a) * r, z: p.z + Math.cos(a) * r };
      b.wait = 25;
    }
    this.#pad(b, dt, v, b.goal ? way(b, b.goal) : b.yaw);
    b.low = to(b.low, b.home ? 0 : v ? 0.55 : 0.95, dt * 4);
    b.y = this.land.h(b.x, b.z);
    out.push(b);
  }
  // One walks: turns towards where it is going, and goes.
  #pad(b, dt, v, yaw) {
    b.v = to(b.v, v, dt * 6);
    b.yaw += wrap(yaw - b.yaw) * (1 - Math.exp(-dt * 6));
    b.x -= Math.sin(b.yaw) * b.v * dt;
    b.z -= Math.cos(b.yaw) * b.v * dt;
    b.step += dt * b.v * 8;
  }
  // An otter has a long stretch of bank to itself, so only a few places have one. It swims low, dives, and comes out to roll and lie on the bank.
  #holt(p) {
    const x = Math.round(p.x),
      z = Math.round(p.z);
    if (hash(x, z, 1023) > 0.035) return null;
    return this.#beast('otter', p.x, p.y ?? this.land.h(p.x, p.z), p.z, R(0, 6.28), { p, goal: null, under: 0, rest: 0, size: 0.9 + 0.2 * hash(x, z, 1024), coat: hash(x, z, 1025) < 0.5 ? 0 : 1, low: 0 }); // prettier-ignore
  }
  #otter(b, dt, who, dark, out) {
    const { p } = b,
      { land } = this,
      near = far(b, who) < 9,
      abroad = dark > 0.1 || b.seed < 0.3;
    if (near && !b.under) {
      b.under = R(6, 14);
      if ((land.level?.(b.x, b.z) ?? -1e9) > land.h(b.x, b.z)) this.ring(b.x, b.z, 1.2);
    }
    if (b.under > 0) {
      if ((b.under -= dt) <= 0) b.under = near || !abroad ? 4 : 0;
      return;
    }
    if (!abroad) return void (b.under = 8);
    let v = 0;
    if (b.rest > 0) b.rest -= dt;
    else if (b.goal) {
      v = 1.1;
      if (far(b, b.goal) < 0.4 || (b.wait -= dt) < 0) {
        b.goal = null;
        if (Math.random() < 0.35) b.rest = R(4, 12);
        else if (Math.random() < 0.3) b.under = R(3, 9); // after a fish
      }
    } else {
      const a = R(0, 6.28),
        r = R(2, 12);
      b.goal = { x: p.x + Math.sin(a) * r, z: p.z + Math.cos(a) * r };
      b.wait = 14;
    }
    this.#pad(b, dt, v, b.goal ? way(b, b.goal) : b.yaw);
    const g = land.h(b.x, b.z),
      level = land.level?.(b.x, b.z) ?? -1e9,
      deep = level - g > 0.15 * b.size;
    b.y = deep ? level - 0.19 * b.size : g;
    b.low = to(b.low, deep ? 0 : v ? 0.2 : 0.3, dt * 4);
    b.lie = to(b.lie ?? 0, b.rest > 0 && !deep ? 1 : 0, dt * 3);
    if (deep && v && (b.ripple = (b.ripple ?? 0) - dt) < 0) {
      b.ripple = 0.8;
      this.ring(b.x, b.z, 0.5);
    }
    out.push(b);
  }
  // Voles and shrews: a few in the grass round a hare's ground, gone down their holes at a step.
  #runs(p) {
    const x = Math.round(p.x),
      z = Math.round(p.z),
      at = { x: p.x + 6, z: p.z - 4, r: 1.5 },
      kind = hash(x, z, 1041) < 0.7 ? 'vole' : 'shrew';
    return Array.from({ length: 2 + Math.floor(3 * hash(x, z, 1042)) }, () => this.#beast(kind, at.x, this.land.h(at.x, at.z), at.z, R(0, 6.28), { p: at, in: R(0, 6), goal: null, size: R(0.9, 1.15) * (kind === 'shrew' ? 0.65 : 1) })); // prettier-ignore
  }
  // Who keeps to the woods round a sett: roe at the edge, and more rarely the others. [how likely, how many, from how near it looks up, when it goes, how fast]
  #roes(p) {
    const x = Math.round(p.x),
      z = Math.round(p.z),
      // jackals on the open sand, in ones and twos
      kind = p.dry ? hash(x, z, 1043) < 0.25 && 'jackal' : pickOf(hash(x, z, 1043));
    if (!kind) return null;
    const [, n] = WOODS[kind],
      many = 1 + Math.floor(n * hash(x, z, 1044));
    return Array.from({ length: many }, (_, i) => {
      const at = { x: p.x + 8 + i * 3, z: p.z + (i % 2) * 3 };
      return this.#beast(kind, at.x, this.land.h(at.x, at.z), at.z, R(0, 6.28), { p: at, size: i > 1 ? 0.7 : R(0.95, 1.05), goal: null, low: 1, run: null, head: kind === 'elk' && i ? 1 : 0 }); // prettier-ignore
    });
  }
  #roe(b, dt, who, threat, out) {
    const d = far(b, who),
      [, , sees, flees, speed] = WOODS[b.kind];
    if (d > 180) return;
    const near = threat.find(t => far(b, t) < flees + Math.min(10, (t.speed ?? 0) * 2));
    if (near && !b.run) Object.assign(b, { run: { from: near, left: R(50, 90) }, goal: null });
    let v = 0,
      yaw = b.yaw,
      low = 1;
    if (b.run) {
      v = speed;
      low = 0;
      yaw = way(b, b.run.from) + Math.PI;
      if ((b.run.left -= v * dt) < 0) Object.assign(b, { run: null, p: { x: b.x, z: b.z } });
    } else if (d < sees) {
      // it has seen somebody, and stands to look
      low = 0;
    } else if (b.goal) {
      v = 0.8;
      low = 0.3;
      yaw = way(b, b.goal);
      if (far(b, b.goal) < 0.5 || (b.wait -= dt) < 0) Object.assign(b, { goal: null, wait: R(4, 14) });
    } else if ((b.wait -= dt) < 0) {
      const a = R(0, 6.28),
        r = R(2, 14);
      b.goal = { x: b.p.x + Math.sin(a) * r, z: b.p.z + Math.cos(a) * r };
      b.wait = 20;
    }
    this.#pad(b, dt, v, yaw);
    b.low = to(b.low, low, dt * 4);
    b.y = this.land.h(b.x, b.z);
    out.push(b);
  }
  // Pheasants go singly, partridges in a covey. They walk and peck, and burst up all together when somebody is almost on them.
  #covey(p) {
    const x = Math.round(p.x),
      z = Math.round(p.z),
      pick = hash(x, z, 1045);
    if (pick > 0.7) return null;
    const kind = pick < 0.35 ? 'pheasant' : 'partridge',
      at = { x: p.x - 9, z: p.z + 7 },
      n = kind === 'pheasant' ? 1 + Math.floor(2 * hash(x, z, 1046)) : 5 + Math.floor(4 * hash(x, z, 1046));
    return Array.from({ length: n }, (_, i) => {
      const bx = at.x + R(-1.5, 1.5),
        bz = at.z + R(-1.5, 1.5);
      return this.#beast(kind, bx, this.land.h(bx, bz), bz, R(0, 6.28), { p: at, goal: null, fly: null, fold: 1, size: R(0.9, 1.08) * (kind === 'pheasant' ? 0.85 : 0.72), coat: kind === 'pheasant' && i ? 1 : 0, low: 1 }); // prettier-ignore
    });
  }
  #bird(b, group, dt, who, dark, threat, out) {
    if (far(b, who) > 120 || (dark > 0.6 && !b.fly)) return; // gone to roost
    const near = !b.fly && threat.find(t => far(b, t) < 5 + Math.min(6, t.speed ?? 0));
    if (near)
      for (const o of group)
        if (!o.fly && far(o, b) < 6)
          o.fly = { yaw: way(o, near) + Math.PI + R(-0.4, 0.4), t: 0, long: R(3.5, 5.5) };
    let v = 0,
      yaw = b.yaw;
    if (b.fly) {
      const F = b.fly;
      F.t += dt;
      v = 9;
      yaw = F.yaw;
      if (F.t > F.long) Object.assign(b, { fly: null, p: { x: b.x, z: b.z } });
    } else if (b.goal) {
      v = 0.35;
      yaw = way(b, b.goal);
      if (far(b, b.goal) < 0.2 || (b.wait -= dt) < 0) Object.assign(b, { goal: null, wait: R(1, 5) });
    } else if ((b.wait -= dt) < 0) {
      const a = R(0, 6.28),
        r = R(0.3, 3);
      b.goal = { x: b.p.x + Math.sin(a) * r, z: b.p.z + Math.cos(a) * r };
      b.wait = 8;
    }
    this.#pad(b, dt, v, yaw);
    const u = b.fly ? b.fly.t / b.fly.long : 0;
    b.y = this.land.h(b.x, b.z) + (b.fly ? 3.2 * Math.sin(Math.PI * Math.min(1, u)) ** 0.6 : 0);
    b.fold = to(b.fold, b.fly ? 0 : 1, dt * 14);
    b.flap = b.fly && u < 0.6 ? 1 : 0; // a whirr of wings, then a glide
    b.beat = (b.beat ?? 0) + dt * 42;
    b.low = to(
      b.low,
      b.fly ? 0 : b.goal ? 0.2 : 0.5 + 0.5 * Math.sign(Math.sin(this.t * 2.3 + b.seed * 9)),
      dt * 8,
    );
    out.push(b);
  }
  // A snake lies on a warm stone, and is gone under the grass before one is close. Not many stones have one.
  #snake(p) {
    const x = Math.round(p.x * 3),
      z = Math.round(p.z * 3);
    if (hash(x, z, 1047) > 0.07) return null;
    const kind = hash(x, z, 1048) < 0.5 ? 'adder' : 'grassnake';
    return this.#beast(kind, p.x, p.y ?? this.land.h(p.x, p.z), p.z, 6.28 * hash(x, z, 1049), { p, gone: 0, size: R(0.85, 1.15), coat: kind !== 'adder' ? 0 : hash(x, z, 1050) < 0.4 ? 1 : hash(x, z, 1050) > 0.94 ? 2 : 0 }); // prettier-ignore
  }
  #slide(b, dt, who, warm, out) {
    const d = far(b, who);
    if (b.gone > 0) {
      if ((b.gone -= dt) <= 0 && d > 12)
        Object.assign(b, { x: b.p.x, z: b.p.z, y: b.p.y ?? this.land.h(b.p.x, b.p.z), v: 0 });
      else if (b.gone <= 0) b.gone = 5;
      return;
    }
    if (warm < 0.2) return;
    if (d < (this.soft ? 1.2 : 2.6) && !b.v) {
      b.yaw = way(b, who) + Math.PI;
      b.v = 0.7;
      this.say('hiss', b);
    }
    if (b.v) {
      b.x -= Math.sin(b.yaw + 0.5 * Math.sin(this.t * 9)) * b.v * dt;
      b.z -= Math.cos(b.yaw + 0.5 * Math.sin(this.t * 9)) * b.v * dt;
      b.y = this.land.h(b.x, b.z);
      if (far(b, b.p) > 2.5) Object.assign(b, { gone: R(60, 160), v: 0 });
    }
    out.push(b);
  }
  // Weasel, stoat or polecat, one to its own ground: it goes by quick dashes and stops, and is gone when it sees somebody. The stoat is white in winter.
  #mustelid(p) {
    const x = Math.round(p.x),
      z = Math.round(p.z),
      pick = hash(x, z, 1061);
    if (pick > 0.22) return null;
    const kind = pick < 0.06 ? 'polecat' : pick < 0.14 ? 'stoat' : 'weasel',
      at = { x: p.x - 5, z: p.z - 8 };
    return this.#beast(kind, at.x, this.land.h(at.x, at.z), at.z, R(0, 6.28), { p: at, goal: null, gone: 0, coat: kind === 'stoat' && this.land.winter?.() ? 1 : 0, size: R(0.9, 1.1) }); // prettier-ignore
  }
  #scurry(b, dt, who, dark, threat, out) {
    if (b.gone > 0) {
      if ((b.gone -= dt) <= 0)
        Object.assign(b, { x: b.p.x, z: b.p.z, gone: far(b.p, who) > 15 ? 0 : 5, goal: null });
      return;
    }
    if (b.kind === 'polecat' && dark < 0.4) return; // out by night
    const near = threat.find(t => far(b, t) < 7);
    if (near && !b.flee)
      Object.assign(b, { flee: { x: b.x + (b.x - near.x) * 3, z: b.z + (b.z - near.z) * 3 }, goal: null });
    let v = 0;
    if (b.flee) {
      v = 5;
      if (far(b, b.flee) < 0.6) Object.assign(b, { flee: null, gone: R(30, 90) });
    } else if (b.goal) {
      v = 2.2;
      if (far(b, b.goal) < 0.3 || (b.wait -= dt) < 0) Object.assign(b, { goal: null, wait: R(0.3, 2.5) });
    } else if ((b.wait -= dt) < 0) {
      const a = R(0, 6.28),
        r = R(1, 9);
      b.goal = { x: b.p.x + Math.sin(a) * r, z: b.p.z + Math.cos(a) * r };
      b.wait = 6;
    }
    const aim = b.flee ?? b.goal;
    this.#pad(b, dt, v, aim ? way(b, aim) : b.yaw);
    b.low = 0;
    b.y = this.land.h(b.x, b.z);
    out.push(b);
  }
  // Crayfish in the shallows: they creep, and flick backwards from a shadow.
  #cray(p) {
    const x = Math.round(p.x * 3),
      z = Math.round(p.z * 3);
    const pick = hash(x, z, 1062);
    if (pick > 0.28) return null;
    const kind = pick < 0.18 ? 'crayfish' : 'newt';
    // out from the bank into the water, a little way
    const a = p.yaw ?? 0,
      at = { x: p.x - Math.sin(a) * 0.6, z: p.z - Math.cos(a) * 0.6 };
    return this.#beast(kind, at.x, this.land.h(at.x, at.z), at.z, R(0, 6.28), { p: at, goal: null, size: R(0.8, 1.2) * (kind === 'newt' ? 0.65 : 0.85), coat: +(kind === 'crayfish' && hash(x, z, 1063) < 0.03) }); // prettier-ignore
  }
  #creep(b, dt, who, out) {
    const near = far(b, who) < (this.soft ? 1.1 : 2.2);
    let v = 0;
    if (near && (b.flick ?? 0) <= 0) Object.assign(b, { flick: 0.5, yaw: way(b, who) + Math.PI });
    if (b.flick > 0) {
      b.flick -= dt;
      v = b.flick > 0.25 ? -1.4 : 0; // backwards
      if (b.flick > 0.25) b.yaw = way(b, who);
    } else if (b.goal) {
      v = 0.08;
      b.yaw = way(b, b.goal);
      if (far(b, b.goal) < 0.05 || (b.wait -= dt) < 0) Object.assign(b, { goal: null, wait: R(2, 8) });
    } else if ((b.wait -= dt) < 0) {
      b.goal = { x: b.p.x + R(-0.7, 0.7), z: b.p.z + R(-0.7, 0.7) };
      b.wait = 8;
    }
    b.x -= Math.sin(b.yaw) * v * dt;
    b.z -= Math.cos(b.yaw) * v * dt;
    b.y = this.land.h(b.x, b.z);
    out.push(b);
  }
  // A hedgehog comes out after dark and snuffles along; come close and it stops, tucks its face in and waits.
  #hog(p) {
    const x = Math.round(p.x),
      z = Math.round(p.z);
    if (hash(x, z, 1063) > 0.3) return null;
    const at = { x: p.x + 4, z: p.z + 5 };
    return this.#beast('hedgehog', at.x, this.land.h(at.x, at.z), at.z, R(0, 6.28), {
      p: at,
      goal: null,
      size: R(0.72, 0.98),
    });
  }
  #hedgehog(b, dt, who, dark, out) {
    if (dark < 0.5 || this.land.winter?.()) return; // asleep under the leaves
    let v = 0;
    const near = far(b, who) < 3;
    if (!near && b.goal) {
      v = 0.22;
      b.yaw = way(b, b.goal);
      if (far(b, b.goal) < 0.15 || (b.wait -= dt) < 0) Object.assign(b, { goal: null, wait: R(1, 4) });
    } else if (!near && (b.wait -= dt) < 0) {
      b.goal = { x: b.p.x + R(-5, 5), z: b.p.z + R(-5, 5) };
      b.wait = 20;
    }
    b.tip = to(b.tip ?? 0, near ? -0.35 : 0, dt * 8);
    b.x -= Math.sin(b.yaw) * v * dt;
    b.z -= Math.cos(b.yaw) * v * dt;
    b.y = this.land.h(b.x, b.z);
    out.push(b);
  }
  // A woodpecker clings to a trunk here and there, hitches up it, and drums. Whoever comes close finds it has gone round the back.
  #pecker(p) {
    const x = Math.round(p.x * 3),
      z = Math.round(p.z * 3);
    if (hash(x, z, 1081) > 0.1) return null;
    return this.#beast('woodpecker', p.x, this.land.h(p.x, p.z), p.z, 0, { p, up: 1.8 + 2 * hash(x, z, 1082), side: 6.28 * hash(x, z, 1083), size: 1, wait: R(1, 6), fold: 1 }); // prettier-ignore
  }
  #drum(b, dt, who, dark, out) {
    if (dark > 0.4) return;
    const { p } = b,
      close = far(p, who) < 7,
      hide = Math.atan2(p.x - who.x, p.z - who.z); // the side away from whoever comes
    b.side += wrap((close ? hide : b.side) - b.side) * (1 - Math.exp(-dt * 3));
    if ((b.wait -= dt) < 0 && !close) {
      b.wait = R(3, 12);
      b.drum = 0.8;
      b.up = 1.6 + ((b.up - 1.6 + 0.15) % 2.4);
      this.say('drum', b);
    }
    b.drum = Math.max(0, (b.drum ?? 0) - dt);
    const r = (p.r ?? 0.25) + 0.03;
    b.x = p.x + Math.sin(b.side) * r;
    b.z = p.z + Math.cos(b.side) * r;
    b.y = this.land.h(p.x, p.z) + b.up;
    b.yaw = b.side; // head in, towards the trunk
    b.tip = 1.35;
    b.low = b.drum > 0 ? 0.5 + 0.5 * Math.sin(this.t * 60) : 0;
    out.push(b);
  }
  // Snails about the reeds and holes, beetles by warm stones, scorpions out on the sand at night: one here, one there.
  #crawler(p) {
    const x = Math.round(p.x * 3),
      z = Math.round(p.z * 3),
      r = hash(x, z, 1091);
    const kind = p.dry ? r < 0.12 && 'scorpion' : r < 0.1 ? 'snail' : r < 0.2 && 'beetle';
    if (!kind) return null;
    return this.#beast(kind, p.x + 0.4, this.land.h(p.x + 0.4, p.z), p.z, R(0, 6.28), { p: { x: p.x + 0.4, z: p.z }, goal: null, size: R(0.85, 1.2) * (kind === 'scorpion' ? 0.68 : 1), coat: kind === 'beetle' ? Math.floor(3 * hash(x, z, 1092)) : 0 }); // prettier-ignore
  }
  #crawl(b, dt, dark, warm, out) {
    if (b.kind === 'scorpion' ? dark < 0.5 : warm < 0.1 && b.kind === 'beetle') return;
    const pace = b.kind === 'snail' ? 0.004 : b.kind === 'beetle' ? 0.06 : 0.12;
    if (b.goal) {
      b.yaw = way(b, b.goal);
      b.x -= Math.sin(b.yaw) * pace * dt;
      b.z -= Math.cos(b.yaw) * pace * dt;
      if (far(b, b.goal) < 0.03 || (b.wait -= dt) < 0) Object.assign(b, { goal: null, wait: R(1, 9) });
    } else if ((b.wait -= dt) < 0) {
      b.goal = { x: b.p.x + R(-0.8, 0.8), z: b.p.z + R(-0.8, 0.8) };
      b.wait = 30;
    }
    b.y = this.land.h(b.x, b.z);
    out.push(b);
  }
  // A cock and his hens where somebody rich keeps them.
  #muster(p) {
    return Array.from({ length: 3 }, (_, i) => this.#beast('peacock', p.x + i, this.land.h(p.x + i, p.z), p.z, R(0, 6.28), { p: { x: p.x, z: p.z }, goal: null, fly: null, fold: 1, size: i ? 0.8 : 1, coat: i ? 1 : 0, low: 0 })); // prettier-ignore
  }
  // A wasps' nest in the odd tree: they come and go about it.
  #wasps(p) {
    const x = Math.round(p.x * 3),
      z = Math.round(p.z * 3);
    if (hash(x, z, 1093) > 0.03) return null;
    const at = { x: p.x + (p.r ?? 0.3) + 0.2, y: this.land.h(p.x, p.z) + 1.7, z: p.z };
    return Array.from({ length: 12 }, () => this.#beast('wasp', at.x, at.y, at.z, 0, { p: at, size: 1.4, turn: R(0, 6.28), rate: R(2, 5), r: R(0.1, 0.7) })); // prettier-ignore
  }
  #buzz(b, who, out) {
    const a = b.turn + this.t * b.rate;
    b.x = b.p.x + Math.sin(a) * b.r;
    b.z = b.p.z + Math.cos(a * 1.3) * b.r;
    b.y = b.p.y + 0.3 * Math.sin(a * 2.1);
    b.yaw = a + Math.PI / 2;
    if (far(b, who) < 20) out.push(b);
  }
  // Where a crocodile's belly is: on the ground, and in water deep enough so low in it that only eyes, nostrils and the top of the head show.
  #lies(x, z, size) {
    const g = this.land.h(x, z),
      l = this.land.level?.(x, z) ?? -1e9;
    return l > g ? Math.max(g, l - 0.43 * size) : g;
  }
  #lurk(b, group, dt, who, dark, out) {
    const { land, hunt } = this,
      d = far(b, who);
    if (d > 130 || b.fall) return;
    const wet = (x, z) => (land.level?.(x, z) ?? -1e9) - land.h(x, z);
    let v = 0,
      yaw = b.yaw,
      jaw = 0,
      lie = 0;
    b.off = Math.max(0, (b.off ?? 0) - dt);
    if (b.mood === 'bask') {
      lie = 1;
      jaw = dark < 0.3 && b.seed + 0.25 * Math.sin(this.t * 0.02) > 0.4 ? 0.62 : 0;
      if (d < 15 || (b.wait -= dt / 60) < 0 || dark > 0.6) {
        b.mood = 'slide';
        if (d < 15) this.onCroc?.('seen', b);
      }
    } else if (b.mood === 'slide') {
      yaw = way(b, b.p);
      v = d < 15 ? 2.4 : 0.8;
      if (wet(b.x, b.z) > 0.55 && far(b, b.p) < (b.p.r ?? 12)) {
        b.mood = 'float';
        b.wait = R(2, 6);
        this.ring(b.x, b.z, 1.6);
      }
    } else {
      // it lies still, or comes closer with hardly a ripple
      const near = d < 22 && !(hunt?.off?.() ?? !hunt),
        c = near ? who : b.p;
      yaw = way(b, c);
      v = near ? (d > 3.2 ? 0.75 : 0) : far(b, b.p) > (b.p.r ?? 12) * 0.5 ? 0.4 : 0;
      if (v && wet(b.x - Math.sin(yaw) * 1.5, b.z - Math.cos(yaw) * 1.5) < 0.25) v = 0;
      if (near && !b.off && d < 4.6 * b.size + 0.8 && !group.some(o => o.lunge > 0)) {
        // one at a time
        b.lunge = 0.9;
        b.off = R(5, 8);
        this.onCroc?.('comes', b);
        this.ring(b.x, b.z, 2);
        this.say('splash', b);
      }
      if (b.k && !near && d > 40 && dark < 0.2 && (b.wait -= dt / 60) < 0) {
        b.mood = 'haul';
        b.wait = R(3, 8);
      }
    }
    if (b.mood === 'haul') {
      yaw = way(b, b.k);
      v = 0.7;
      if (far(b, b.k) < 1 || d < 18) b.mood = d < 18 ? 'slide' : 'bask';
    }
    if (b.lunge > 0) {
      const was = b.lunge;
      b.lunge -= dt;
      const u = 1 - b.lunge / 0.9;
      yaw = way(b, who);
      jaw = u < 0.45 ? u / 0.45 : u < 0.55 ? 1 - (u - 0.45) * 10 : 0;
      v = u < 0.5 ? 8 : -2.4; // out and back
      if (was > 0.45 && b.lunge <= 0.45 && far(b, who) < 2.6 * b.size && hunt && !hunt.off?.())
        hunt.bite(b, R(0.3, 0.42));
    }
    b.yaw += wrap(yaw - b.yaw) * (1 - Math.exp(-dt * (b.lunge > 0 ? 7 : v ? 1.2 : 0.35)));
    b.v = b.lunge > 0 ? v : to(b.v, v, dt * 2);
    b.x -= Math.sin(b.yaw) * b.v * dt;
    b.z -= Math.cos(b.yaw) * b.v * dt;
    const depth = (land.level?.(b.x, b.z) ?? -1e9) - land.h(b.x, b.z),
      swims = depth > 0.43 * b.size;
    // It lies along what it rests on, bank or water, so that it slides in and levels out: never nose down to the bottom. Afloat the snout is a little up.
    const half = 0.8 * b.size,
      fx = -Math.sin(b.yaw) * half,
      fz = -Math.cos(b.yaw) * half,
      slope = Math.atan2(this.#lies(b.x + fx, b.z + fz, b.size) - this.#lies(b.x - fx, b.z - fz, b.size), 2 * half), // prettier-ignore
      afloat = Math.max(0, Math.min(1, (depth - 0.2) / 0.3));
    b.pitch = to(b.pitch ?? slope, Math.max(-0.4, Math.min(0.4, slope)) + 0.1 * afloat, dt * 3);
    b.y = to(
      b.y,
      this.#lies(b.x, b.z, b.size) + (swims && b.lunge > 0 ? 0.25 : 0),
      dt * (b.lunge > 0 ? 12 : 3),
    );
    b.lie = to(b.lie ?? 0, swims ? 0 : lie, dt * 2);
    b.jaw = b.lunge > 0 ? jaw : to(b.jaw ?? 0, jaw, dt * 1.5);
    b.step += Math.abs(b.v) * dt * 5;
    b.tail =
      (swims ? 0.3 : 0.12) * Math.min(1, Math.abs(b.v)) * Math.sin(this.t * (b.lunge > 0 ? 14 : 3)) +
      0.12 * (b.seed - 0.5);
    out.push(b);
  }

  // ---- being hit
  marks(st, r) {
    return !this.hunt
      ? []
      : this.shown
          .filter(b => !b.fall && (b.kind === 'rabbit' || b.kind === 'crocodile') && far(b, st) < r)
          .map(b => ({ of: this, id: b, x: b.x, y: b.y, z: b.z, high: b.kind === 'rabbit' ? 0.12 : 0.3, foe: b.lunge > 0, prey: true })); // prettier-ignore
  }
  struck(st, yaw, reach, hurt, mark) {
    if (!this.hunt) return null;
    let who = null,
      best = reach + 0.4;
    for (const b of this.shown) {
      if (b.fall || (b.kind !== 'rabbit' && b.kind !== 'crocodile') || (mark && mark.id !== b)) continue;
      const d = far(b, st) - (b.kind === 'crocodile' ? 0.8 : 0);
      if (d < best && (mark || Math.abs(wrap(way(st, b) - yaw)) < 0.95 || d < 0.6)) {
        best = d;
        who = b;
      }
    }
    if (!who) return null;
    who.hp = (who.hp ?? 0.1) - hurt;
    who.fear = 2;
    if (who.hp <= 0) this.kill(who);
    else if (who.kind === 'crocodile') who.off = 4;
    return who;
  }
  // What a quick dog might run after: the nearest rabbit or hare that is out, or null; what: others. And when it has it: kill(b).
  quarry(at, r, what = ['rabbit', 'hare']) {
    let best = null;
    for (const b of this.shown)
      if (what.includes(b.kind) && !b.fall && !(b.in > 0) && !b.noose && far(b, at) < r) ((best = b), (r = far(b, at))); // prettier-ignore
    return best;
  }
  // And for one that goes down after them: the nearest hole with somebody at home, { hole, b }. bolt(b): that one comes out of it as fast as it can.
  earth(at, r) {
    let best = null;
    for (const w of this.near.values())
      for (const b of w?.list ?? [])
        if (b.in && !b.fall && far(b.hole, at) < r) ((best = { hole: b.hole, b }), (r = far(b.hole, at)));
    return best;
  }
  bolt(b) {
    const { x, z, yaw = b.yaw } = b.hole;
    Object.assign(b, {
      in: 0,
      x,
      z,
      y: this.land.h(x, z),
      yaw,
      fear: 2,
      goes: false,
      goal: null,
      sit: 0,
      v: 0,
    });
  }
  kill(b) {
    Object.assign(b, { fall: b.kind === 'crocodile' ? 0.001 : 0.01, gone: 0, v: 0, tip: 0, hop: 0, lie: 0, lunge: 0, meat: b.kind === 'rabbit' ? 1 : b.kind === 'hare' ? 2 : b.kind === 'rat' ? 0 : 9, y: this.land.h(b.x, b.z) }); // prettier-ignore
    for (const w of this.near.values())
      if (w?.list.includes(b)) {
        w.list = w.list.filter(q => q !== b);
        this.land.lost?.(w.id);
      }
    for (const [k, l] of this.hares) if (l.includes(b)) this.hares.set(k, l.filter(q => q !== b)); // prettier-ignore
    for (const [k, l] of this.rats) if (l?.includes(b)) this.rats.set(k, l.filter(q => q !== b)); // prettier-ignore
    this.dead.push(b);
  }
}
