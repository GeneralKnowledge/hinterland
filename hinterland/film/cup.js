// The Cup: a man sits outside an inn with his wine when six come for him, and he has not finished it. What happens is worked out in cup_fight.js; here is the yard,
// and from where it is seen, and how fast.
import * as THREE from 'base/vendor/three.module.min.js';
import { Mason, given } from 'base/blocks.js';
import { Crowd } from 'base/crowd.js';
import { STONE, BURNT, WOOD, DAUB } from 'base/homes.js';
import * as F from 'base/furniture.js';
import { taproom, stable, lightHall } from 'base/hall.js';
import { stacked } from 'base/goods.js';
import { handcart, signpost } from 'base/oldways.js';
import { Staged } from 'base/staged.js';
import { Stains } from 'base/stains.js';
import { sample } from '../js/map.js';
import { pace } from './duel.js';
import { fight, DRESS, T, WELL } from './cup_fight.js';

export const PLACE = { x: 495, z: 2170, yaw: 0 };
const c = (x, up, f) => [x, up, -f];
const W = fight();
let yard, crowd, blood, on;
// The inn, and what stands about before it: once for the whole film. Its bench is the one he sits on.
// A little roof over the well, and what the bucket is let down with.
function roofed(w) {
  const wood = { mat: WOOD, solid: false };
  for (const e of [-1, 1]) {
    w.block(e * 0.72, 0, 0, 0.12, 2.1, 0.12, { mat: WOOD, seed: 0.5 + 0.2 * e });
    const A = [[-1.05, 1.95, e * 0.75], [1.05, 1.95, e * 0.75], [1.05, 2.5, 0], [-1.05, 2.5, 0]]; // prettier-ignore
    w.hex([...A, ...A.map(p => [p[0], p[1] + 0.07, p[2]])], { mat: WOOD, seed: 0.4 + 0.2 * e });
  }
  F.stick(w, [-0.85, 1.35, 0], [1.0, 1.36, 0], 0.055, wood);
  F.stick(w, [1.0, 1.36, 0], [1.02, 1.08, 0], 0.02, wood);
  F.stick(w, [0, 1.3, 0], [0.02, 0.95, 0], 0.012, F.rag(9));
  F.bucket(F.put(w, 0.02, 0.62, 0));
}
// The hill comes down to the yard from behind and from the left, a foot of it over the length of the house: the floor lies above all of that.
export const FLOOR = 0.34;
class Yard {
  constructor(g) {
    const b = new Mason(0.4),
      inn = taproom({ floors: 2, tables: 1, walls: { mat: DAUB } }),
      up = (x, z) => sample(...this.xz(x, z)) - this.y,
      put = (x, f, yaw = 0) => F.put(b, x, up(x, -f), -f, yaw),
      { put: P } = F;
    this.g = g;
    this.y = sample(PLACE.x, PLACE.z);
    this.plan = inn.plan();
    this.house = [-1.15, 5.05]; // its middle
    inn.shell(P(b, this.house[0], FLOOR, this.house[1]), { gable: true, k: 0.37, up: FLOOR, foot: { mat: STONE, course: 0.22 } }); // prettier-ignore
    inn.fit(P(b, this.house[0], FLOOR, this.house[1]), { k: 0.37, lit: true, beer: 1 });
    // the well one of them ends at
    const w = put(...WELL, 0.35);
    F.drum(w, [0, -0.3, 0], [0, 0.78, 0], 0.72, { mat: STONE, course: 0.24, seed: 0.3 }, 12);
    F.drum(w, [0, 0.74, 0], [0, 0.8, 0], 0.52, { mat: BURNT, solid: false }, 12);
    roofed(w);
    stable.shell(put(-12.5, 7.5, 1.45), { k: 0.6 });
    stacked(put(6.4, 0.2, 0), 2.6, 1.1);
    F.drum(put(5.9, 3.0), [0, -0.1, 0], [0, 0.46, 0], 0.27, { mat: WOOD, seed: 0.4 });
    handcart(put(-5.6, 2.4, 0.7), 0.4);
    signpost(put(7.2, 12.2, 0.4), 0.3, [
      [1, 0.3],
      [-0.6, 1],
    ]);
    this.mesh = new THREE.Mesh(given(b.geometry()), g.roads.homes.mat);
    this.mesh.rotation.y = PLACE.yaw;
  }
  xz(x, z) {
    const k = Math.cos(PLACE.yaw),
      s = Math.sin(PLACE.yaw);
    return [PLACE.x + x * k + z * s, PLACE.z - x * s + z * k];
  }
  stand() {
    const { g } = this;
    this.put = g.stage.put(this.mesh, { ...PLACE, y: this.y }, true);
    const [x, z] = this.xz(...this.house);
    this.d = { x, y: this.y + FLOOR, z, yaw: PLACE.yaw };
  }
  light() {
    lightHall(this.g.stage, 'cup', { d: this.d, plan: this.plan, day: 0.4 });
  }
  leave() {
    this.g.stage.take(this.put);
    lightHall(this.g.stage, 'cup', null);
  }
}
// Where it lies, when it was shed, and how much.
const BLOOD = [[1.5, 0.95, T.cut + 0.5, 0.5], [0.42, 1.9, T.three + 0.8, 0.55], [0.6, 5.0, T.three + 0.9, 0.6], [-0.95, 3.1, T.four + 1, 0.5], [-1.2, 7.3, T.eased, 0.4], [1.9, 6.4, T.six, 0.6], [2.4, 6.4, T.slash + 0.8, 0.3]]; // prettier-ignore
class Scene {
  constructor(g, d, shot) {
    const { stage } = g,
      U = g.roads.homes.U;
    Object.assign(this, { g, d, shot });
    if (crowd?.stage !== stage) {
      crowd = new Crowd(stage, { max: 8, uFolk: U.uFolk, uFire: U.uFire, uBounce: U.uBounce, mat: g.roads.homes.mat }); // prettier-ignore
      blood = new Stains(stage, { up: sample });
    }
    if (yard?.g !== g) yard = new Yard(g);
    yard.stand();
    this.staged = new Staged(stage, W, { mat: g.fight.mesh.material, at: PLACE, ground: sample, dress: DRESS }); // prettier-ignore
    // whoever went here before this shot has left his steps in the snow
    const { marks } = g.snow;
    marks.clear();
    for (let t = -1; t < shot.when(0); t += 0.12) this.steps(t);
    this.at(0, 0);
  }
  steps(t) {
    for (const [name, m] of Object.entries(W.men)) {
      if (t < (DRESS[name].from ?? -9)) continue;
      const [x, , f] = m.spot(t);
      this.g.snow.marks.go('film ' + name, ...yard.xz(x, -f));
    }
  }
  at(t, dt) {
    this.t = this.shot.when(Math.max(0, t));
    this.list = this.staged.show(this.t);
    crowd.show(this.list, dt);
    yard.light();
    if (dt) this.steps(this.t);
    blood.list = BLOOD.filter(q => this.t > q[2]).map(([x, f, t0, r], i) => {
      const [X, Z] = yard.xz(x, -f);
      return { x: X, z: Z, r: r * Math.min(1, 0.45 + (this.t - t0) / 9), k: 1, day: 0, seed: 0.13 + i * 0.17, wet: 0, y: sample(X, Z), gx: 0, gz: 0 }; // prettier-ignore
    });
    blood.now = 0.03;
    blood.update(0, 0.03);
  }
  // Somebody for the camera.
  who(name) {
    const o = this.list.find(o => o.name === name);
    if (o) return { id: o.id, x: o.x, y: o.y, z: o.z, yaw: PLACE.yaw, tall: 1 };
    return { ...this.staged.place([0, 0, 10]), yaw: PLACE.yaw };
  }
  end() {
    this.staged.end();
    yard.leave();
    this.g.snow.marks.clear();
    crowd.show([], 0);
    blood.list = [];
    blood.update(0, 0.03);
  }
}
const names = ['he', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];
const DUSK = { warm: 0.02, sat: 0.92, hard: 0.5, lift: 0.004, glow: 0.24, grain: 0.02, edge: 0.34 };
const shot = (name, seconds, times, cam, more = {}) => ({
  name,
  seconds,
  T: 0.486,
  day: 86, // the middle of winter
  sky: 'snow',
  grade: DUSK,
  bright: 1.2,
  stop: 4,
  hand: 0.45,
  ease: 'even',
  from: PLACE,
  fixed: true,
  warm: 3,
  alone: true,
  cast: Object.fromEntries(names.map(n => [n, () => () => (on ? on.who(n) : { ...PLACE, y: 0 })])), // prettier-ignore
  cam,
  when: pace(times.map(([a, b]) => [a * seconds, b])), // which moment of the fight is seen then
  set(g, d) {
    on = new Scene(g, d, this);
  },
  each: (g, t, dt) => on.at(t, dt),
  late(g, t, dt, d) {
    if (d.lens) d.lens.movers = on.list.map(o => ({ id: o.id, x: o.x, y: o.y, z: o.z, tall: 1.8 }));
  },
  end() {
    on?.end();
    on = null;
  },
  ...more,
  ...(UPRIGHT[name] && { tall: { cam: cam.map((k, i) => ({ ...k, ...UPRIGHT[name][i] })) } }),
});
// On a telephone held upright two people fit beside each other only through a wider lens, or seen more from the end.
const UPRIGHT = {
  six: [{ look: c(0.75, 1.2, 6.4), fov: 50 }, { look: c(0.8, 1.2, 6.4), fov: 48 }],
  cup: [{ look: c(1.85, 0.66, 0.5), fov: 44 }, { look: c(1.95, 0.62, 0.45), fov: 38 }],
  axe: [{ look: c(1.0, 1.25, 1.0), fov: 56 }, { fov: 56 }],
  neck: [{ look: c(1.1, 1.0, 1.15), fov: 62 }, { look: c(1.2, 0.8, 1.05), fov: 62 }],
  parry: [{ look: c(0.0, 1.2, 2.4), fov: 68 }, { look: c(-0.02, 1.3, 2.35), fov: 58 }],
  spear: [{ look: c(0.2, 1.15, 2.7), fov: 68 }, { look: c(0.2, 1.2, 2.7), fov: 66 }],
  three: [{ look: c(0.1, 1.15, 3.2), fov: 64 }, { look: c(0.25, 0.85, 3.8), fov: 72 }],
  knives: [{ look: c(-0.55, 1.2, 3.3), fov: 66 }, { look: c(-0.4, 1.2, 3.0), fov: 58 }],
  leg: [{ look: c(-0.35, 0.95, 3.0), fov: 60 }, { look: c(-0.35, 0.85, 3.4), fov: 58 }],
  behind: [{ fov: 46 }, { fov: 46 }],
  clash: [{ look: c(-0.65, 1.25, 5.65), fov: 64 }, { look: c(-1.0, 1.2, 6.65), fov: 58 }],
  thrust: [{ look: c(-1.0, 1.2, 6.8), fov: 62 }, { look: c(-1.1, 1.3, 7.0), fov: 56 }],
  eases: [{ look: c(-1.1, 1.05, 6.95), fov: 54 }, { look: c(-1.1, 0.8, 6.95), fov: 54 }],
  leader: [{ look: c(1.5, 1.25, 6.35), fov: 50 }, { look: c(1.7, 1.3, 6.25), fov: 48 }],
  duel: [{ look: c(2.05, 1.2, 6.25), fov: 54 }, { look: c(2.05, 1.25, 6.25), fov: 50 }],
  bind: [{ look: c(2.06, 1.45, 6.24), fov: 44 }, { look: c(2.06, 1.45, 6.24), fov: 48 }],
  pommel: [{ look: c(2.05, 1.25, 6.2), fov: 48 }, { look: c(2.65, 1.15, 5.9), fov: 60 }],
  knows: [{ look: c(2.6, 1.25, 5.95), fov: 48 }, { look: c(2.6, 1.0, 5.95), fov: 50 }],
  'six-falls': [{ look: c(2.6, 0.9, 6.1), fov: 52 }, { look: c(2.35, 0.8, 6.2), fov: 56 }],
  wipes: [{ fov: 38 }, { look: c(3.15, 1.3, 5.45), fov: 38 }],
  stands: [{ look: c(2.6, 0.95, 2.45), fov: 50 }, { look: c(2.35, 0.9, 2.0), fov: 54 }],
  takes: [{ look: c(1.9, 0.85, 0.85), fov: 54 }, { look: c(1.95, 1.2, 1.1), fov: 48 }],
  catch: [{ look: c(1.9, 1.3, 1.9), fov: 54 }, { fov: 50 }],
  beats: [{ look: c(1.85, 1.1, 2.1), fov: 52 }, { look: c(1.7, 0.95, 2.6), fov: 56 }],
  kick: [{ look: c(1.6, 0.85, 2.7), fov: 54 }, { look: c(1.55, 0.85, 3.0), fov: 56 }],
  pours: [{ look: c(1.45, 1.0, 3.4), fov: 50 }, { look: c(1.4, 0.95, 3.5), fov: 50 }],
  wine: [{ fov: 44 }, { fov: 40 }],
}; // prettier-ignore
export const shots = [
  // --- He has company.
  shot('yard', 5, [[0, -1.4], [1, 0.5]], [
    { at: c(1.2, 1.75, 14.2), look: c(1.0, 1.75, 0), fov: 40 },
    { at: c(1.28, 1.5, 11.0), look: c(1.4, 1.3, 0), fov: 32 },
  ], { stop: 8 }),
  shot('sip', 2.6, [[0, 0.55], [1, 2.0]], [
    { at: c(0.35, 1.2, 2.5), look: c(1.52, 1.12, 0.45), fov: 26, focus: ['he', 'face'] },
    { at: c(0.45, 1.18, 2.3), look: c(1.52, 1.14, 0.45), fov: 24, focus: ['he', 'face'] },
  ], { stop: 2.4, hand: 0.25 }),
  shot('six', 2.4, [[0, 2.0], [1, 3.0]], [
    { at: c(2.35, 1.72, -0.26), look: c(0.4, 1.12, 6.4), fov: 44, focus: ['six', 'chest'] },
    { at: c(2.25, 1.7, -0.2), look: c(0.45, 1.17, 6.4), fov: 40, focus: ['six', 'chest'] },
  ], { stop: 5.6 }),
  shot('cup', 1.8, [[0, 2.36], [1, 3.15]], [
    { at: c(2.75, 0.82, 1.3), look: c(1.96, 0.6, 0.45), fov: 27, focus: c(2.05, 0.52, 0.42) },
    { at: c(2.62, 0.76, 1.2), look: c(1.98, 0.6, 0.44), fov: 24, focus: c(2.05, 0.52, 0.42) },
  ], { stop: 2.8, hand: 0.2 }),
  shot('rise', 2.2, [[0, 3.1], [1, 4.32]], [
    { at: c(0.35, 0.75, 3.4), look: c(1.5, 1.0, 0.7), fov: 36 },
    { at: c(0.45, 0.7, 3.1), look: c(1.5, 1.2, 0.8), fov: 38 },
  ], { stop: 3.5 }),
  // --- The first.
  shot('axe', 2.3, [[0, 4.3], [0.62, T.one - 0.06], [1, T.one + 0.16]], [
    { at: c(4.3, 1.15, 3.1), look: c(1.3, 1.15, 1.8), fov: 48 },
    { at: c(4.0, 1.05, 2.4), look: c(1.1, 1.0, 1.0), fov: 46 },
  ], { stop: 5.6, hand: 1 }),
  shot('neck', 2.3, [[0, T.one + 0.12], [0.42, T.cut - 0.04], [0.62, T.cut + 0.08], [1, T.cut + 0.85]], [
    { at: c(2.95, 0.74, 0.1), look: c(1.15, 1.02, 1.15), fov: 48 },
    { at: c(2.85, 0.7, 0.05), look: c(1.2, 0.92, 1.1), fov: 48 },
  ], { stop: 5.6, hand: 0.8 }),
  // --- The second and the third.
  shot('parry', 1.9, [[0, 6.55], [0.55, T.parry - 0.02], [0.75, T.parry + 0.05], [1, T.parry + 0.22]], [
    { at: c(-2.7, 1.45, 1.6), look: c(0.0, 1.3, 2.6), fov: 46 },
    { at: c(-2.4, 1.45, 1.5), look: c(0.0, 1.35, 2.3), fov: 42 },
  ], { stop: 5.6, hand: 1 }),
  shot('spear', 2.4, [[0, T.parry + 0.18], [0.4, T.spear - 0.05], [0.65, T.spear + 0.07], [1, T.spear + 0.32]], [
    { at: c(3.2, 1.35, 3.0), look: c(0.2, 1.2, 2.7), fov: 48 },
    { at: c(2.9, 1.35, 2.9), look: c(0.2, 1.25, 2.6), fov: 44 },
  ], { stop: 5.6, hand: 1 }),
  shot('mistake', 1.4, [[0, T.spear + 0.3], [1, T.three - 0.2]], [
    { at: c(1.05, 1.5, 2.5), look: ['three', 1.52], fov: 28, focus: ['three', 'face'] },
    { at: c(1.0, 1.5, 2.55), look: ['three', 1.52], fov: 25, focus: ['three', 'face'] },
  ], { stop: 2.4 }),
  shot('three', 2, [[0, T.three - 0.25], [0.35, T.three], [0.55, T.three + 0.12], [1, T.three + 0.8]], [
    { at: c(-2.3, 0.95, 4.6), look: c(0.25, 1.15, 3.3), fov: 48 },
    { at: c(-2.1, 0.7, 4.8), look: c(0.4, 0.8, 3.7), fov: 48 },
  ], { stop: 5.6, hand: 1.2 }),
  // --- The one with two knives.
  shot('knives', 2.6, [[0, 9.95], [0.42, T.first], [0.72, T.second], [1, T.second + 0.22]], [
    { at: c(1.8, 1.45, 4.7), look: c(-0.6, 1.25, 3.2), fov: 46 },
    { at: c(1.6, 1.4, 4.5), look: c(-0.45, 1.25, 3.0), fov: 42 },
  ], { stop: 5.6, hand: 1.2 }),
  shot('leg', 1.8, [[0, T.leg - 0.3], [0.4, T.leg - 0.02], [0.62, T.leg + 0.1], [1, T.leg + 0.5]], [
    { at: c(-2.7, 0.55, 2.0), look: c(-0.4, 0.85, 3.1), fov: 46 },
    { at: c(-2.6, 0.5, 2.1), look: c(-0.35, 0.8, 3.3), fov: 46 },
  ], { stop: 5.6, hand: 1 }),
  shot('behind', 2.5, [[0, T.four - 0.42], [0.36, T.four - 0.03], [0.55, T.four + 0.1], [1, T.four + 0.8]], [
    { at: c(1.55, 1.3, 5.9), look: c(-0.3, 1.1, 3.6), fov: 38, focus: ['he', 'chest'] },
    { at: c(1.35, 1.3, 5.7), look: c(-0.3, 1.1, 3.6), fov: 36, focus: ['he', 'chest'] },
  ], { stop: 4, hand: 0.5 }),
  // --- The one who did not want to come.
  shot('clash', 2.6, [[0, T.c1 - 0.35], [1, T.c3 + 0.3]], [
    { at: c(-3.4, 1.35, 5.1), look: c(-0.6, 1.3, 5.6), fov: 46 },
    { at: c(-3.6, 1.35, 6.3), look: c(-0.95, 1.25, 6.7), fov: 44 },
  ], { stop: 5.6, hand: 1.4 }),
  shot('thrust', 2.2, [[0, T.five - 0.4], [0.4, T.five - 0.02], [0.6, T.five + 0.1], [1, T.five + 0.62]], [
    { at: c(-2.9, 1.45, 6.0), look: c(-1.0, 1.25, 6.9), fov: 42 },
    { at: c(-2.6, 1.45, 6.0), look: c(-1.05, 1.3, 7.0), fov: 38 },
  ], { stop: 4 }),
  shot('eases', 3.2, [[0, T.five + 0.62], [1, T.eased + 0.75]], [
    { at: c(0.7, 0.95, 7.9), look: c(-1.1, 1.05, 7.0), fov: 40 },
    { at: c(0.45, 0.65, 7.75), look: c(-1.1, 0.72, 7.0), fov: 38 },
  ], { stop: 2.8, hand: 0.4 }),
  // --- The one who sent them.
  shot('leader', 2.2, [[0, 18.35], [1, 19.45]], [
    { at: c(4.2, 1.62, 5.5), look: c(1.55, 1.3, 6.5), fov: 38, focus: ['he', 'chest'] },
    { at: c(4.1, 1.6, 5.45), look: c(1.65, 1.32, 6.45), fov: 36, focus: ['he', 'chest'] },
  ], { stop: 2.8 }),
  shot('duel', 2.4, [[0, 19.6], [1, T.k3 - 0.1]], [
    { at: c(2.6, 1.15, 3.0), look: c(2.0, 1.2, 6.25), fov: 46 },
    { at: c(1.7, 1.15, 3.1), look: c(2.05, 1.25, 6.25), fov: 44 },
  ], { stop: 5.6, hand: 1.3 }),
  shot('bind', 2, [[0, T.k3 - 0.06], [0.3, T.k3 + 0.04], [1, T.pommel - 0.22]], [
    { at: c(2.12, 1.55, 4.4), look: c(2.06, 1.5, 6.24), fov: 32 },
    { at: c(2.08, 1.55, 4.7), look: c(2.06, 1.52, 6.24), fov: 32 },
  ], { stop: 3.5, hand: 0.8 }),
  shot('pommel', 2.8, [[0, T.pommel - 0.2], [0.24, T.pommel], [0.4, T.pommel + 0.1], [0.62, T.slash - 0.02], [0.78, T.slash + 0.1], [1, T.slash + 0.4]], [
    { at: c(0.6, 1.25, 3.9), look: c(2.15, 1.3, 6.15), fov: 42 },
    { at: c(1.2, 1.1, 3.4), look: c(2.6, 1.2, 5.9), fov: 46 },
  ], { stop: 5.6, hand: 1 }),
  shot('knows', 4.4, [[0, T.slash + 0.38], [0.45, T.drops - 0.05], [1, T.kneels + 0.35]], [
    { at: c(-0.55, 1.35, 5.75), look: c(2.6, 1.3, 6.1), fov: 34, focus: ['six', 'chest'] },
    { at: c(-0.15, 1.05, 5.8), look: c(2.6, 1.05, 6.1), fov: 34, focus: ['six', 'chest'] },
  ], { stop: 2.8, hand: 0.35 }),
  shot('six-falls', 1.9, [[0, T.kneels + 0.35], [0.6, T.six + 0.05], [1, T.six + 0.55]], [
    { at: c(2.5, 0.35, 3.3), look: c(2.15, 0.85, 6.3), fov: 44 },
    { at: c(2.3, 0.3, 3.2), look: c(2.0, 0.7, 6.3), fov: 46 },
  ], { stop: 5.6, hand: 0.8 }),
  // --- Then it is quiet.
  shot('wipes', 2.6, [[0, T.six + 0.6], [1, T.six + 1.95]], [
    { at: c(4.9, 1.5, 3.7), look: c(3.2, 1.35, 5.5), fov: 32, focus: ['he', 'chest'] },
    { at: c(4.75, 1.5, 3.8), look: c(3.2, 1.38, 5.5), fov: 30, focus: ['he', 'chest'] },
  ], { stop: 2.8, hand: 0.3 }),
  shot('stands', 2.2, [[0, T.stands - 0.42], [0.5, T.stands + 0.05], [1, T.stands + 0.95]], [
    { at: c(0.95, 0.7, 3.7), look: c(2.65, 0.95, 2.45), fov: 44, focus: c(2.5, 0.6, 2.36) },
    { at: c(1.1, 0.6, 3.6), look: c(2.5, 0.8, 2.35), fov: 40, focus: c(2.5, 0.6, 2.36) },
  ], { stop: 3.5, hand: 0.5 }),
  shot('takes', 1.9, [[0, T.cup - 0.3], [1, T.cup + 0.75]], [
    { at: c(3.5, 0.85, 0.3), look: c(1.95, 0.8, 0.65), fov: 40, focus: c(2.05, 0.55, 0.42) },
    { at: c(3.5, 1.0, 0.35), look: c(1.9, 1.15, 0.85), fov: 42, focus: ['he', 'chest'] },
  ], { stop: 3.5, hand: 0.3 }),
  // --- And one more.
  shot('comes', 2.8, [[0, T.drinks - 0.2], [1, 33.6]], [
    { at: c(2.75, 1.72, -0.25), look: c(0.95, 1.15, 9), fov: 38, focus: ['seven', 'chest'] },
    { at: c(2.7, 1.7, -0.2), look: c(1.05, 1.2, 9), fov: 34, focus: ['seven', 'chest'] },
  ], { stop: 5.6 }),
  shot('catch', 2.4, [[0, 33.75], [0.5, T.catch - 0.02], [0.72, T.catch + 0.1], [1, T.belly - 0.12]], [
    { at: c(4.6, 1.45, 3.4), look: c(1.9, 1.35, 2.6), fov: 44 },
    { at: c(4.2, 1.45, 2.9), look: c(1.9, 1.45, 1.9), fov: 38 },
  ], { stop: 5.6, hand: 1 }),
  shot('beats', 2.4, [[0, T.belly - 0.14], [0.3, T.belly + 0.05], [0.58, T.face - 0.02], [0.75, T.face + 0.08], [1, T.hands]], [
    { at: c(-0.4, 1.25, 3.5), look: c(1.85, 1.2, 2.1), fov: 44 },
    { at: c(-0.4, 1.1, 3.9), look: c(1.75, 1.05, 2.4), fov: 44 },
  ], { stop: 5.6, hand: 1.2 }),
  shot('kick', 2.4, [[0, T.kick - 0.75], [0.45, T.kick - 0.03], [0.65, T.kick + 0.1], [1, T.kick + 0.7]], [
    { at: c(4.1, 0.55, 4.1), look: c(1.6, 0.8, 2.9), fov: 42 },
    { at: c(4.0, 0.45, 4.3), look: c(1.55, 0.65, 3.1), fov: 42 },
  ], { stop: 5.6, hand: 1 }),
  shot('pours', 3, [[0, T.boot - 0.35], [0.2, T.boot + 0.05], [1, T.pours + 0.5]], [
    { at: c(2.6, 0.5, 5.3), look: c(1.5, 0.95, 3.3), fov: 42 },
    { at: c(2.45, 0.45, 5.1), look: c(1.5, 0.9, 3.4), fov: 38 },
  ], { stop: 4, hand: 0.3 }),
  shot('wine', 1.8, [[0, T.pours + 0.42], [1, T.pours + 1.6]], [
    { at: c(2.35, 1.15, 3.5), look: c(1.2, 0.36, 3.85), fov: 38, focus: ['seven', 'face'] },
    { at: c(2.2, 1.05, 3.55), look: c(1.18, 0.33, 3.88), fov: 34, focus: ['seven', 'face'] },
  ], { stop: 2.8, hand: 0.3 }),
  shot('sits', 3, [[0, T.sits - 0.9], [1, T.sits + 0.9]], [
    { at: c(3.9, 1.05, 2.9), look: c(1.9, 1.05, 0.5), fov: 38, focus: ['he', 'chest'] },
    { at: c(3.7, 0.95, 2.7), look: c(1.9, 0.9, 0.45), fov: 36, focus: ['he', 'chest'] },
  ], { stop: 3.5, hand: 0.3 }),
  shot('end', 6, [[0, T.sits + 0.9], [1, T.end]], [
    { at: c(1.6, 1.5, 9.6), look: c(1.5, 1.2, 0), fov: 34 },
    { at: c(1.3, 2.3, 14.6), look: c(0.7, 1.5, 0), fov: 42 },
  ], { stop: 8, ease: 'in' }),
]; // prettier-ignore
export const cut = { in: 1.4, out: 1.8 };
export const title = 'The Cup';
export const credits = ['Wind and steps: recordings in the public domain (CC0)'];
export const sound = () => import('./sound/cup.js');
