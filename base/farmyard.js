// The animals people keep, seen from near by: hens that scratch by the door and are shut in at night, cows and sheep that go out to graze and lie
// behind their house after dark, a dog that comes to see who it is, a cat that would rather not, mice by the store when nobody looks.
// Which animals there are is for whoever calls (herds.js, or a game's own books); this gives each of them a body and something to do.
import * as THREE from './vendor/three.module.min.js';
import { Bodies, KINDS } from './bodies.js';
import { Company } from './company.js';
import { own } from './herds.js';
import { pets } from './pets.js';
import { habit, bout, drop, post } from './atease.js';
import { bred, found, traits, paint, sheIs } from './strain.js';

const wrap = a => a - 6.2831853 * Math.round(a / 6.2831853),
  cap = (v, a, b) => Math.min(b, Math.max(a, v)),
  any = l => l[Math.floor(Math.random() * l.length)];
// Four colours each: back, belly or second colour, horn, muzzle or comb, and the darkest.
export const COATS = {
  cow: [[0x5a2f17, 0xb8a88c, 0xb9a58a, 0x1a1410], [0x1c1917, 0xc9c2b4, 0xb9a58a, 0x120f0d], [0x8a6239, 0xc2ab86, 0xa98f6d, 0x1a1410], [0x6d6a62, 0xbdb6a6, 0xb9a58a, 0x171412], [0x8a4a1a, 0xc2a478, 0xb9a58a, 0x1a1410]], // prettier-ignore
  goat: [[0xb9ae98, 0xd6cfbf, 0x5d5345, 0x1c1814], [0x4a3524, 0xa99b83, 0x5d5345, 0x1c1814], [0x2a2622, 0x8d8371, 0x5d5345, 0x14110f], [0xbdb6a4, 0xc9c2b2, 0x6d6353, 0x2a241e]], // prettier-ignore
  donkey: [[0x6f665c, 0xb8ae9d, 0x4a4038, 0x1b1715], [0x4e3d2f, 0xa8977f, 0x4a4038, 0x14100e], [0x8b7f70, 0xc8bfae, 0x4a4038, 0x2a231f]], // prettier-ignore
  // bay, dark brown, mouse grey
  mule: [[0x55331f, 0xa8977f, 0x2a1a12, 0x120c0a], [0x2e1f17, 0x9a8a74, 0x1a1412, 0x0c0908], [0x6b6258, 0xb8ae9d, 0x3a332c, 0x17130f]], // prettier-ignore
  // the pale one, and the dark one that is marked like a polecat
  ferret: [[0xb8a67e, 0xc8bc98, 0x8a7450, 0x140e0a], [0x4a3420, 0xb8a888, 0x2a1c10, 0x0c0806]], // prettier-ignore
  // sand, dark, pale
  camel: [[0x9a7442, 0xb89a6a, 0x6e5432, 0x1d150d], [0x6b4a2a, 0x8a6c46, 0x4a3320, 0x140e08], [0xb5a07a, 0xcab894, 0x8a785a, 0x2a2014]], // prettier-ignore
  // leather, sacking, dark leather, rope, the blanket, wood, clay: as in burden.js. Which a beast has follows from who it is
  pack: [[0x6e4526, 0x9b8b6a, 0x38221a, 0xa2937a, 0x6a4034, 0x5e5040, 0x8f7f58], [0x5a3a22, 0xa8997a, 0x2c1b14, 0x9a8a6c, 0x47564c, 0x685a48, 0x857448], [0x7d5330, 0x857552, 0x40281b, 0xa89a7e, 0x8a7a58, 0x54473a, 0x9a8c66]], // prettier-ignore
  // bay, black, grey, chestnut
  horse: [[0x5a3420, 0x5a3420, 0x2a1a12, 0x120c0a], [0x241c19, 0x2a211d, 0x1a1412, 0x0c0908], [0x9a958c, 0xb8b3a8, 0x5e5a55, 0x2a2624], [0x7a4424, 0x8a5430, 0x5a3018, 0x4a2814], [0x8f7146, 0x9a7c50, 0x4a3420, 0x140e0a], [0x33211a, 0x452d20, 0x241a14, 0x0e0a08], [0xaaa496, 0xbcb6a8, 0x8a817a, 0x6a645c], [0x8d5c28, 0x9a6a34, 0x6a4a2a, 0xbfa572], [0x5a3420, 0xc0b8a4, 0x2a1a12, 0x120c0a], [0x241c19, 0xc0b8a4, 0x1a1412, 0x0c0908], [0x7a4424, 0xc0b8a4, 0x5a3018, 0x4a2814]], // prettier-ignore
  saddle: [[0x6e4526, 0x6a4034, 0x38221a, 0xa2937a]],
  collar: [[0x5c4030, 0x9b8b6a, 0x38221a, 0xa2937a, 0x6a4034, 0x5e5040, 0x8f7f58], [0x4a3426, 0xa8997a, 0x2c1b14, 0x9a8a6c, 0x47564c, 0x685a48, 0x857448]], // prettier-ignore
  ox: [[0x7a4a28, 0xb8a88c, 0xb9a58a, 0x1a1410], [0xa89a80, 0xcfc6b2, 0x8f7f68, 0x2a221a]], // prettier-ignore
  pig: [[0x6b4a38, 0x8d6a55, 0xa8766a, 0x17110e], [0xa98470, 0xb9968a, 0xb98078, 0x3a2a24], [0x35302c, 0x5a4c44, 0x6a4c46, 0x120f0d]], // prettier-ignore
  goose: [[0xd2cdbf, 0xbcb6a6, 0xb8762a, 0x15120f], [0x8d867a, 0x6c665c, 0xb8762a, 0x15120f]], // prettier-ignore
  sheep: [[0xc9c0a8, 0xb5aa90, 0x5d5345, 0x1f1b18], [0xb8ab8e, 0xa69a7c, 0x5d5345, 0x6b5c48], [0x4b4036, 0x5a4d40, 0x5d5345, 0x1a1613]], // prettier-ignore
  dog: [[0x5a4027, 0x94795a, 0, 0x0d0b0a], [0x1d1b1a, 0x8d7455, 0, 0x0d0b0a], [0x857256, 0xb3a283, 0, 0x0d0b0a], [0x55524c, 0x8f897c, 0, 0x0d0b0a], [0xbcb5a4, 0xc6c0b0, 0, 0x0d0b0a], [0x7c4522, 0x9a6a3e, 0, 0x120b08], [0x4a2414, 0xbdb5a2, 0, 0x140c08], [0x161413, 0xbdb6a6, 0, 0x080706], [0x4c5158, 0x8a7a62, 0, 0x0d0b0a], [0x3b3a38, 0x857d6e, 0, 0x0b0a09], [0x171615, 0x3a3733, 0, 0x080706]], // prettier-ignore
  cat: [[0x6b5a44, 0xa89a82, 0x8b9a2c, 0x111111], [0x9a5a24, 0xc8a884, 0x8b9a2c, 0x111111], [0x1c1a19, 0x2c2927, 0xa8a02c, 0x0a0a0a], [0x77736b, 0xb9b3a6, 0x8b9a2c, 0x111111], [0xbab4a6, 0xc4beb0, 0x8b9a2c, 0x111111], [0x53575e, 0x7c808a, 0xb08a20, 0x111111], [0xb3a284, 0xbfb094, 0x3a6a9a, 0x14100e], [0x9c6c2a, 0xc2a064, 0x8b9a2c, 0x111111]], // prettier-ignore
  hen: [[0x7a3a18, 0x5a2a14, 0xa81c12, 0xb98a34, 0x120e0b], [0xc9c2b2, 0xaaa294, 0xa81c12, 0xb98a34, 0x120e0b], [0x2a2522, 0x3d352e, 0xa81c12, 0x8a7440, 0x120e0b], [0xa9825a, 0x84603c, 0xa81c12, 0xb98a34, 0x120e0b]], // prettier-ignore
  cock: [
    [0x9a4a14, 0x14281f, 0xb01810, 0xb98a34, 0x120e0b],
    [0xb9925a, 0x1c1a19, 0xb01810, 0xb98a34, 0x120e0b],
  ],
  chick: [
    [0xd9b545, 0, 0, 0xb98a34, 0x120e0b],
    [0x8a6a35, 0, 0, 0xb98a34, 0x120e0b],
  ],
  mouse: [[0x54483c]],
};
// A wolf by its look, whatever is in its blood: first its own grey, and after that what dogs have brought in, each with a wolf's eyes. Coat n of a dog is n + 1 here.
export const WOLVES = own => [own, ...COATS.dog.map(c => [c[0], c[1], own[2], c[3]])];
// (a horse is only ever ridden or led: see `team`)
const GRAZE = new Set(['cow', 'goat', 'sheep', 'donkey', 'mule', 'camel', 'ox', 'pig']),
  FOWL = new Set(['hen', 'cock', 'chick', 'goose']),
  IN_ARMS = new Set(['hen', 'cock', 'chick', 'goose', 'cat']),
  // walk: at their ease; run: when they must; roam: how far from their spot; shy: how near somebody may come; wide: how much room each takes
  HOW = {
    cow: { walk: 0.65, run: 4.2, roam: 10, shy: 1.3, wide: 0.7, hp: 2.2, meat: 14, high: 1.0 },
    mule: { walk: 1.0, run: 7, roam: 8, shy: 0.8, wide: 0.55, hp: 1.8, meat: 10, high: 1.1 },
    ferret: { walk: 0.6, run: 4, roam: 6, shy: 1.2, wide: 0.08, hp: 0.3, meat: 1, high: 0.14 },
    camel: { walk: 1.0, run: 7, roam: 9, shy: 0.8, wide: 0.7, hp: 2.6, meat: 16, high: 1.6 },
    donkey: { walk: 0.85, run: 6, roam: 8, shy: 0.9, wide: 0.45, hp: 1.3, meat: 8, high: 0.85 },
    horse: { walk: 1.1, run: 9, roam: 10, shy: 1, wide: 0.6, hp: 2.4, meat: 12, high: 1.3 },
    ox: { walk: 0.6, run: 3.6, roam: 10, shy: 1, wide: 0.75, hp: 2.8, meat: 18, high: 1.05 },
    pig: { walk: 0.7, run: 4.8, roam: 12, shy: 1.4, wide: 0.35, hp: 0.9, meat: 8, high: 0.55 },
    goose: { walk: 0.45, run: 3, roam: 7, shy: 1.0, wide: 0.17, hp: 0.25, meat: 2, high: 0.4 },
    goat: { walk: 0.75, run: 5, roam: 9, shy: 1.6, wide: 0.35, hp: 0.6, meat: 4, high: 0.6 },
    sheep: { walk: 0.6, run: 4.4, roam: 8, shy: 2.6, wide: 0.4, hp: 0.6, meat: 5, high: 0.6 },
    dog: { walk: 1.1, run: 7, roam: 7, shy: 0, wide: 0.3, hp: 0.6, meat: 0, high: 0.5 },
    cat: { walk: 0.7, run: 6, roam: 8, shy: 2, wide: 0.15, hp: 0.3, meat: 0, high: 0.25 },
    hen: { walk: 0.4, run: 3.2, roam: 3.4, shy: 1.3, wide: 0.12, hp: 0.15, meat: 1, high: 0.25 },
    cock: { walk: 0.5, run: 3.4, roam: 4.5, shy: 1.2, wide: 0.13, hp: 0.2, meat: 1, high: 0.3 },
    chick: { walk: 0.4, run: 2, roam: 1, shy: 0.8, wide: 0.04, hp: 0.05, meat: 0, high: 0.1 },
    mouse: { walk: 0.5, run: 3, roam: 2, shy: 4, wide: 0.02, hp: 0.05, meat: 0, high: 0.05 },
  }, // prettier-ignore
  MANY = {
    cow: 10,
    donkey: 14,
    mule: 6,
    camel: 8,
    ferret: 4,
    pack: 10,
    horse: 26,
    saddle: 10,
    collar: 10,
    ox: 6,
    pig: 12,
    goose: 16,
    goat: 14,
    sheep: 18,
    dog: 10,
    cat: 8,
    hen: 34,
    cock: 8,
    chick: 20,
    mouse: 4,
  },
  VOICE = { cock: 'hen', ox: 'cow', mule: 'donkey', camel: 'cow' },
  // whose ways each has, in atease.js
  WAY = {
    ox: 'cow',
    horse: 'donkey',
    mule: 'donkey',
    camel: 'donkey',
    sheep: 'goat',
    hen: 'fowl',
    cock: 'fowl',
    chick: 'fowl',
    ferret: 'cat',
  },
  OPEN = 135; // from here on a yard is worth thinking about

