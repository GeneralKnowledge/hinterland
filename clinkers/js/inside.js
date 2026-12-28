// Everything in one mountain as it is seen: its rock and light, what stands in the halls, and everybody at what they are doing. It reads the warren
// and changes nothing in it.
import * as THREE from 'base/vendor/three.module.min.js';
import { hash } from 'base/random.js';
import { Folk, Copies } from './folk.js';
import { join, bar, box, turned, of, mushroom, KIND } from './shapes.js';
import { thingV, thingF } from './look.js';
import { Skin, Glow } from './skin.js';
import { C, W, H, OPEN, BOARD, POOL, metres, cell } from './rock.js';

const ball = (r, p, k, s = [1, 1, 1], seg = 9) =>
    of(new THREE.SphereGeometry(r, seg, 6).scale(...s).translate(...p), k),
  ring = (n, f) =>
    Array.from({ length: n }, (_, i) => f(Math.cos((i / n) * 6.2832), Math.sin((i / n) * 6.2832), i)),
  STUFF = { iron: KIND.iron, copper: KIND.copper, murk: KIND.murk };
// What stands at a place of work. On the floor at the origin; whoever uses it stands at -z.
const MAKE = {
  kettle: () => join([...ring(9, (x, z, i) => ball(0.13 + 0.03 * (i % 3), [x * 0.52, 0.05, z * 0.52], KIND.stone, [1.1, 0.8, 0.9])), ball(0.4, [0, 0.0, 0], KIND.ember, [1, 0.22, 1]), ...ring(3, (x, z) => bar([x * 0.55, 0, z * 0.55], [x * 0.03, 1.02, z * 0.03], 0.018, KIND.iron)), turned([[0.0, 0.3], [0.17, 0.32], [0.26, 0.43], [0.27, 0.55], [0.23, 0.64], [0.25, 0.67], [0.22, 0.66], [0.0, 0.62]], KIND.copper, 16), bar([-0.22, 0.65, 0], [0, 0.98, 0], 0.007, KIND.iron), bar([0.22, 0.65, 0], [0, 0.98, 0], 0.007, KIND.iron)]),
  sit: () => ball(0.2, [0, -0.01, 0], KIND.stone, [1.1, 0.22, 0.9]),
  bell: () => join([bar([-0.42, 0, 0], [-0.34, 1.15, 0], 0.04, KIND.wood), bar([0.42, 0, 0], [0.34, 1.15, 0], 0.04, KIND.wood), bar([-0.44, 1.12, 0], [0.44, 1.12, 0], 0.035, KIND.wood), turned([[0.0, 1.05], [0.07, 1.04], [0.12, 0.93], [0.15, 0.72], [0.23, 0.56], [0.21, 0.56], [0.1, 0.8], [0, 0.9]], KIND.brass, 16), bar([0, 0.85, 0], [0, 0.54, 0], 0.012, KIND.iron, 0.028)]),
  anvil: () => join([bar([0, 0, 0], [0, 0.2, 0], 0.16, KIND.wood, 0.15, 10), box([0, 0.235, 0], [0.3, 0.07, 0.15], KIND.iron), box([0, 0.29, 0], [0.16, 0.05, 0.1], KIND.iron), box([0, 0.335, 0], [0.36, 0.05, 0.15], KIND.iron), bar([0.17, 0.335, 0], [0.36, 0.345, 0], 0.045, KIND.iron, 0.004), ...ring(7, (x, z, i) => ball(0.12, [0.62 + x * 0.26, 0.08, 0.12 + z * 0.24], KIND.stone, [1, 1.1 + 0.2 * (i % 2), 1])), ball(0.21, [0.62, 0.1, 0.12], KIND.ember, [1, 0.35, 1])]),
  pit: () => join([ball(0.55, [0, -0.08, 0], KIND.stone, [1, 0.62, 1], 14), ...ring(8, (x, z, i) => bar([x * 0.5, 0, z * 0.5], [x * 0.14, 0.36, z * 0.14], 0.035, KIND.wood, 0.02)), ball(0.12, [0, 0.27, 0], KIND.ember, [1, 0.4, 1])]),
  store: () => join([box([0, 0.02, 0], [1.3, 0.04, 0.7], KIND.wood), box([-0.6, 0.3, 0.3], [0.05, 0.6, 0.05], KIND.wood), box([0.6, 0.3, 0.3], [0.05, 0.6, 0.05], KIND.wood), box([0, 0.36, 0.25], [1.3, 0.035, 0.26], KIND.wood), box([0, 0.6, 0.25], [1.3, 0.035, 0.26], KIND.wood)]),
  bellows: () => join([box([0, 0.12, 0.1], [0.36, 0.05, 0.6], KIND.wood), box([0, 0.34, 0.05], [0.34, 0.04, 0.56], KIND.wood, [-0.3, 0, 0]), box([0, 0.22, 0.08], [0.31, 0.16, 0.5], KIND.leather, [-0.15, 0, 0]), bar([0, 0.13, 0.4], [0, 0.1, 0.72], 0.04, KIND.iron, 0.02)]),
  smelter: () => join([turned([[0.5, 0], [0.5, 0.5], [0.42, 0.95], [0.3, 1.45], [0.24, 1.8], [0.17, 1.8], [0.17, 1.4]], KIND.stone, 14), ...ring(11, (x, z, i) => ball(0.12, [x * 0.5, 0.12 + 0.05 * (i % 2), z * 0.5], KIND.stone)), of(new THREE.TorusGeometry(0.43, 0.02, 5, 18).rotateX(Math.PI / 2).translate(0, 0.9, 0), KIND.iron), of(new THREE.TorusGeometry(0.31, 0.018, 5, 18).rotateX(Math.PI / 2).translate(0, 1.42, 0), KIND.iron), ball(0.2, [0, 0.24, -0.42], KIND.ember, [1, 1, 0.45]), of(new THREE.TorusGeometry(0.21, 0.04, 6, 14).translate(0, 0.24, -0.49), KIND.stone), ball(0.12, [0, 1.76, 0], KIND.ember, [1.1, 0.3, 1.1]), box([0, 0.05, -0.72], [0.24, 0.06, 0.4], KIND.stone)]),
  nest: () => join([of(new THREE.TorusGeometry(0.27, 0.075, 7, 16).rotateX(Math.PI / 2).scale(1, 0.8, 0.9).translate(0, 0.05, 0), KIND.rag), ball(0.26, [0, 0.0, 0], KIND.leather, [1, 0.2, 0.9])]),
  bed: () => join([ball(0.52, [0, -0.04, 0], KIND.leather, [1.25, 0.24, 0.85], 14), box([0, 0.04, -0.46], [1.2, 0.09, 0.07], KIND.wood), box([0, 0.04, 0.46], [1.2, 0.09, 0.07], KIND.wood)]),
  crop: () => join([[-0.38, -0.1, 1.5], [-0.17, 0.2, 2.1], [0.02, -0.15, 1.7], [0.2, 0.12, 2.4], [0.4, -0.05, 1.6], [-0.3, 0.24, 1.2], [0.33, 0.27, 1.3], [0.08, 0.28, 1.1], [-0.05, 0.05, 1.0]].map(([x, z, s]) => mushroom(s).translate(x, 0.05, z))),
  shelf: () => join([box([0, 0.24, 0.05], [0.8, 0.09, 0.36], KIND.stone), box([-0.28, 0.1, 0.05], [0.14, 0.22, 0.28], KIND.stone), box([0.28, 0.1, 0.05], [0.14, 0.22, 0.28], KIND.stone)]),
  cradle: () => join([...ring(12, (x, z, i) => bar([x * 0.5, 0, z * 0.38], [x * 0.56, 0.3 + 0.03 * (i % 3), z * 0.43], 0.075, KIND.wood, 0.07, 5)), ball(0.5, [0, 0.12, 0], KIND.leather, [1, 0.3, 0.77], 14), of(new THREE.TorusGeometry(0.53, 0.014, 5, 20).rotateX(Math.PI / 2).scale(1, 1, 0.77).translate(0, 0.2, 0), KIND.iron)]),
  sprout: () => join([bar([0, 0, 0], [0.01, 0.2, 0], 0.09, KIND.bone, 0.07, 9), turned([[0.0, 0.36], [0.09, 0.34], [0.16, 0.27], [0.18, 0.2], [0.06, 0.21]], KIND.cap, 14), bar([0.06, 0.1, 0.03], [0.13, 0.15, 0.06], 0.02, KIND.bone, 0.012, 5), bar([-0.06, 0.1, 0.03], [-0.13, 0.14, 0.07], 0.02, KIND.bone, 0.012, 5)]),
  lamp: () => join([bar([0, 0.1, 0], [0, 0, 0], 0.004, KIND.iron), turned([[0.0, 0.0], [0.04, -0.02], [0.045, -0.035]], KIND.brass, 8), turned([[0.045, -0.11], [0.048, -0.13], [0, -0.135]], KIND.brass, 8), ball(0.032, [0, -0.075, 0], KIND.ember, [1, 1.2, 1], 7)]),
  // what somebody from above has with them, and what they shut a way with: a piece as wide and high as a cell
  planks: () => join([0.1, 0.3].map((y, i) => box([0, y, 0.01 * i], [0.42, 0.185, 0.04], KIND.wood, [0, 0, 0.012 - 0.03 * i])).concat(bar([0.12, 0, -0.04], [0.1, 0.4, -0.04], 0.022, KIND.wood))),
  light: () => join([turned([[0, 0], [0.09, 0], [0.09, 0.03], [0.05, 0.05]], KIND.brass, 12), ball(0.05, [0, 0.12, 0], KIND.ember, [1, 1.5, 1]), ...ring(4, (x, z) => bar([x * 0.075, 0.03, z * 0.075], [x * 0.075, 0.23, z * 0.075], 0.006, KIND.iron)), turned([[0.09, 0.22], [0.04, 0.29], [0, 0.3]], KIND.brass, 12), of(new THREE.TorusGeometry(0.06, 0.006, 5, 14).translate(0, 0.35, 0), KIND.iron)]),
  ingots: () => join([[-0.11, 0], [0.11, 0], [0, 0.07]].map(([z, y]) => box([0, 0.035 + y, z], [0.34, 0.07, 0.13], KIND.iron))),
  bag: () => join([ball(0.2, [0, 0.16, 0], KIND.leather, [1, 0.85, 0.8], 12), bar([0, 0.3, 0], [0.02, 0.4, 0], 0.04, KIND.leather, 0.07)]),
  roll: () => join([box([0, 0.03, 0], [0.62, 0.06, 1.7], KIND.rag), bar([-0.3, 0.12, 0.74], [0.3, 0.12, 0.74], 0.11, KIND.rag, 0.11, 10)]),
  axe: () => join([bar([-0.35, 0.03, 0], [0.35, 0.03, 0], 0.018, KIND.wood), box([0.31, 0.03, 0.07], [0.1, 0.03, 0.16], KIND.iron)]),
  button: () => join([ball(0.05, [0, 0.03, 0], KIND.bone, [1, 0.4, 1]), mushroom(0.9).translate(0.13, 0, 0.02), mushroom(1.1).translate(0.24, 0, 0), mushroom(0.8).translate(0.35, 0, 0.03)]),
  // the great hall: a slab, and behind it one of themselves, five times as large, holding up a fire
  altar: () => join([box([0, 0.24, 0], [1.6, 0.48, 0.7], KIND.stone), box([0, 0.5, 0], [1.8, 0.07, 0.85], KIND.iron), box([0, 0.35, 0.95], [1.9, 0.7, 1.0], KIND.stone), bar([-0.38, 0.7, 0.95], [-0.2, 1.75, 0.95], 0.2, KIND.stone, 0.17, 8), bar([0.38, 0.7, 0.95], [0.2, 1.75, 0.95], 0.2, KIND.stone, 0.17, 8), ball(0.52, [0, 2.15, 0.95], KIND.stone, [1, 1.15, 0.85], 12), ball(0.4, [0, 3.0, 0.8], KIND.stone, [1.15, 0.85, 1], 12), bar([-0.3, 3.1, 0.85], [-0.95, 3.35, 1], 0.14, KIND.stone, 0.02, 6), bar([0.3, 3.1, 0.85], [0.95, 3.35, 1], 0.14, KIND.stone, 0.02, 6), ball(0.075, [-0.17, 3.05, 0.42], KIND.ember), ball(0.075, [0.17, 3.05, 0.42], KIND.ember), bar([-0.45, 2.4, 0.9], [-0.95, 3.3, 0.75], 0.15, KIND.stone, 0.11, 7), bar([-0.95, 3.3, 0.75], [-0.4, 4.2, 0.6], 0.11, KIND.stone, 0.09, 7), bar([0.45, 2.4, 0.9], [0.95, 3.3, 0.75], 0.15, KIND.stone, 0.11, 7), bar([0.95, 3.3, 0.75], [0.4, 4.2, 0.6], 0.11, KIND.stone, 0.09, 7), turned([[0, 4.1], [0.3, 4.15], [0.5, 4.35], [0.46, 4.37], [0, 4.25]], KIND.brass, 16).translate(0, 0, 0.6), ball(0.33, [0, 4.4, 0.6], KIND.ember, [1, 0.8, 1])]),
  candles: () => join([[0, 0, 0.34], [0.09, 0.05, 0.22], [-0.08, 0.06, 0.27], [0.02, -0.1, 0.18], [0.13, -0.06, 0.13], [-0.13, -0.05, 0.15]].flatMap(([x, z, h]) => [bar([x, 0, z], [x, h, z], 0.03, KIND.bone, 0.025, 6), ball(0.02, [x, h + 0.03, z], KIND.ember, [0.8, 1.9, 0.8], 6)])),
  // what is laid up
  ingot: () => box([0, 0.025, 0], [0.18, 0.05, 0.07], KIND.iron),
  log: () => bar([-0.28, 0.03, 0], [0.28, 0.03, 0], 0.03, KIND.wood, 0.024, 6),
  coals: () => join([[0, 0, 1], [0.12, 0.05, 0.8], [-0.1, 0.08, 0.7], [0.03, -0.11, 0.8]].map(([x, z, s]) => ball(0.08 * s, [x, 0.03, z], KIND.leather, [1, 0.7, 1], 6))),
  // what somebody had to make, whatever it cost
  blade: () => join([bar([0, 0.0, 0], [0, 0.12, 0], 0.012, KIND.leather), box([0, 0.13, 0], [0.12, 0.018, 0.03], KIND.brass), bar([0, 0.14, 0], [0.02, 0.44, 0], 0.026, KIND.iron, 0.02, 4), bar([0.02, 0.44, 0], [0.07, 0.6, 0], 0.02, KIND.iron, 0.001, 4)]),
  spike: () => join([bar([0, 0, 0], [0, 0.2, 0], 0.016, KIND.leather), bar([0, 0.2, 0], [0, 0.72, 0], 0.017, KIND.iron, 0.001, 6), ball(0.03, [0, 0.2, 0], KIND.brass)]),
  maul: () => join([bar([0, 0, 0], [0, 0.46, 0], 0.015, KIND.wood), box([0, 0.48, 0], [0.12, 0.12, 0.2], KIND.iron), ...[-1, 1].map(s => bar([0, 0.48, s * 0.1], [0, 0.48, s * 0.17], 0.04, KIND.brass, 0.001, 5))]),
  thrower: () => join([bar([0, 0.02, 0], [0, 0.17, 0.04], 0.018, KIND.wood), turned([[0.035, 0], [0.04, 0.1], [0.03, 0.2], [0.055, 0.42], [0.045, 0.42], [0.02, 0.2]], KIND.iron, 10).rotateX(1.35).translate(0, 0.2, 0), ball(0.055, [0, 0.21, -0.04], KIND.brass)]),
  gong: () => turned([[0.0, 0.32], [0.04, 0.31], [0.08, 0.24], [0.1, 0.1], [0.16, 0.0], [0.14, 0.0], [0.05, 0.2]], KIND.iron, 14),
  pot: () => turned([[0.0, 0.0], [0.1, 0.01], [0.15, 0.09], [0.15, 0.17], [0.12, 0.22], [0.14, 0.24], [0.11, 0.22], [0, 0.12]], KIND.iron, 14),
  star: () => join([bar([0, 0, 0], [0, 0.06, 0], 0.05, KIND.iron, 0.02, 8), ball(0.075, [0, 0.14, 0], KIND.ember), ...ring(5, (x, z) => bar([x * 0.03, 0.05, z * 0.03], [x * 0.09, 0.24, z * 0.09], 0.007, KIND.iron, 0.004, 4))]),
  lid: () => join([of(new THREE.CylinderGeometry(0.2, 0.2, 0.035, 14).rotateX(Math.PI / 2).translate(0, 0.2, 0), KIND.iron), of(new THREE.TorusGeometry(0.19, 0.014, 5, 16).translate(0, 0.2, 0), KIND.brass), ball(0.03, [0.1, 0.2, -0.03], KIND.brass)]),
  grip: () => join([bar([0, 0, 0], [0, 0.12, 0], 0.045, KIND.iron, 0.04, 8), ...[-1.5, -0.5, 0.5, 1.5].flatMap(i => [bar([i * 0.022, 0.12, 0], [i * 0.028, 0.2, -0.02], 0.012, KIND.iron), bar([i * 0.028, 0.2, -0.02], [i * 0.026, 0.23, -0.075], 0.011, KIND.iron, 0.005)]), bar([0.04, 0.07, 0], [0.085, 0.13, -0.04], 0.013, KIND.iron, 0.007)]),
}; // prettier-ignore
const CAMP = { lamp: 'light', iron: 'ingots', food: 'bag', pot: 'pot', bed: 'roll', axe: 'axe' }; // what somebody from above has with them
const LOOKS = {
  blade: 'blade',
  spike: 'spike',
  maul: 'maul',
  thrower: 'thrower',
  bell: 'gong',
  kettle: 'pot',
  lamp: 'star',
  door: 'lid',
  hand: 'grip',
  claws: 'grip',
  helm: 'pot',
  plate: 'lid',
  arms: 'lid',
};
// What somebody's work looks like: the movement (folk.js), and what is in the hand.
const WAY = {
  dig: ['dig', 'pick'], char: ['rake', 'rake'], mix: ['stir', 'ladle'], smelt: ['rake', 'rake'], cook: ['stir', 'ladle'], tend: ['tend'], sow: ['tend'], nurse: ['mourn'], lift: ['tend'], bury: ['mourn'], wood: ['hold'], slag: ['hold'], bail: ['tend'],
  forge: ['hammer', 'hammer'], mend: ['hammer', 'hammer'], hone: ['hammer', 'hammer'], carve: ['hammer', 'hammer'], eat: ['eat'], sleep: ['sleep'], gaze: ['gaze'], stand: ['stand'], bout: ['brawl'], fight: ['brawl'], bolt: ['cower'], lurk: ['cower'], shadow: ['cower'], peek: ['gaze'], pry: ['gaze'], gnaw: ['dig'], preach: ['rant'], kneel: ['mourn'], muster: ['stand'], behold: ['cower'], taunt: ['rant'], throw: ['rant'], pilfer: ['tend'], hang: ['gaze'], hide: ['cower'], visit: ['stand'], flee: ['stand'], charge: ['stand'], fit: ['rant'],
}; // prettier-ignore
const LOAD = { bury: 'sack', wood: 'wood', slag: 'sack', bail: 'sack' };