// What each looks like is in its blood (strain.js). Markings (glsl-folk.js): 1 blaze, 2 socks, 3 both, 4 stripes, 5 spots, 6 dark face,
// ears, legs and tail, 7 a band round the middle, 8 a dark saddle, 9 tan muzzle, chest and legs, 10 a spotted blanket on
// the rump, 11 colour on head and tail only, 12 a pale mane (its eyes stay dark), 13 a black muzzle, up to the eyes, 14 fine broken streaks.
// The same animal always looks the same. coat: its colour, where that is already known. genes: what it has from its parents, if anybody knows them.
export function looks(kind, id, coat, colours = 4, genes, she = sheIs(kind, id)) {
  if (!bred(kind)) return { coat: coat ?? Math.floor(own(id, 23) * colours), pattern: 0, pied: 0 };
  const p = paint(kind, genes ?? found(kind, id, { coat, she }), she);
  if (coat !== undefined && !genes) p.coat = coat;
  p.coat = Math.min(p.coat, colours - 1);
  return p;
}

export class Farmyard {
  // land: { h(x, z), trunks(x, z, r): [{ x, z }], dark(): 0..1, part(): the time of day 0..1, wet(x, z) }. say(what, beast): something is heard.
  // share: of the most that are drawn at once, the nearest first; less for a phone.
  constructor(stage, uniforms, land, { coats = COATS, share = 1, say = () => {} } = {}) {
    Object.assign(this, { stage, land, say });
    this.bodies = new Bodies(stage, uniforms, coats, {
      many: Object.fromEntries(Object.entries(MANY).map(([k, n]) => [k, Math.ceil(n * share)])),
      h: land.h,
    });
    this.coats = coats;
    this.team = new Map();
    this.yards = new Map(); // key: { of, beasts: Map, pasture }
    this.loose = new Map(); // those that stand or walk somewhere by themselves, or with somebody
    this.dead = [];
    this.shown = [];
    this.mice = [];
    this.next = 2;
    this.cry = 8;
    this.rope = new THREE.LineSegments(
      new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(8 * 6 * 6), 3)), // prettier-ignore
      new THREE.LineBasicMaterial({ color: 0x3a2c1c }),
    );
    this.rope.frustumCulled = false;
    this.rope.visible = false;
    stage.put(this.rope, (this.ropeAt = { x: 0, y: 0, z: 0 }));
  }
  #beast(o, x, z) {
    // what stands here may be another beast of burden than the books say: see land.breed
    const kind = o.as ?? this.land.breed?.(o, x, z) ?? o.kind,
      s = own(o.id, 21),
      c = this.coats[kind].length,
      genes = kind === (o.as ?? o.kind) ? o.genes : undefined,
      she = o.she ?? sheIs(kind, o.id, o.bull),
      T = bred(kind) ? traits(kind, genes ?? found(kind, o.id, { coat: kind === o.kind ? o.coat : undefined, she })) : { size: 0.9 + 0.2 * own(o.id, 22), pace: 1, girth: 1 }, // prettier-ignore
      H = { ...HOW[kind] }; // each its own: who is big takes more room and gives more meat, who is quick is quick
    const big = T.size ** 2 * T.girth;
    H.walk *= (1 + T.pace) / 2;
    H.run *= T.pace;
    H.wide *= T.size * T.girth;
    H.hp *= big;
    H.meat = Math.round(H.meat * T.size * big);
    return {
      id: o.id,
      kind,
      o,
      H,
      x,
      z,
      y: this.land.h(x, z),
      yaw: s * 6.28,
      v: 0,
      step: s * 9,
      low: 0,
      lie: 0,
      full: T.size, // when it is grown
      pace: T.pace,
      top: T.top ?? 11,
      from: T.from ?? 6,
      size: (o.young || 1) * T.size,
      ...looks(kind, o.id, kind === o.kind ? o.coat : undefined, c, genes, she),
      mark: o.mark ?? -1,
      seed: s,
      look: 0,
      hop: 0,
      wag: 0,
      goal: null,
      wait: 4 * s,
      hp: H.hp,
    };
  }

  // ---- where they belong at this hour, in the country itself: [x, z], or null for indoors
  #door(y, i, far = 2) {
    const p = y.plots[i % Math.max(1, Math.min(y.plots.length, y.drawn))];
    return p ? [y.x + p.x - Math.sin(p.yaw) * (p.d / 2 + far), y.z + p.z - Math.cos(p.yaw) * (p.d / 2 + far)] : [y.x + 6, y.z + 6]; // prettier-ignore
  }
  #behind(y, i, k) {
    const p = y.plots[i % Math.max(1, Math.min(y.plots.length, y.drawn))];
    if (!p) return [y.x - 6, y.z - 6];
    const a = p.d / 2 + 2.2 + 2.3 * Math.floor(k / 4),
      b = ((k % 4) - 1.5) * 2.1,
      s = Math.sin(p.yaw),
      c = Math.cos(p.yaw);
    return [y.x + p.x + s * a + c * b, y.z + p.z + c * a - s * b];
  }
  // Grass near by that nobody has ploughed and nothing stands on.
  #pasture(Y, y, kind) {
    if (Y.pasture[kind]) return Y.pasture[kind];
    const { land } = this,
      free = (x, z, r) =>
        y.plots.every(p => Math.hypot(p.x - x, p.z - z) > p.r + r) &&
        (y.fields ?? []).every(f => Math.abs(x - f.x) > f.w + r || Math.abs(z - f.z) > f.d + r) &&
        (y.spots ?? []).every(p => Math.hypot(p.x - x, p.z - z) > p.r + r) &&
        !land.wet?.(y.x + x, y.z + z) &&
        Math.abs(land.h(y.x + x + 6, y.z + z) - land.h(y.x + x - 6, y.z + z)) < 3.4 &&
        Math.abs(land.h(y.x + x, y.z + z + 6) - land.h(y.x + x, y.z + z - 6)) < 3.4 &&
        !land.trunks(y.x + x, y.z + z, 5).length,
      from =
        own(y.key, 31) * 6.28 +
        (kind === 'goat'
          ? 1.1
          : ['donkey', 'mule', 'camel'].includes(kind)
            ? 2.2
            : kind === 'pig'
              ? 3.3
              : kind === 'cow'
                ? 0.4
                : 0);
    let at = null;
    for (const room of [6, 3])
      for (let i = 0; i < 60 && !at; i++) {
        const a = from + i * 2.399,
          r = (y.near ?? 22) + i * 0.5,
          x = Math.cos(a) * r,
          z = Math.sin(a) * r;
        if (free(x, z, room)) at = [y.x + x, y.z + z];
      }
    return (Y.pasture[kind] = at ?? [y.x + 18 * Math.cos(from), y.z + 18 * Math.sin(from)]);
  }
  #spot(Y, y, b, k, t) {
    const led = y.led?.(b.o, t); // somebody is out with them
    if (led) return led;
    if (y.pen?.line && GRAZE.has(b.kind)) {
      // all over it by day; at night and in the rain under the shed, or as near to it as there is room
      const shed = y.pen.blocks.find(q => q.shed);
      b.under = !!shed && (this.land.dark() > 0.6 || (this.land.rain?.() ?? 0) > 0.35);
      return b.under ? [shed.x, shed.z] : [y.pen.x, y.pen.z];
    }
    if (y.pen && GRAZE.has(b.kind)) return [y.x + 0.5 * Math.sin(k * 2.4), y.z + 0.5 * Math.cos(k * 2.4)];
    const { kind, o } = b,
      day = t > 0.03 && t < 0.62;
    if (GRAZE.has(kind)) return day ? this.#pasture(Y, y, kind) : this.#behind(y, o.house, k);
    if (FOWL.has(kind)) return t > 0.015 && t < 0.66 ? this.#door(y, o.house, 3) : null;
    if (kind === 'cat' && !day && y.store) return [y.x + y.store.x + 2.5, y.z + y.store.z];
    return this.#door(y, o.house, kind === 'dog' ? 2.2 : 1.6);
  }

  // who: the walker { x, z, yaw }, and how fast. yards: [{ key, x, z, plots, drawn, fields, spots, store, led(o, t): [x, z] where somebody
  // has taken them at that hour, or nothing; pen: { x, z, yaw, w, d } if they are shut in, or for a walled pasture { x, z, line: [[x, z], ...], blocks: [{ x, z, r, shed: true for one they may lie under }] }, list: [{ id, kind, house, coat, mark }] }], places
  // as homes.js lays them out. loose: [{ id, kind, x, z, led }]: led() says where whoever leads it is, { x, y, z, yaw }.
  // team: donkeys at work, or whatever `kind` says, [{ id, kind, x, y, z, yaw, gear: 'collar', 'pack' or null, rest, breed }]: they are put where they are told, and only their legs are their own.
  // Or with `body`: all of a beast as #beast() makes them, for whoever moves it by themselves.
  time = 0;
  update(dt, who, speed, yards, loose = [], team = []) {
    this.time += dt;
    dt = Math.min(dt, 0.1);
    const t = this.land.part(),
      out = [],
      far = (x, z) => Math.hypot(x - who.x, z - who.z);
    this.today = this.asks.flatMap(f => f());
    for (const y of yards) {
      const d = far(y.x, y.z);
      let Y = this.yards.get(y.key);
      if (d > OPEN + (Y ? 40 : 0)) {
        this.yards.delete(y.key);
        continue;
      }
      if (!Y)
        this.yards.set(
          y.key,
          (Y = {
            list: null,
            beasts: new Map(),
            pasture: {},
            company: new Company(this.say, this.land.trunks),
          }),
        );
      Y.seen = true;
      if (Y.list !== y.list) this.#sync(Y, y, t);
      const count = {},
        turn = [];
      for (const b of Y.beasts.values()) {
        const n = GRAZE.has(b.kind) ? b.o.house : `${b.kind}${b.o.house}`,
          k = (count[n] = (count[n] ?? -1) + 1);
        b.owes = (b.owes ?? 0) + dt; // what is further off is looked at every third time
        if (b.far > 45 && (b.turns = (b.turns ?? 0) + 1) % 3) {
          if (!b.in) out.push(b);
          continue;
        }
        b.home = this.#spot(Y, y, b, k, t);
        turn.push(b);
      }
      // nobody sees from further off how they deal with each other
      const night = this.land.dark() > 0.6,
        near = turn.filter(b => b.home && !b.in && b.far < 45);
      for (const b of turn) b.act = b.about = null;
      if (near.length)
        Y.company.update(dt, near, { who, night, home: b => b.home, roam: b => this.#roam(b, y, night) });
      this.#asked(y.key, turn);
      for (const b of turn) {
        this.#live(Math.min(b.owes, 0.2), b, who, speed, y);
        b.owes = 0;
        if (!b.in) out.push(b);
      }
    }
    for (const [k, Y] of this.yards) Y.seen ? (Y.seen = false) : this.yards.delete(k);
    this.#loose(dt, who, speed, loose, yards, out);
    this.#apart(out, who);
    for (const y of yards) if (y.pen) this.#fence(y);
    this.#work(dt, who, team, out);
    this.#mouse(dt, who, speed, yards, t, out);
    for (const b of this.dead) {
      b.gone += dt;
      b.fall = Math.min(1, b.fall + dt * 2.6);
      out.push(b);
    }
    if (this.dead.length && (this.dead[0].gone > 600 || this.dead.length > 8)) this.dead.shift();
    for (const b of out) b.far = far(b.x, b.z);
    this.shown = out.filter(b => b.far < KINDS[b.kind].far).sort((a, b) => a.far - b.far);
    const guests = this.guests.flatMap(f => f());
    // what a donkey wears goes where it goes
    this.bodies.draw(
      this.shown.concat(
        this.shown
          .filter(b => b.gear ?? b.o.gear)
          .map(b => ({ ...b, on: b, kind: b.gear ?? b.o.gear, coat: 0, pied: 0, mark: -1 })),
        guests,
      ),
    );
    this.#ropes();
    this.#noise(dt, t);
  }
  // Who has been asked for something by the people of the place: anybody may add to `asks`, functions that give
  // [{ key: which yard, kind, n: the how manieth of that kind, x, z, yaw }]                    she comes and stands there, and the others of the pen keep out of the way, ahead of her
  // [{ key, fowl: true, x, z, r }]                                                             hens and geese come running to what is thrown down there
  asks = [];
  // Animals somebody else moves, drawn with these and no business of theirs: functions that give [{ kind, x, y, z, yaw, size, ... }].
  guests = [];
  #asked(key, l) {
    for (const a of this.today) {
      if (a.key !== key) continue;
      if (a.fowl) {
        for (const b of l) {
          if (!FOWL.has(b.kind) || b.in || !b.home) continue;
          const s = b.seed * 6.283,
            r = a.r * (0.35 + 0.65 * own(b.id, 27));
          b.act = { x: a.x + Math.sin(s) * r, z: a.z + Math.cos(s) * r, yaw: s, v: 1.5, low: 0.55 + 0.45 * Math.sin(performance.now() / 160 + s * 9) }; // prettier-ignore
        }
        continue;
      }
      const all = l.filter(b => GRAZE.has(b.kind) && !b.in),
        she = all.filter(b => b.kind === a.kind).sort((p, q) => (p.id < q.id ? -1 : 1))[a.n];
      if (!she) continue;
      for (const b of all) if (b !== she && b.act) b.act = null;
      she.act = { x: a.x, z: a.z, yaw: a.yaw, low: 0.12, turn: 0.25 * Math.sin(performance.now() / 2300 + she.seed * 9) }; // prettier-ignore
      for (const b of all) if (b !== she) b.about = [a.x - 2.3 * Math.sin(a.yaw), a.z - 2.3 * Math.cos(a.yaw), 0.6]; // prettier-ignore
    }
  }
  #sync(Y, y, t) {
    Y.list = y.list;
    const stay = new Set(y.list.map(o => o.id));
    for (const k of Y.beasts.keys()) if (!stay.has(k)) Y.beasts.delete(k);
    y.list.forEach((o, i) => {
      const was = Y.beasts.get(o.id);
      if (was) {
        was.o = o;
        was.size = (o.young || 1) * was.full; // it grows
        was.mark = o.mark ?? -1;
        return;
      }
      if (!HOW[o.kind]) return;
      const b = this.#beast(o, y.x, y.z),
        at = this.#spot(Y, y, b, i % 4, t),
        a = b.seed * 6.28,
        r = b.H.roam * Math.sqrt(own(o.id, 26));
      b.in = !at;
      if (at) {
        const night = GRAZE.has(o.kind) && (t < 0.03 || t > 0.62);
        b.x = at[0] + (night ? 0 : Math.sin(a) * r);
        b.z = at[1] + (night ? 0 : Math.cos(a) * r);
      } else [b.x, b.z] = this.#door(y, o.house);
      this.#clear(b, y);
      b.y = this.land.h(b.x, b.z);
      Y.beasts.set(o.id, b);
    });
  }
  // Out of the houses, and off the fire.
  #clear(b, y) {
    if (y.pen && GRAZE.has(b.kind)) return; // there is no house in there, and #fence sees to the rest
    const m = b.H.wide;
    for (const p of y.plots.slice(0, y.drawn)) {
      const ex = b.x - y.x - p.x,
        ez = b.z - y.z - p.z;
      if (Math.abs(ex) + Math.abs(ez) > 14) continue;
      const c = Math.cos(p.yaw),
        s = Math.sin(p.yaw),
        u = ex * c - ez * s,
        v = ex * s + ez * c,
        W = p.w / 2 + 0.25 + m,
        D = p.d / 2 + 0.3 + m;
      if (Math.abs(u) >= W || Math.abs(v) >= D) continue;
      const q = D - Math.abs(v) < W - Math.abs(u) ? [u, Math.sign(v || 1) * D] : [Math.sign(u || 1) * W, v];
      b.x = y.x + p.x + q[0] * c + q[1] * s;
      b.z = y.z + p.z - q[0] * s + q[1] * c;
    }
    if (y.fire !== false) {
      const dx = b.x - y.x,
        dz = b.z - y.z,
        d = Math.hypot(dx, dz) || 1,
        r = 2.1 + m;
      if (d < r) {
        b.x = y.x + (dx / d) * r;
        b.z = y.z + (dz / d) * r;
      }
    }
  }
  // No two of them in the same spot. One that is led or lies down stays where it is.
  #apart(l, who) {
    const near = l.filter(b => !b.held && Math.abs(b.x - who.x) < 45 && Math.abs(b.z - who.z) < 45);
    for (let i = 0; i < near.length; i++)
      for (let j = i + 1; j < near.length; j++) {
        const a = near[i],
          b = near[j],
          r = (a.H.wide + b.H.wide) * 1.15,
          dx = b.x - a.x,
          dz = b.z - a.z;
        if (Math.abs(dx) > r || Math.abs(dz) > r) continue;
        const d = Math.hypot(dx, dz) || 0.01;
        if (d > r || (a.act?.touch && b.act?.touch)) continue;
        const push = ((r - d) / d) * 0.12,
          A = a.lie > 0.5 && b.lie < 0.5 ? 0 : b.H.wide / (a.H.wide + b.H.wide), // the heavier gives way less
          B = b.lie > 0.5 && a.lie < 0.5 ? 0 : 1 - b.H.wide / (a.H.wide + b.H.wide);
        a.x -= dx * push * A;
        a.z -= dz * push * A;
        b.x += dx * push * B;
        b.z += dz * push * B;
      }
  }
  scare(b, x, z, t = 2.5) {
    b.fear = { x, z, t };
  }
  // A dog that has seen something: it barks, and is after it for a while, though never far from home. at: { x, z }, which may move.
  bay(b, at, t = 7) {
    b.after = { at, t };
  }
  #roam(b, y, night) {
    if (!GRAZE.has(b.kind)) return b.H.roam;
    if (y.pen?.line) return b.under ? 1.4 : y.pen.r * 0.75;
    return y.pen ? Math.max(0.4, Math.min(y.pen.w, y.pen.d) / 2 - 0.9) : night ? 1.2 : b.H.roam;
  }
  // What company.js wants of it: go there, and there turn that way and hold itself so.
  #act(b, dt, y) {
    const a = b.act,
      d = Math.hypot(b.x - a.x, b.z - a.z),
      ease = k => 1 - Math.exp(-dt * k);
    b.goal = null;
    if (d > (b.there ? 0.7 : 0.4) * Math.min(1, 0.35 + b.H.wide * 1.6)) {
      b.there = false;
      b.wag = 0;
      this.#go(b, dt, a.x, a.z, a.v ?? b.H.walk, Math.min(a.low ?? 0, 0.6), y);
      return;
    }
    // the last of the way it only shuffles, without turning about
    const k = ease(a.slide ?? 3);
    b.there = d < 0.12 || b.there;
    b.x += (a.x - b.x) * k;
    b.z += (a.z - b.z) * k;
    const turn = wrap((a.yaw ?? b.yaw) - b.yaw),
      by = turn * ease(b.H.wide < 0.2 ? 6 : 2.4);
    b.yaw += by;
    b.step += d * k * 5 + Math.abs(by) * 1.5;
    if (Math.abs(turn) > 0.5) b.there = false;
    b.v = b.v < 0.02 ? 0 : b.v * Math.exp(-dt * 6);
    b.y += (this.land.h(b.x, b.z) - b.y) * ease(14);
    b.low += ((a.low ?? 0) - b.low) * ease(9);
    b.lie += ((a.lie ?? 0) - b.lie) * ease(1.8);
    b.wag = a.wag ?? 0;
    this.#look(b, dt * 2.5, a.turn ?? 0);
  }
  #live(dt, b, who, speed, y) {
    const { H, kind } = b,
      dx = b.x - who.x,
      dz = b.z - who.z,
      d = Math.hypot(dx, dz) || 1,
      to = Math.atan2(dx, dz), // towards the walker
      night = this.land.dark() > 0.6;
    if (!b.home) {
      // in at the door
      if (b.in) return;
      const [x, z] = this.#door(y, b.o.house, 0.4);
      if (Math.hypot(b.x - x, b.z - z) < 1.4 || d > 70) return void (b.in = true);
      return this.#go(b, dt, x, z, H.walk * 2.2, 0, null);
    }
    if (b.in) {
      b.in = false;
      [b.x, b.z] = this.#door(y, b.o.house, 0.6);
    }
    // somebody comes too close, or ran at it
    const shy = H.shy * (speed > 2.5 ? 2.2 : speed > 0.4 ? 1 : 0.45);
    if (d < shy && !b.fear) {
      b.fear = { x: who.x, z: who.z, t: GRAZE.has(kind) ? 1.1 : 1.6 };
      if (FOWL.has(kind) && speed > 2.5) this.say('flap', b);
    }
    if (b.fear) drop(b);
    const { act } = b,
      tip = act && !b.fear && b.there ? (act.tip ?? 0) : 0;
    b.tip = Math.abs((b.tip ?? 0) - tip) < 0.004 ? tip : b.tip + (tip - b.tip) * (1 - Math.exp(-dt * 9));
    b.bank = act && !b.fear && b.there ? (act.roll ?? 0) : 0;
    if (b.wag && !act) b.wag = 0;
    if (b.fear) {
      const f = b.fear,
        a = Math.atan2(f.x - b.x, f.z - b.z) + 0.5 * (b.seed - 0.5),
        hard = f.t > 1.2 || speed > 2.5;
      b.goal = null;
      this.#move(b, dt, hard ? H.run : H.walk * 1.8, a, 0, y);
      b.hop = FOWL.has(kind) && hard && kind !== 'chick' ? 0.16 * Math.abs(Math.sin(b.step * 0.55)) : 0;
      if ((f.t -= dt) < 0) {
        b.fear = null;
        b.hop = 0;
        b.wait = 1 + 2 * Math.random();
      }
      return;
    }
    if (kind === 'dog' && !b.chase && !b.out && this.#dog(dt, b, who, d, to, speed, night, y)) return;
    if (y && !b.after && pets(this.#paws(y), dt, b, y, this.land.part())) return;
    const away = Math.hypot(b.x - b.home[0], b.z - b.home[1]),
      roam = this.#roam(b, y, night);
    if (act && away < roam * 2 + 6) return this.#act(b, dt, y);
    b.there = false;
    if (away > roam * 1.6 + 1) {
      const k = b.seed * 6.28;
      return this.#go(b, dt, b.home[0] + Math.sin(k) * roam * 0.4, b.home[1] + Math.cos(k) * roam * 0.4, away > 12 ? H.walk * 2 : H.walk * 1.3, 0.1, y); // prettier-ignore
    }
    const [cx, cz, r] = b.about ?? [...b.home, roam],
      how = habit(b, dt, {
        way: WAY[kind] ?? kind,
        mood: night ? 'rest' : GRAZE.has(kind) ? (b.o.young && b.o.young < 0.8 ? 'young' : bout(this.land.part(), this.time, own(String(y?.key ?? b.o.id), 26), 0.6)) : 'graze', // prettier-ignore
        mates: this.#mates(b, y),
        trunk: kind === 'cow' || kind === 'goat' ? post(b, dt, this.land.trunks) : null,
        walk: H.walk,
        home: { x: cx, z: cz, r: Math.max(0.5, r) },
        sits: true,
      });
    let { v, yaw, low, lie, look, hop, bank } = how;
    // it looks at whoever is there, when it looks up
    if (d < 7 && !lie && (b.doing === 'look' || b.doing === 'stand' || b.doing === 'listen'))
      [low, look] = [0, wrap(to - b.yaw)];
    if (v < 0) b.v = v; // a hen steps back from what she has scratched up
    this.#move(b, dt, Math.max(0, v), yaw, low, y);
    b.lie += (lie - b.lie) * (1 - Math.exp(-dt * (lie ? 1.6 : 2.5)));
    if (bank) b.bank = bank;
    if (hop) b.hop = hop;
    else if (b.hop) b.hop = Math.max(0, b.hop - dt);
    this.#look(b, dt, look);
  }
  #mates(b, y) {
    if ((b.asks = (b.asks ?? 0) - 0.03) < 0 || !b.mates) {
      b.asks = 3;
      b.mates = [...((y && this.yards.get(y.key)?.beasts.values()) ?? [])].filter(
        o => o.kind === b.kind && !o.in,
      );
    }
    return b.mates;
  }
  #look(b, dt, a) {
    b.look += (cap(a, -1, 1) * +(Math.abs(a) < 2.2) - b.look) * (1 - Math.exp(-dt * 3));
  }
  // By day it trots up to whoever comes, sniffs, wags and goes home again. At night it barks and keeps between them and the door.
  #dog(dt, b, who, d, to, speed, night, y) {
    const { after } = b;
    if (after) {
      if ((after.t -= dt) < 0 || Math.hypot(after.at.x - b.home[0], after.at.z - b.home[1]) > 55)
        b.after = null;
      if ((b.bark = (b.bark ?? 0) - dt) < 0) {
        b.bark = 0.35 + 0.5 * Math.random();
        this.say('bark', b);
      }
      b.lie += (0 - b.lie) * (1 - Math.exp(-dt * 6));
      this.#move(b, dt, b.H.run * 0.9, Math.atan2(b.x - after.at.x, b.z - after.at.z), 0, y);
      return true;
    }
    const mine = Math.hypot(who.x - b.home[0], who.z - b.home[1]);
    b.met = Math.max(0, (b.met ?? 0) - dt);
    if (b.o.bad || night) {
      if (d > 15 || mine > 17) return false;
      b.lie += (0 - b.lie) * (1 - Math.exp(-dt * 6));
      if ((b.bark = (b.bark ?? 0.4) - dt) < 0) {
        b.bark = Math.random() < 0.6 ? 0.45 : 2 + 4 * Math.random();
        this.say('bark', b);
        b.nod = 0.25;
      }
      b.nod = Math.max(0, (b.nod ?? 0) - dt);
      this.#move(b, dt, d > 6 && mine < 14 ? 2.6 : d < 3 ? 1.8 : 0, d < 3 ? to + Math.PI : to, b.nod ? -0.12 : 0, y); // prettier-ignore
      return true;
    }
    if (b.met > 0 && b.met < 70) return false;
    if (d > 13 || mine > 24 || speed > 6) {
      if (b.met > 70) b.met = 70;
      return false;
    }
    if (!b.met) {
      b.met = 70 + 7 + 6 * b.seed;
      if (Math.random() < 0.5) this.say('bark', b);
    }
    b.lie += (0 - b.lie) * (1 - Math.exp(-dt * 6));
    b.wag = d < 3 ? 0.09 * Math.sin(performance.now() / 55) : 0;
    this.#move(b, dt, d > 1.7 ? cap((d - 1.4) * 1.6, 0.6, 3.4) : 0, to, d < 2.2 ? 0.25 : 0, y);
    this.#look(b, dt, wrap(to - b.yaw));
    if (b.met < 70.1) b.wag = 0;
    return true;
  }
  // What pets.js moves them by.
  #paws(y) {
    return {
      go: (b, dt, x, z, v, low) => this.#go(b, dt, x, z, v, low, y),
      look: (b, dt, a) => this.#look(b, dt, a),
      say: this.say,
      door: (y, house) => this.#door(y, house, 1.6),
      h: (x, z) => this.land.h(x, z),
    };
  }
  #go(b, dt, x, z, v, low, y) {
    this.#look(b, dt, 0);
    const d = Math.hypot(b.x - x, b.z - z);
    this.#move(b, dt, Math.min(v, 0.3 + d * 1.5), Math.atan2(b.x - x, b.z - z), low, y);
  }
  #move(b, dt, v, to, low, y) {
    const { land } = this;
    if (v > 0.1) {
      b.lie *= Math.exp(-dt * 7);
      if (b.lie > 0.25) v = 0; // up first
      if (b.H.wide > 0.25 && (b.see = (b.see ?? 0) - dt) < 0) {
        b.see = 0.2;
        let turn = 0;
        for (const t of land.trunks(b.x - Math.sin(b.yaw) * 1.6, b.z - Math.cos(b.yaw) * 1.6, 1.4)) {
          const a = wrap(Math.atan2(b.x - t.x, b.z - t.z) - b.yaw);
          if (Math.abs(a) < 1.3) turn -= Math.sign(a || 1) * (1.3 - Math.abs(a));
        }
        b.turn = cap(turn, -1.2, 1.2);
      }
      to += b.turn ?? 0;
    }
    const small = b.H.wide < 0.2;
    if (v > 0.1 || Math.abs(b.v) > 0.1) b.yaw += wrap(to - b.yaw) * (1 - Math.exp(-dt * (small ? 7 : v > 2 ? 4 : 2.2))); // prettier-ignore
    b.v = Math.min(b.v + (v - b.v) * (1 - Math.exp(-dt * (small ? 9 : 4))), b.v + (b.from ?? 9) * dt);
    if (b.v < 0.02) b.v = 0;
    b.x -= Math.sin(b.yaw) * b.v * dt;
    b.z -= Math.cos(b.yaw) * b.v * dt;
    if (y && b.v) this.#clear(b, y);
    b.y += (land.h(b.x, b.z) - b.y) * (1 - Math.exp(-dt * 14));
    b.low += (low - b.low) * (1 - Math.exp(-dt * (low < b.low ? 5 : 2)));
    b.step += dt * (small ? b.v * 16 : b.v < 3 ? b.v * (b.H.wide > 0.6 ? 3.4 : 5.4) : 11 + b.v * 0.5);
  }

  // What is in a pen stays inside its fence.
  #fence({ key, pen }) {
    if (pen.line) return this.#wall(this.yards.get(key), pen);
    const s = Math.sin(pen.yaw),
      c = Math.cos(pen.yaw);
    for (const b of this.yards.get(key)?.beasts.values() ?? []) {
      if (!GRAZE.has(b.kind)) continue;
      const x = b.x - pen.x,
        z = b.z - pen.z,
        far = Math.min(0.45 * Math.min(pen.w, pen.d), 0.6 + b.H.wide), // from the fence
        u = c * x - s * z,
        w = s * x + c * z,
        U = cap(u, far - pen.w / 2, pen.w / 2 - far),
        W = cap(w, far - pen.d / 2, pen.d / 2 - far);
      if (U === u && W === w) continue;
      b.x = pen.x + c * U + s * W;
      b.z = pen.z - s * U + c * W;
      if (b.goal) b.goal = null;
    }
  }
  // The same for a wall that runs as it likes: off its nearest stretch, and round what stands in there.
  #wall(Y, { line, blocks }) {
    for (const b of Y?.beasts.values() ?? []) {
      if (!GRAZE.has(b.kind) || b.in) continue;
      const room = 0.55 + b.H.wide;
      for (const q of blocks) {
        const dx = b.x - q.x,
          dz = b.z - q.z,
          d = Math.hypot(dx, dz) || 0.01,
          r = q.r + b.H.wide * 0.6;
        if (d > r || (q.shed && b.under)) continue;
        b.x = q.x + (dx / d) * r;
        b.z = q.z + (dz / d) * r;
        b.goal = null;
      }
      // twice, for the corners
      for (let k = 0; k < 2; k++) {
        let best = 1e9,
          X = 0,
          Z = 0,
          inside = false;
        for (let i = 0; i < line.length; i++) {
          const [ax, az] = line[i],
            [bx, bz] = line[(i + 1) % line.length],
            u = bx - ax,
            v = bz - az,
            t = cap(((b.x - ax) * u + (b.z - az) * v) / (u * u + v * v || 1), 0, 1),
            d = Math.hypot(ax + u * t - b.x, az + v * t - b.z);
          if (az > b.z !== bz > b.z && b.x < ax + (u * (b.z - az)) / v) inside = !inside;
          if (d < best) [best, X, Z] = [d, ax + u * t, az + v * t];
        }
        if (inside && best >= room) break;
        const s = (inside ? room - best : room + best) / (best || 0.01) / (inside ? 1 : -1);
        b.x += (b.x - X) * s;
        b.z += (b.z - Z) * s;
        b.goal = null;
      }
    }
  }
  #work(dt, who, team, out) {
    const seen = new Set();
    for (const o of team) {
      if (o.body) {
        out.push(o.body); // somebody else has said all there is to say about it
        continue;
      }
      if (Math.hypot(o.x - who.x, o.z - who.z) > OPEN) continue;
      seen.add(o.id);
      let b = this.team.get(o.id);
      if (!b)
        this.team.set(
          o.id,
          (b = this.#beast({ id: String(o.id), kind: o.kind ?? 'donkey', house: 0, ...(o.breed && { genes: found(o.kind, String(o.id), { breed: o.breed }) }) }, o.x, o.z)), // prettier-ignore
        );
      const d = Math.hypot(o.x - b.x, o.z - b.z),
        v = d > 3 || !dt ? b.v : Math.min(6, d / dt);
      b.v += (v - b.v) * (1 - Math.exp(-dt * 6));
      if (b.v < 0.05) b.v = 0;
      b.step += dt * b.v * 4.4;
      Object.assign(b, {
        x: o.x,
        y: o.y ?? this.land.h(o.x, o.z),
        z: o.z,
        yaw: o.yaw,
        gear: o.gear,
        work: true,
      });
      b.low += ((o.rest ? 0.95 : 0.16 + 0.05 * Math.sin(b.step)) - b.low) * (1 - Math.exp(-dt * 2));
      out.push(b);
    }
    for (const k of this.team.keys()) if (!seen.has(k)) this.team.delete(k);
  }
  // ---- those away from home: led, carried, following, or standing where somebody left them
  #loose(dt, who, speed, loose, yards, out) {
    const stay = new Set();
    for (const o of loose) {
      stay.add(o.id);
      let b = this.loose.get(o.id);
      if (!b) {
        let was = null;
        for (const Y of this.yards.values()) was ??= Y.beasts.get(o.id);
        this.loose.set(o.id, (b = was ?? this.#beast(o, o.x, o.z)));
        b.in = false;
        if (!was || Math.hypot(b.x - o.x, b.z - o.z) > 8) [b.x, b.z] = [o.x, o.z];
      }
      b.o = o;
      b.size = (o.young || 1) * b.full;
      b.mark = o.mark ?? -1;
      const lead = o.led?.(),
        y = yards.find(q => Math.hypot(q.x - b.x, q.z - b.z) < 60);
      b.held = !!lead && IN_ARMS.has(b.kind);
      if (b.held) {
        b.x = lead.x - Math.sin(lead.yaw) * 0.36;
        b.z = lead.z - Math.cos(lead.yaw) * 0.36;
        b.y = (lead.y ?? this.land.h(lead.x, lead.z)) + 0.92;
        b.yaw = lead.yaw + 1.35;
        b.v = b.low = b.hop = 0;
        b.lie = 1;
        this.#look(b, dt, Math.sin(performance.now() / 900 + b.seed * 9));
      } else if (lead) {
        const d = Math.hypot(lead.x - b.x, lead.z - b.z),
          near = b.kind === 'dog' ? 1.5 : b.H.wide > 0.6 ? 2.1 : 1.6;
        b.fear = null;
        if (d > (b.job ? 220 : 22)) {
          b.x = lead.x + Math.sin(lead.yaw) * 4;
          b.z = lead.z + Math.cos(lead.yaw) * 4;
          b.y = this.land.h(b.x, b.z);
        } else if (b.job) {
          // it has something to do of its own (job: { x, z, stop, v, look: { x, z }, points, runs: flat out to the last }), and comes back when that is over
          const { job } = b,
            to = Math.hypot(job.x - b.x, job.z - b.z),
            go = to > job.stop + (b.v > 0.3 ? 0 : 0.8),
            at = job.look ? Math.atan2(b.x - job.look.x, b.z - job.look.z) : b.yaw;
          this.#move(b, dt, go ? (job.runs ? b.top : cap((to - job.stop) * 1.8, 0.5, job.v * b.pace)) : 0, go ? Math.atan2(b.x - job.x, b.z - job.z) : at, job.points && !go ? 0.22 : 0, y); // prettier-ignore
          // a dog that stands has to turn on the spot
          if (!go) b.yaw += wrap(at - b.yaw) * (1 - Math.exp(-dt * 3));
        } else
          this.#move(b, dt, d > near ? cap((d - near) * 2.4, 0.4, b.top) : 0, Math.atan2(b.x - lead.x, b.z - lead.z), d < near + 0.5 && b.v < 0.2 && GRAZE.has(b.kind) ? 0.9 : 0, y); // prettier-ignore
        b.wag = b.kind === 'dog' && d < 3 && !b.job ? 0.07 * Math.sin(performance.now() / 60) : 0;
      } else {
        b.home = [o.x, o.z];
        const { kind } = b;
        if (Math.hypot(o.x - who.x, o.z - who.z) < OPEN)
          this.#live(dt, b, who, speed, y ?? { x: o.x, z: o.z, plots: [], drawn: 0, fire: false });
        const d = Math.hypot(b.x - o.x, b.z - o.z);
        if (o.room && d > o.room) {
          // walled in
          b.x = o.x + ((b.x - o.x) / d) * o.room;
          b.z = o.z + ((b.z - o.z) / d) * o.room;
          b.goal = null;
        }
      }
      out.push(b);
    }
    for (const k of this.loose.keys()) if (!stay.has(k)) this.loose.delete(k);
  }
  #ropes() {
    const { rope, ropeAt: at } = this,
      p = rope.geometry.attributes.position;
    let n = 0;
    at.x = this.bodies.at.x;
    at.y = this.bodies.at.y;
    at.z = this.bodies.at.z;
    for (const b of this.loose.values()) {
      const l = !b.held && GRAZE.has(b.kind) && b.o.led?.();
      if (
        !l ||
        l.driven || // a dog brings it
        n >= 8 * 12 ||
        Math.hypot(l.x - b.x, l.z - b.z) > 9
      )
        continue;
      const K = KINDS[b.kind],
        c = this.bodies.chin(b),
        a = c ? c.toArray() : [b.x - Math.sin(b.yaw) * -K.neck[2] * 1.15, b.y + K.neck[1] * (1 - 0.25 * b.low), b.z - Math.cos(b.yaw) * -K.neck[2] * 1.15], // prettier-ignore
        h = [l.x + Math.cos(l.yaw) * 0.3, (l.y ?? this.land.h(l.x, l.z)) + 0.85, l.z - Math.sin(l.yaw) * 0.3],
        sag = Math.max(0, 0.5 - 0.12 * Math.hypot(a[0] - h[0], a[2] - h[2])),
        f = i => [0, 1, 2].map(j => a[j] + ((h[j] - a[j]) * i) / 6 - (j === 1 ? sag * Math.sin((i / 6) * Math.PI) : 0)); // prettier-ignore
      for (let i = 0; i < 6; i++)
        for (const q of [f(i), f(i + 1)]) p.setXYZ(n++, q[0] - at.x, q[1] - at.y, q[2] - at.z);
    }
    rope.visible = n > 0;
    rope.geometry.setDrawRange(0, n);
    if (n) p.needsUpdate = true;
  }

  // Three of them along the foot of the store, from dusk to dawn. Gone at the first step.
  #mouse(dt, who, speed, yards, t, out) {
    const y = (t > 0.6 || t < 0.02) && yards.find(q => q.store && Math.hypot(q.x + q.store.x - who.x, q.z + q.store.z - who.z) < 22); // prettier-ignore
    if (!y) return void (this.mice.length = 0);
    const X = y.x + y.store.x,
      Z = y.z + y.store.z;
    if (!this.mice.length)
      for (let i = 0; i < 3; i++) {
        const b = this.#beast({ id: `${y.key} mouse ${i}`, kind: 'mouse' }, X + 2, Z + i * 0.4);
        this.mice.push(b);
      }
    for (const b of this.mice) {
      const d = Math.hypot(b.x - who.x, b.z - who.z);
      if (d < 2.5 + speed * 1.2) b.off = 8;
      if ((b.wait -= dt) < 0) {
        b.wait = 0.8 + 3 * Math.random();
        const a = Math.random() * 6.28;
        b.goal = [X + Math.sin(a) * 2.3, Z + Math.cos(a) * 2.3];
      }
      if (b.off > 0) {
        b.off -= dt;
        b.goal = [X, Z];
      }
      const to = b.goal && Math.hypot(b.x - b.goal[0], b.z - b.goal[1]) > 0.15;
      if (to) this.#go(b, dt, ...b.goal, b.off > 0 ? 3 : 1.5, 0, null);
      else b.v = 0;
      if (Math.hypot(b.x - X, b.z - Z) > 0.8) out.push(b); // else under the floor
    }
  }
  // Now and then one of those near by says something.
  #noise(dt, t) {
    const near = this.shown.filter(b => b.far < 70 && !b.fall && b.kind !== 'mouse');
    if ((this.cry -= dt) < 0) {
      this.cry = 5 + 9 * Math.random();
      const c = (t > 0.965 || t < 0.07 || Math.random() < 0.06) && [...this.yards.values()].flatMap(Y => [...Y.beasts.values()]).filter(b => b.kind === 'cock'); // prettier-ignore
      if (c?.length) this.say('crow', any(c)); // also from indoors
    }
    if ((this.next -= dt) < 0) {
      this.next = 2.5 + 6 * Math.random();
      const quiet = t > 0.68 || t < 0.01,
        l = near.filter(b => b.kind !== 'dog' && (!quiet || Math.random() < 0.1));
      if (l.length) {
        const b = any(l);
        if (b.kind !== 'cat' || Math.random() < 0.15) this.say(VOICE[b.kind] ?? b.kind, b);
      }
    }
  }

  // ---- for whoever wants to do something with them
  find(id) {
    const l = this.loose.get(id);
    if (l) return l;
    for (const Y of this.yards.values()) if (Y.beasts.has(id)) return Y.beasts.get(id);
    return null;
  }
  // Hurts whichever of them is in front. Says which, and whether that was the end of it (fall).
  struck(st, yaw, reach, hurt) {
    let who = null,
      best = reach + 0.2;
    for (const b of this.shown) {
      if (b.fall || b.held || b.kind === 'mouse' || b.carries) continue; // carries: whoever strikes sits on it
      const d = Math.hypot(b.x - st.x, b.z - st.z) - b.H.wide,
        a = Math.abs(wrap(Math.atan2(st.x - b.x, st.z - b.z) - yaw));
      if (d < best && a < 0.6) {
        best = d;
        who = b;
      }
    }
    if (!who) return null;
    who.hp -= hurt;
    who.fear = { x: st.x, z: st.z, t: 4 };
    this.say(VOICE[who.kind] ?? who.kind, who);
    if (who.hp <= 0) this.kill(who);
    return who;
  }
  kill(b) {
    Object.assign(b, { fall: 0.01, gone: 0, v: 0, lie: 0, hop: 0, wag: 0, meat: b.H.meat, y: this.land.h(b.x, b.z) }); // prettier-ignore
    this.loose.delete(b.id);
    for (const Y of this.yards.values()) Y.beasts.delete(b.id);
    this.dead.push(b);
  }
}