export class Inside {
  constructor(warren, stage, own) {
    this.w = warren;
    this.stage = stage;
    this.group = new THREE.Group();
    this.glow = new Glow(warren.rock);
    own.tGlow.value = this.glow.tex;
    own.uGlowSize.value.copy(this.glow.size);
    const mat = (this.mat = (v, f, defines = {}) =>
      stage.mat(
        v,
        f,
        { ...stage.deepU, ...own },
        { defines, side: defines.LIMB ? THREE.DoubleSide : THREE.FrontSide },
      ));
    this.skin = new Skin(warren.rock, mat);
    this.folk = new Folk(mat, 40);
    this.group.add(this.skin.group, this.folk.group);
    this.m = mat(thingV, thingF);
    this.sets = {};
    this.dug = [];
    this.key = '';
    this.next = 0;
  }
  #set(k, max = 60) {
    if (!this.sets[k]) {
      this.sets[k] = new Copies(MAKE[k](), this.m, max);
      this.group.add(this.sets[k].mesh);
    }
    return this.sets[k];
  }
  #put(k, p, yaw = 0, s = 1, who, max) {
    const a = Math.sin(yaw),
      b = Math.cos(yaw);
    this.#set(k, max).put(p, [b, 0, -a], [0, 1, 0], [a, 0, b], s, who);
  }
  // Every fire there is, and the small lamps along the ways.
  fires() {
    const { s, rock } = this.w,
      l = [];
    for (const q of s.spots) {
      const at = q.at,
        busy = q.by && !q.broken;
      if (rock.k[at] === POOL) continue;
      if (q.kind === 'kettle' && !s.cold)
        l.push({ id: q.id, at: at + 2 * W, c: [2.5, 1.15, 0.4], r: 12, p: q.thing, big: 3 });
      else if (q.kind === 'smelter')
        l.push({
          id: q.id,
          at: at + W,
          c: busy ? [2.6, 1.0, 0.3] : [0.9, 0.32, 0.1],
          r: 9,
          p: q.thing,
          big: busy ? 2 : 0,
        });
      else if (q.kind === 'anvil')
        l.push({
          id: q.id,
          at: at + W,
          c: busy ? [1.7, 0.72, 0.24] : [0.5, 0.2, 0.07],
          r: 7,
          p: q.thing,
          big: busy ? 1.5 : 0,
        });
      else if (q.kind === 'pit')
        l.push({ id: q.id, at: at + W, c: [0.8, 0.33, 0.1], r: 6, p: q.thing, big: 0 });
      else if (q.kind === 'bed')
        l.push({ id: q.id, at: at + W, c: [0.05, 0.13, 0.11], r: 4, p: q.thing, big: 0 });
      else if (q.kind === 'altar')
        l.push({ id: q.id, at: cell(...[q.thing[0], q.thing[1] + 4.3, q.thing[2] + 0.4].map(v => Math.floor(v / C))), c: [1.5, 0.72, 0.22], r: 13, p: q.thing }); // prettier-ignore
      else if (q.kind === 'candles')
        l.push({ id: q.id, at: at + W, c: [0.26, 0.13, 0.045], r: 5, p: q.thing });
      else if (q.kind === 'cradle')
        l.push({ id: q.id, at: at + W, c: [0.2, 0.16, 0.07], r: 4, p: q.thing, big: 0 });
    }
    for (const r of s.rooms) if (r.kind === 'hoard' || r.kind === 'nests') l.push({ id: 'r' + r.id, at: r.at + 3 * W, c: r.kind === 'hoard' ? [1.5, 1.0, 0.5] : [0.5, 0.3, 0.13], r: 6, big: 0 }); // prettier-ignore
    for (const c of this.lamps) l.push({ id: 'l' + c, at: c, c: [0.8, 0.44, 0.17], r: 5, big: 0 });
    // Somebody is in here: every fire is covered and every lamp is out, as if there had been nobody for a hundred years.
    if (this.w.stranger?.told) for (const f of l) f.c = f.c.map(v => v * (f.r > 6 ? 0.03 : 0));
    for (const t of s.camp?.items ?? []) if (t.kind === 'lamp' && t.at === 'here') l.push({ id: 'c' + t.id, at: this.#cell([t.p[0], t.p[1] + 0.4, t.p[2]]), c: [1.5, 0.95, 0.5], r: 9 }); // prettier-ignore
    l.push({ id: 'day', at: cell(48, 16, 1), c: this.day ?? [0.9, 1.05, 1.2], r: 7, big: 0 });
    return l;
  }
  #cell = p => cell(...p.map(v => Math.floor(v / C)));
  // A lamp every few steps where the ways are, on a wall, always at the same places.
  #lamps() {
    const { rock, s } = this.w,
      { k } = rock,
      l = [];
    const far = (a, b) =>
      Math.hypot(
        (a % W) - (b % W),
        (Math.floor(a / W) % H) - (Math.floor(b / W) % H),
        Math.floor(a / W / H) - Math.floor(b / W / H),
      );
    const d = rock.field(s.rooms[0].at);
    for (let c = W * H; c < k.length - W * H; c++) if (k[c] === OPEN && k[c - W] === OPEN && k[c - 2 * W] !== OPEN && k[c + W] !== OPEN && rock.wall(c) && hash(c, 7, s.seed) < 0.06 && d[rock.no[c - W]] && !l.some(o => far(o, c) < 17) && !s.spots.some(q => far(q.at, c) < 8)) l.push(c); // prettier-ignore
    return l.slice(0, 30);
  }
  // The world as it is now. eye: where one looks from, in metres here; lamp: what the one who looks carries, or null.
  update(dt, eye, ms = 3) {
    const { w } = this,
      { s, rock } = w;
    if (rock.fresh.length) this.dug.push(...rock.fresh);
    this.skin.update(ms);
    this.next -= dt;
    if (this.next <= 0) {
      this.next = 1.5;
      if (!this.lamps || this.dug.length > 60) this.lamps = this.#lamps();
      this.lit = this.fires();
      const key = this.lit.map(f => f.id + f.c[0] + '@' + f.at).join();
      if (key !== this.key || this.dug.length > 25) {
        this.glow.set(this.lit, this.dug);
        this.key = key;
        this.dug.length = 0;
      }
    }
    // what stands there
    const out = w.stranger?.told ? -0.4 : 0; // nothing glows any more
    for (const q of s.spots) {
      const p = q.kind === 'sit' || q.kind === 'nest' ? metres(q.at) : q.thing;
      if (q.kind !== 'perch') this.#put(q.kind, p, q.yaw, 1, [0.3, out, 0, 0], 120);
      if (q.kind === 'bed')
        this.#put('crop', p, q.yaw, 0.25 + 0.75 * Math.max(0, Math.min(1, 1 - (q.ripe - w.day) / 1.7)));
      if (q.kind === 'cradle' && q.sprout) this.#put('sprout', [p[0], p[1] + 0.16, p[2]], 0, 0.3 + (0.9 * Math.min(1, (w.day - q.sprout.day) / 6)), [0.5, 0, 0, 0]); // prettier-ignore
      if (q.kind === 'store') this.#stock(q, p);
    }
    for (const c of this.lamps) this.#put('lamp', [((c % W) + 0.5) * C, ((Math.floor(c / W) % H) + 0.95) * C, (Math.floor(c / W / H) + 0.5) * C], 0, 1, [0, out || 1, 0, 0]); // prettier-ignore
    for (const b of s.boards ?? []) for (const c of b.cells) if (rock.k[c] === BOARD) this.#put('planks', metres(c), b.along ? Math.PI / 2 : 0, 1, [hash(c, 5, 1), 0, 0, 0], 400); // prettier-ignore
    for (const t of s.camp?.items ?? []) if (t.at === 'here') this.#put(CAMP[t.kind] ?? 'button', t.p, t.yaw, 1, [0, 1, 0, 0]); // prettier-ignore
    // what they are proud of, on the shelves; what one of them carries is with whoever has it
    const shelves = s.spots.filter(q => q.kind === 'shelf');
    this.shown = [];
    s.things
      .filter(t => t.at === 'hoard')
      .forEach((t, i) => {
        const q = shelves.length ? shelves[i % shelves.length] : s.spots.find(q => q.kind === 'store');
        if (!q) return;
        const n = Math.floor(i / Math.max(1, shelves.length)),
          a = q.yaw,
          o = [0, -0.27, 0.27][n % 3],
          p = [
            q.thing[0] + Math.cos(a) * o,
            q.thing[1] + (shelves.length ? 0.29 : 0.62),
            q.thing[2] - Math.sin(a) * o,
          ];
        this.#put(LOOKS[t.kind] ?? 'lid', p, a + 0.4 * (hash(i, 3, s.seed) - 0.5), 0.95, [
          0.2,
          0,
          0,
          STUFF[t.metal],
        ]);
        this.shown.push({ t, p });
      });
    this.#folk(eye);
    for (const k in this.sets) this.sets[k].show();
    this.folk.show();
    return this.group;
  }
  #stock(q, p) {
    const { have: h } = this.w.s,
      a = q.yaw,
      at = (x, y, z) => [
        p[0] + Math.cos(a) * x + Math.sin(a) * z,
        p[1] + y,
        p[2] - Math.sin(a) * x + Math.cos(a) * z,
      ];
    let i = 0;
    for (const m of ['iron', 'copper', 'murk']) for (let n = 0; n < Math.min(12, h.bars[m]); n++, i++) this.#put('ingot', at(-0.52 + 0.21 * (i % 6), 0.38 + (i >= 6 && i < 12 ? 0.05 : i >= 12 ? 0.24 + 0.05 * Math.floor((i - 12) / 6) : 0), 0.25), a, 1, [0, 0, 0, STUFF[m]]); // prettier-ignore
    for (let n = 0; n < Math.min(26, h.wood / 3); n++)
      this.#put('log', at(-1.15 + 0.03 * (n % 3), 0.05 * Math.floor(n / 6), -0.2 + 0.065 * (n % 6)), a, 1);
    for (let n = 0; n < Math.min(12, h.coal / 3); n++)
      this.#put(
        'coals',
        at(1.0 + 0.16 * (n % 3), 0.04 * Math.floor(n / 6), -0.15 + 0.17 * (Math.floor(n / 3) % 2)),
        n,
        1,
      );
    for (let n = 0; n < Math.min(14, h.caps / 8); n++)
      this.#put(
        'crop',
        at(-0.45 + 0.15 * (n % 7), 0.05 + 0.02 * Math.floor(n / 7), -0.05 - 0.14 * Math.floor(n / 7)),
        n * 2,
        0.32,
      );
  }
  // Which of them is nearest to the middle of the view: { p, d }
  #folk(eye) {
    const { w, folk } = this,
      now = w.s.now;
    this.seen = [];
    const l = w.s.people.filter(p => !this.out?.(p)).map(p => ({ p, q: w.where(p, now) }));
    if (eye)
      l.sort(
        (a, b) =>
          Math.hypot(a.q.p[0] - eye[0], a.q.p[1] - eye[1], a.q.p[2] - eye[2]) -
          Math.hypot(b.q.p[0] - eye[0], b.q.p[1] - eye[1], b.q.p[2] - eye[2]),
      );
    const taken = new Map();
    for (const { p, q } of l) {
      const a = p.act,
        t = a ? Math.max(0, now - a.t0 - a.walk) : 0;
      let [x, y, z] = q.p;
      if (!q.moving) {
        // where two want to be in one place they stand beside one another
        const c = `${Math.round(x / C)},${Math.round(z / C)},${Math.round(y / C)}`,
          n = taken.get(c) ?? 0;
        taken.set(c, n + 1);
        if (n) ((x += 0.26 * Math.cos(n * 2.4)), (z += 0.26 * Math.sin(n * 2.4)));
      }
      const [act, tool] = a ? (a.k === 'sit' ? [a.how ?? 'sit', a.how === 'drum' ? 'stick' : null] : a.k === 'crave' ? [a.pose ?? 'stand', a.pose === 'hammer' ? 'hammer' : null] : a.pose && a.k !== 'fit' ? [a.pose, null] : (WAY[a.k] ?? ['stand'])) : ['stand'], // prettier-ignore
        load = q.moving || a?.k === 'wood' ? (LOAD[a?.k] ?? p.load) : null,
        kit = {};
      for (const k in p.kit)
        if (k !== 'claws' || !['hammer', 'stir', 'rake', 'drum', 'eat', 'sleep'].includes(act))
          kit[k] = STUFF[p.kit[k].metal];
      if (act === 'sleep') delete kit.helm;
      let u = [0, 1, 0],
        f = [Math.sin(q.yaw), 0, Math.cos(q.yaw)];
      if (q.climb) {
        // up or down a wall: whichever is beside it
        const c = cell(Math.floor(x / C), Math.floor(y / C + 0.3), Math.floor(z / C)),
          { k } = w.rock,
          s = [[1, 1, 0], [-1, -1, 0], [W * H, 0, 1], [-W * H, 0, -1]].find(([o]) => k[c + o] !== OPEN && k[c + o] !== POOL); // prettier-ignore
        if (s) {
          u = [-s[1], 0, -s[2]];
          f = [0, q.climb, 0];
          x += s[1] * 0.17;
          z += s[2] * 0.17;
        }
      }
      const young = w.grown(p) ? 0 : 1 - (w.day - p.born) / 9,
        size = w.sizeOf(p);
      const o = { p: [x, y, z], f, u, size, seed: p.look, long: p.long, wild: p.wild, pale: Math.max(young, w.stage(p) === 'old' ? 0.3 : 0), kit, act: q.moving ? (load ? (load === 'sack' ? 'lug' : 'carry') : ['flee', 'bolt', 'shadow'].includes(a?.k) ? 'cower' : 'stand') : act, t, gone: q.walked, moving: q.moving, tool: q.moving && !['fight', 'charge'].includes(a?.k) ? null : tool === 'pick' && a?.claws ? null : tool, load, gear: [...p.wears, ...(w.stage(p) === 'old' ? ['shelves'] : []), ...(['smith', 'forge'].includes(a?.k) || p.craft.forge > 0.8 ? ['apron'] : [])], heat: 0, eyes: 1, fear: a && ['hide', 'flee', 'bolt'].includes(a.k) ? 1 : 0 }; // prettier-ignore
      if (this.glance) o.look = this.glance(p, [x, y, z], q.yaw);
      if (!this.hides?.([x, y + 0.45 * size, z])) folk.add(o);
      this.seen.push({ p, at: [x, y + 0.45 * size, z], size });
    }
    for (const b of w.s.bones) {
      const o = !b.by && w.who(b.id);
      if (o) folk.add({ p: metres(b.at), f: [Math.sin(o.look * 40), 0, Math.cos(o.look * 40)], size: o.size, seed: o.look, long: o.long, act: 'dead', eyes: 0, kit: Object.fromEntries(Object.entries(o.kit).map(([k, q]) => [k, STUFF[q.metal]])) }); // prettier-ignore
    }
  }
}
